'use strict';
/**
 * Batch 469: the "next agent" service. The Zoho Desk T1 Assignment Helper asks it who should get a new T1 ticket and
 * does the assigning itself. THIS SERVICE ONLY ANSWERS: it never writes to Desk.
 *
 * Share = the report's AUTO number: how many different tickets had their Case Owner set to the agent today (since
 * midnight Central) by the automation "Adit Support Ops". The tickets are read with the report's own code
 * (lib/t1-report.js readTicket/searchRange), so the count is the same by construction. Nothing is subtracted when a
 * ticket later moves away.
 *
 * Freshness: full rebuild at start, at midnight Central and every 30 minutes; in between, every 2 minutes only the T1
 * tickets that changed in the last 10 minutes are re-read. A pick adds a provisional +1 right away (dropped when Desk
 * history shows the assignment, or after 10 minutes), so back to back tickets do not all land on one person.
 *
 * The service never guesses: when counts or the roster are not ready it answers with an error so the helper falls back.
 */
const T = require('./t1-report');
let _db = null, D = {};
function setDB(db) { _db = db; }
function setDeps(d) { D = Object.assign({}, D, d || {}); }
const run = (sql, p = []) => new Promise((res, rej) => _db.run(sql, p, function (e) { e ? rej(e) : res(this); }));
const all = (sql, p = []) => new Promise((res, rej) => _db.all(sql, p, (e, r) => e ? rej(e) : res(r || [])));
const lc = T.lc;
const now = () => (D.now ? D.now() : new Date());
const FULL_MS = 30 * 60e3, INC_MS = 2 * 60e3, INC_WINDOW = 10 * 60e3, PROV_MS = 10 * 60e3, QUEUE_MS = 5 * 60e3, STALE_MS = 12 * 60e3;

// ── state (memory) ───────────────────────────────────────────────────────
let S = fresh();
function fresh() { return { day: '', auto: new Map(), builtAt: 0, fullAt: 0, incAt: 0, error: '', roster: null, queues: new Map(), queuesAt: 0, prov: new Map(), picks: [], last: new Map(), building: null }; }
function _reset() { S = fresh(); }

async function initSchema() {
  await run(`CREATE TABLE IF NOT EXISTS next_agent_calls (id INTEGER PRIMARY KEY AUTOINCREMENT, at_ms INTEGER, status INTEGER, ticket TEXT, dry INTEGER DEFAULT 0, n_eligible INTEGER, agent TEXT, note TEXT, ms INTEGER)`);
  await run(`DELETE FROM next_agent_calls WHERE id NOT IN (SELECT id FROM next_agent_calls ORDER BY id DESC LIMIT 300)`).catch(() => {});
  await run(`CREATE TABLE IF NOT EXISTS next_agent_picks (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT DEFAULT (datetime('now')), at_ms INTEGER, day TEXT, ticket TEXT, agent_id TEXT, name TEXT, eligible TEXT, counts TEXT, reason TEXT, dry INTEGER DEFAULT 0)`);
  await run(`CREATE INDEX IF NOT EXISTS next_agent_picks_ticket ON next_agent_picks (ticket, dry)`).catch(() => {});
  await run(`DELETE FROM next_agent_picks WHERE id NOT IN (SELECT id FROM next_agent_picks ORDER BY id DESC LIMIT 2000)`).catch(() => {});
}

// ── roster: who can be picked, in sheet order ───────────────────────────
async function loadRoster() {
  const r = await (D.roster || require('./t1-roster')).load();
  if (!r || !r.ok) throw new Error('The roster sheet could not be read' + (r && r.error ? ': ' + r.error : ''));
  const rows = r.rows.filter((a) => /^\d+$/.test(String(a.deskId))).map((a, i) => ({ deskId: String(a.deskId), name: a.name, active: !!a.active, general: a.general !== false, weight: Number.isFinite(a.weight) ? a.weight : 1, order: i }));
  if (!rows.length) throw new Error('The roster sheet has no agents');
  return rows;
}

// ── counting (the report's AUTO) ─────────────────────────────────────────
/** The agents a ticket's Case Owner was set to by the automation today. Same rule as the report's AUTO cell. */
function autoAgents(v, who) {
  const out = new Set();
  for (const e of v.ev || []) {
    if (e.prop !== 'case owner') continue;
    const to = who(e.next, e.nextId);
    if (to && lc(e.actor) === T.AUTOMATION) out.add(to.deskId);
  }
  return out;
}
function whoFn(roster) {
  const byId = new Map(roster.map((a) => [a.deskId, a])), byName = new Map(roster.map((a) => [lc(a.name), a]));
  return { byId, who: (name, id) => (id && byId.get(String(id))) || byName.get(lc(name)) || null };
}
async function readInto(tickets, roster, teamId, extra, since) {
  const { byId, who } = whoFn(roster);
  const cands = tickets.filter((t) => String(t.teamId || '') === teamId || byId.has(String(t.assigneeId || '')) || extra.has(String(t.id)) || T.known(t.id) || S.auto.has(String(t.id)));
  let failed = 0; const failedIds = [];
  const q = cands.slice(); const workers = Array.from({ length: Math.min(4, q.length) }, async () => {
    for (let t; (t = q.shift());) {
      let v; try { v = await T.readTicket(t, since); } catch (e) { try { v = await T.readTicket(t, since); } catch (e2) { v = null; } }
      if (!v) { failed++; failedIds.push(String(t.id)); continue; }
      const a = autoAgents(v, who), id = String(t.id);
      const prev = S.auto.get(id); if (prev) for (const x of prev) a.add(x); // an AUTO event never un-happens, so a re-read can only add
      if (a.size) S.auto.set(id, a);
    }
  });
  await Promise.all(workers);
  return { candidates: cands.length, failed, failedIds };
}
async function settingsTeam() { try { return (await T.settings()).teamId; } catch (e) { return '197800000052125116'; } }

/** Every ticket changed since midnight, read in one hour windows: Desk pages by modified time, so a long list that is being
 *  edited while it is read can skip a ticket; short windows keep that risk small. */
async function searchToday(since, until) {
  const m = new Map();
  for (let a = since; a < until; a += 3600e3) for (const t of await T.searchRange('modifiedTimeRange', a, Math.min(until, a + 3600e3))) if (t && t.id) m.set(String(t.id), t);
  return [...m.values()];
}
/** Full rebuild of today's counts from Desk. Counts of the same day are kept and only grow (AUTO events never un-happen). */
async function rebuild() {
  const n = now(), since = T.midnightCT(n), day = T._ct(n).day;
  T.dayGuard(n);
  const roster = await loadRoster(), team = await settingsTeam();
  const tickets = await searchToday(since, n.getTime());
  const extra = new Set(await T.extraTicketIds(new Date(since).toISOString()));
  if (S.day !== day) { S.auto = new Map(); S.prov = new Map(); S.last = new Map(); S.picks = []; }
  const r = await readInto(tickets, roster, team, extra, since);
  S.day = day; S.roster = roster; S.builtAt = Date.now(); S.fullAt = Date.now(); S.incAt = Date.now(); S.error = r.failed ? `${r.failed} tickets could not be read` : '';
  return r;
}
/** Light refresh: only tickets changed in the last 10 minutes are read again. */
async function incremental() {
  const n = now(), since = T.midnightCT(n);
  T.dayGuard(n);
  const roster = await loadRoster(), team = await settingsTeam();
  const tickets = await T.searchRange('modifiedTimeRange', Math.max(since, n.getTime() - INC_WINDOW), n.getTime());
  const r = await readInto(tickets, roster, team, new Set(), since);
  S.roster = roster; S.builtAt = Date.now(); S.incAt = Date.now(); S.error = r.failed ? `${r.failed} tickets could not be read` : '';
  return r;
}
async function refreshQueues() {
  if (!S.roster) return;
  const roster = S.roster.filter((a) => a.active), out = new Map();
  const q = roster.slice(); await Promise.all(Array.from({ length: Math.min(3, q.length) }, async () => { for (let a; (a = q.shift());) { const v = await (D.queueOf || T.queueOf)(a.deskId); if (v != null) out.set(a.deskId, v); } }));
  for (const [k, v] of out) S.queues.set(k, v);
  S.queuesAt = Date.now();
}
const inHours = () => { try { return D.inHours ? D.inHours() : require('./aria-data').chatHours(); } catch (e) { return true; } };
/** Called every minute. Rebuilds at midnight Central and every 30 minutes (60 outside chat hours), refreshes every 2 minutes. */
async function tick() {
  if (S.building) return S.building;
  const n = now(), day = T._ct(n).day, hrs = inHours(), t = Date.now();
  let job = null;
  if (S.day !== day || !S.builtAt || t - S.fullAt >= (hrs ? FULL_MS : 2 * FULL_MS)) job = async () => { await rebuild(); await refreshQueues().catch(() => {}); };
  else if (hrs && t - S.incAt >= INC_MS) job = async () => { await incremental(); if (t - S.queuesAt >= QUEUE_MS) await refreshQueues().catch(() => {}); };
  if (!job) return null;
  S.building = job().catch((e) => { S.error = String(e.message || e).slice(0, 200); console.warn('next agent refresh:', S.error); }).finally(() => { S.building = null; });
  return S.building;
}

// ── counts as the picker sees them ───────────────────────────────────────
function baseCounts() { const c = new Map(); for (const set of S.auto.values()) for (const id of set) c.set(id, (c.get(id) || 0) + 1); return c; }
function activeProv() {
  const t = Date.now(), out = [];
  for (const [ticket, p] of S.prov) {
    const seen = S.auto.get(ticket); if ((seen && seen.has(p.agentId)) || t - p.at > PROV_MS) { S.prov.delete(ticket); continue; }
    out.push(p);
  }
  return out;
}
function effectiveCounts() { const c = baseCounts(); for (const p of activeProv()) c.set(p.agentId, (c.get(p.agentId) || 0) + 1); return c; }
function queueOf(id) { const q = S.queues.get(id); if (q == null) return null; const add = S.picks.filter((p) => p.agentId === id && p.atMs > S.queuesAt).length; return q + add; }

// ── the pick ─────────────────────────────────────────────────────────────
function ready() {
  if (!S.roster || !S.builtAt) return 'The counts are not built yet';
  if (S.day !== T._ct(now()).day) return 'The counts are from a previous day and are being rebuilt';
  if (Date.now() - S.builtAt > (inHours() ? STALE_MS : 3 * 3600e3)) return 'The counts are out of date' + (S.error ? ' (' + S.error + ')' : '');
  return '';
}
/** Pure ranking. rows: [{ id, name, count, weight, queue, last, order }]. Returns the chosen row and why. */
function choose(rows, lastTwo) {
  const score = (r) => r.count / r.weight;
  const sorted = rows.slice().sort((a, b) => score(a) - score(b) || ((a.queue == null ? 0 : a.queue) - (b.queue == null ? 0 : b.queue)) || ((a.last || 0) - (b.last || 0)) || a.order - b.order);
  const best = sorted[0];
  let reason = rows.some((r) => r.weight !== 1) ? 'lowest count for their share today' : 'lowest count today';
  if (sorted[1] && score(sorted[1]) === score(best)) reason += ', tie broken by ' + (((best.queue == null ? 0 : best.queue) !== (sorted[1].queue == null ? 0 : sorted[1].queue)) ? 'smaller open queue' : (best.last || 0) !== (sorted[1].last || 0) ? 'picked least recently' : 'sheet order');
  // burst limit: the lowest agent already got the last 2 picks and someone else is within 2 tickets, so the other one goes next
  if (lastTwo.length === 2 && lastTwo[0] === best.id && lastTwo[1] === best.id) {
    const other = sorted.slice(1).find((r) => r.count - best.count <= 2);
    if (other) return { row: other, reason: `${best.name} already had the last 2 picks, ${other.name} is within 2 tickets` };
  }
  return { row: best, reason };
}

let _chain = Promise.resolve();
/** The endpoint's work. Picks are done one at a time so two tickets never read the same counts. */
function nextAgent(q) { const p = _chain.then(() => pick(q)); _chain = p.catch(() => {}); return p; }
async function pick({ eligible = [], cap = 25, ticket = '', dry = false } = {}) {
  const why = ready(); if (why) throw Object.assign(new Error(why), { status: 503 });
  const n = Date.now(), ids = [...new Set((eligible || []).map((x) => String(x).replace(/\D/g, '')).filter(Boolean))];
  const day = T._ct(now()).day, tk = String(ticket || '').replace(/\D/g, '');
  // the same ticket asking again gets the same agent and is not counted twice
  if (tk && _db) {
    const prev = (await all(`SELECT agent_id, name, counts FROM next_agent_picks WHERE ticket = ? AND dry = 0 AND day = ? ORDER BY id LIMIT 1`, [tk, day]))[0];
    if (prev) return { agentId: prev.agent_id, name: prev.name, counts: safeJSON(prev.counts), reason: 'already picked for this ticket' };
  }
  const counts = effectiveCounts(), roster = S.roster, byId = new Map(roster.map((a) => [a.deskId, a]));
  const removed = [], rows = [];
  for (const id of ids) {
    const a = byId.get(id);
    if (!a) removed.push(`${id} not on the roster`);
    else if (!a.active) removed.push(`${a.name} inactive`);
    else if (!a.general) removed.push(`${a.name} general tickets No`);
    else if (!(a.weight > 0)) removed.push(`${a.name} share weight 0`);
    else {
      const qn = queueOf(id);
      if (qn != null && qn >= cap) removed.push(`${a.name} at the cap (${qn} open)`);
      else rows.push({ id, name: a.name, count: counts.get(id) || 0, weight: a.weight, queue: qn, last: S.last.get(id) || 0, order: a.order });
    }
  }
  const shown = {}; for (const id of ids) if (byId.has(id)) shown[id] = counts.get(id) || 0;
  let out;
  if (!rows.length) out = { agentId: null, name: null, counts: shown, reason: ids.length ? 'nobody qualifies: ' + removed.join('; ') : 'no eligible agents were sent' };
  else {
    const lastTwo = S.picks.slice(-2).map((p) => p.agentId);
    const { row, reason } = choose(rows, lastTwo);
    out = { agentId: row.id, name: row.name, counts: shown, reason: reason + (removed.length ? ` (left out: ${removed.join('; ')})` : '') };
    if (!dry) {
      S.picks.push({ agentId: row.id, atMs: n, ticket: tk }); if (S.picks.length > 50) S.picks.shift();
      S.last.set(row.id, n); if (tk) S.prov.set(tk, { agentId: row.id, at: n });
    }
  }
  if (_db) await run(`INSERT INTO next_agent_picks (at_ms, day, ticket, agent_id, name, eligible, counts, reason, dry) VALUES (?,?,?,?,?,?,?,?,?)`, [n, day, tk, out.agentId, out.name, ids.join(','), JSON.stringify(shown), out.reason, dry ? 1 : 0]).catch(() => {});
  return out;
}
const safeJSON = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };

/** Every call the helper makes, including refused ones, so "why did it not use the service" can be answered. Never stores the key. */
async function logCall({ status, ticket = '', dry = false, nEligible = 0, agent = '', note = '', ms = 0 } = {}) {
  if (!_db) return;
  await run(`INSERT INTO next_agent_calls (at_ms, status, ticket, dry, n_eligible, agent, note, ms) VALUES (?,?,?,?,?,?,?,?)`, [Date.now(), status, String(ticket || '').slice(0, 30), dry ? 1 : 0, nEligible, String(agent || '').slice(0, 60), String(note || '').slice(0, 200), ms]).catch(() => {});
  await run(`DELETE FROM next_agent_calls WHERE id NOT IN (SELECT id FROM next_agent_calls ORDER BY id DESC LIMIT 300)`).catch(() => {});
}
/** Batch 474: set one agent's share (percent, 100 = a normal share) in the roster sheet, apply it right away, and log who did it. */
async function setShare({ id, percent, by = '' } = {}) {
  const row = (S.roster || []).find((a) => a.deskId === String(id));
  if (!row) throw Object.assign(new Error('That agent is not in the roster'), { status: 404 });
  const p = percent === '' || percent == null ? null : Number(percent);
  if (p !== null && !Number.isFinite(p)) throw Object.assign(new Error('Give the share as a number, for example 25'), { status: 400 });
  const r = await (D.roster || require('./t1-roster')).setWeight(row.deskId, p === null ? null : p / 100);
  const old = row.weight; row.weight = r.weight;                       // used from the next pick on, no wait for the next roster read
  if (_db) {
    await run(`CREATE TABLE IF NOT EXISTS next_agent_share_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at_ms INTEGER, by TEXT, agent TEXT, old_w REAL, new_w REAL)`).catch(() => {});
    await run(`INSERT INTO next_agent_share_log (at_ms, by, agent, old_w, new_w) VALUES (?,?,?,?,?)`, [Date.now(), String(by).slice(0, 80), row.name, old, r.weight]).catch(() => {});
  }
  return { id: row.deskId, name: row.name, weight: r.weight, was: old };
}
/** For the monitor page: today's count and open queue per agent, and the last 50 picks. */
async function status() {
  const counts = effectiveCounts(), base = baseCounts();
  const rows = (S.roster || []).filter((a) => a.active).map((a) => ({ id: a.deskId, name: a.name, count: base.get(a.deskId) || 0, provisional: (counts.get(a.deskId) || 0) - (base.get(a.deskId) || 0), queue: queueOf(a.deskId), weight: a.weight, general: a.general }));
  const picks = _db ? (await all(`SELECT at_ms, ticket, agent_id, name, eligible, counts, reason, dry FROM next_agent_picks ORDER BY id DESC LIMIT 50`)).map((r) => ({ at: r.at_ms, ticket: r.ticket, agentId: r.agent_id, name: r.name, eligible: String(r.eligible || '').split(',').filter(Boolean), counts: safeJSON(r.counts), reason: r.reason, dry: !!r.dry })) : [];
  const calls = _db ? (await all(`SELECT at_ms, status, ticket, dry, n_eligible, agent, note, ms FROM next_agent_calls ORDER BY id DESC LIMIT 50`)).map((r) => ({ at: r.at_ms, status: r.status, ticket: r.ticket, dry: !!r.dry, nEligible: r.n_eligible, agent: r.agent, note: r.note, ms: r.ms })) : [];
  const shareLog = _db ? (await all(`SELECT at_ms, by, agent, old_w, new_w FROM next_agent_share_log ORDER BY id DESC LIMIT 20`).catch(() => [])).map((r) => ({ at: r.at_ms, by: r.by, agent: r.agent, from: r.old_w, to: r.new_w })) : [];
  return { shareLog, calls, ready: !ready(), notReady: ready(), day: S.day, builtAt: S.builtAt, fullAt: S.fullAt, queuesAt: S.queuesAt, error: S.error, keySet: !!String(process.env.NEXT_AGENT_KEY || '').trim(), rows, picks };
}

module.exports = { setShare, logCall, setDB, setDeps, initSchema, tick, rebuild, incremental, refreshQueues, nextAgent, status, autoAgents, choose, _reset, _state: () => S };
