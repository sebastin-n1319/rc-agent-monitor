'use strict';
/**
 * Batch 462: the T1 ticket report, moved out of Zoho Desk (it replaces the Deluge function "T1 Assignment Report").
 * One message to the T1 Google Chat space at 7 AM, 11 AM, 4 PM and 7 PM Central, Monday to Friday, counted from midnight
 * Central to the moment it runs. READ ONLY: nothing here writes to Desk. Dry run is the default: the message is built,
 * stored and shown in Settings, and nothing is posted until live posting is switched on.
 *
 * The webhook is read from the environment (T1_REPORT_WEBHOOK_URL) and is never stored, logged or shown.
 * Agents come from the T1 roster sheet (Status Active, with a numeric Desk agent ID), so adding or removing an agent
 * there is the only step needed.
 */
let _db = null, D = {}, _running = false;
function setDB(db) { _db = db; }
function setDeps(d) { D = Object.assign({}, D, d || {}); }
const run = (sql, p = []) => new Promise((res, rej) => _db.run(sql, p, function (e) { e ? rej(e) : res(this); }));
const all = (sql, p = []) => new Promise((res, rej) => _db.all(sql, p, (e, r) => e ? rej(e) : res(r || [])));
const get = (sql, p = []) => new Promise((res, rej) => _db.get(sql, p, (e, r) => e ? rej(e) : res(r)));
const TZ = 'America/Chicago';
const lc = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase();
const DEPT = () => String(process.env.DESK_SUPPORT_DEPT_ID || '197800000000006907');
const AUTOMATION = 'adit support ops';
const read = (p) => (D.deskRead || require('./desk-service').fetchRaw)(p);
const webhook = () => String(process.env.T1_REPORT_WEBHOOK_URL || '').trim();

// ── settings (stored in the tool's own database) ─────────────────────────
const DEFAULTS = { enabled: '1', live: '0', hours: '7,11,16,19', slotHours: '2', teamId: '197800000052125116' };
async function initSchema() {
  await run(`CREATE TABLE IF NOT EXISTS t1_report_state (k TEXT PRIMARY KEY, v TEXT)`);
  await run(`CREATE TABLE IF NOT EXISTS t1_report_runs (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT DEFAULT (datetime('now')), run_key TEXT, mode TEXT, posted INTEGER DEFAULT 0, error TEXT, ms INTEGER, calls INTEGER, text TEXT)`);
}
async function getState(k) { const r = await get(`SELECT v FROM t1_report_state WHERE k = ?`, [k]).catch(() => null); return r ? r.v : null; }
async function setState(k, v) { await run(`INSERT INTO t1_report_state (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`, [k, String(v)]); }
async function settings() {
  const g = async (k) => { const v = await getState(k); return v == null ? DEFAULTS[k] : v; };
  const hours = String(await g('hours')).split(',').map((x) => Number(x.trim())).filter((n) => Number.isInteger(n) && n >= 0 && n <= 23);
  const slotHours = Math.max(1, Math.min(12, Number(await g('slotHours')) || 2));
  return { enabled: (await g('enabled')) === '1', live: (await g('live')) === '1', hours: [...new Set(hours)].sort((a, b) => a - b), slotHours, teamId: String(await g('teamId')).replace(/\D/g, '') || DEFAULTS.teamId };
}
async function saveSettings(b = {}) {
  const err = (m) => Object.assign(new Error(m), { status: 400 });
  if (b.enabled != null) await setState('enabled', b.enabled ? '1' : '0');
  if (b.live != null) await setState('live', b.live ? '1' : '0');
  if (b.hours != null) {
    const hs = (Array.isArray(b.hours) ? b.hours : String(b.hours).split(',')).map((x) => Number(String(x).trim()));
    if (!hs.length || hs.length > 8 || hs.some((n) => !Number.isInteger(n) || n < 0 || n > 23)) throw err('Hours are whole numbers from 0 to 23 (Central), up to 8 of them');
    await setState('hours', [...new Set(hs)].sort((a, b) => a - b).join(','));
  }
  if (b.slotHours != null) { const n = Number(b.slotHours); if (![1, 2, 3, 4, 6, 12].includes(n)) throw err('Slot size is 1, 2, 3, 4, 6 or 12 hours'); await setState('slotHours', n); }
  if (b.teamId != null) { const t = String(b.teamId).replace(/\D/g, ''); if (t.length < 10) throw err('That does not look like a Desk team id'); await setState('teamId', t); }
  return settings();
}

// ── Central time ─────────────────────────────────────────────────────────
function ct(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  return { y: Number(p.year), mo: Number(p.month), d: Number(p.day), hour: Number(p.hour) % 24, min: Number(p.minute), wdName: p.weekday, wd: { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[p.weekday], day: `${p.year}-${p.month}-${p.day}` };
}
/** The instant (ms) when the Central calendar day of `d` began (reports run Monday to Friday, so no clock change falls inside). */
function midnightCT(d = new Date()) { const t = ct(d); return Math.floor(d.getTime() / 60000) * 60000 - (t.hour * 60 + t.min) * 60000; }
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function stamp(d) { const t = ct(d), h12 = t.hour % 12 || 12; return `${t.wdName} ${MONTHS[t.mo - 1]} ${t.d}, ${h12}:${String(t.min).padStart(2, '0')} ${t.hour < 12 ? 'AM' : 'PM'} CT`; }
function hourLabel(h) { const x = ((h % 24) + 24) % 24; return { n: x % 12 || 12, ap: x < 12 ? 'AM' : 'PM' }; }
function slotLabel(s, e) { const a = hourLabel(s), b = hourLabel(e); return a.ap === b.ap && e - s < 12 ? `${a.n}-${b.n} ${b.ap}` : `${a.n} ${a.ap}-${b.n} ${b.ap}`; }

// ── Desk reads ───────────────────────────────────────────────────────────
async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { for (;;) { const k = i++; if (k >= items.length) return; out[k] = await fn(items[k], k); } })); return out; }
let _calls = 0;
async function rd(path) { _calls++; return read(path); }
/** Every ticket changed (or created) in a time range. A window that fills the search limit is split in two, so nothing is capped. */
async function searchRange(key, a, b, depth = 0) {
  const range = `${new Date(a).toISOString()},${new Date(b).toISOString()}`;
  const out = []; let full = false;
  for (let page = 0; page < 10; page++) {
    const r = await rd(`/tickets/search?departmentId=${DEPT()}&${key}=${encodeURIComponent(range)}&sortBy=-modifiedTime&from=${page * 100}&limit=100`);
    const rows = (r && r.data) || [];
    out.push(...rows);
    if (rows.length < 100) return out;
    if (page === 9) full = true;
  }
  if (full && b - a > 2000 && depth < 14) {
    const mid = Math.floor((a + b) / 2), L = await searchRange(key, a, mid, depth + 1), R = await searchRange(key, mid, b, depth + 1);
    const m = new Map(); for (const t of [...L, ...R]) if (t && t.id) m.set(String(t.id), t); return [...m.values()];
  }
  return out;
}
let _open = null;
async function openStatuses() {
  if (_open && Date.now() - _open.at < 6 * 3600e3) return _open.list;
  let list = null;
  try { const j = await rd('/organizationFields?module=tickets'); const f = ((j && j.data) || []).find((x) => x.apiName === 'status'); if (f && f.allowedValues) list = f.allowedValues.map((v) => v.value).filter((v) => v && v !== 'Closed'); } catch (e) { /* known list below */ }
  if (!list || !list.length) list = ['Open', 'On Hold', 'Escalated', 'Pending Adit', 'Pending Customer', 'Under Observation', 'Pending Meeting', 'Pending with T2', 'Pending Whitelisting', 'Dispute', 'Pending Customer Response', 'Approved', 'Rejected', 'Under Review', 'Resolution Follow-up', 'Missing Information', 'Pending UA/Live Access', 'Working', 'Pending Carrier', 'Pending Review - T1'];
  _open = { at: Date.now(), list }; return list;
}
/** Tickets assigned to the agent right now that are not closed (the Desk queue view). null when it cannot be read. */
async function queueOf(deskId) {
  try {
    const st = (await openStatuses()).map(encodeURIComponent).join(',');
    let n = 0;
    for (let from = 0; from < 1000; from += 100) {
      const r = await rd(`/tickets/search?departmentId=${DEPT()}&assigneeId=${deskId}&status=${st}&from=${from}&limit=100`);
      const rows = (r && r.data) || [];
      n += rows.filter((t) => String(t.assigneeId || '') === String(deskId) && lc(t.statusType) !== 'closed' && lc(t.status) !== 'closed').length;
      if (rows.length < 100) break;
    }
    return n;
  } catch (e) { return null; }
}

// ── one ticket's History and threads, kept for the day and re-read only when the ticket changes ──
let _day = '', _tk = new Map();
const nameOf = (a) => String((a && (a.name || [a.firstName, a.lastName].filter(Boolean).join(' '))) || '').trim();
const valName = (x) => x == null ? '' : typeof x === 'object' ? String(x.name || x.value || x.label || x.id || '') : String(x);
const valId = (x) => x && typeof x === 'object' && x.id != null ? String(x.id) : '';
async function readTicket(t, since) {
  const id = String(t.id), mod = String(t.modifiedTime || '');
  const hit = _tk.get(id); if (hit && hit.mod === mod) return hit;
  const ev = [], outs = [], seen = new Set();
  // History comes newest first, 50 events a page (Desk refuses more). Read pages until one reaches back past midnight Central.
  for (let from = 0, pages = 0; pages < 12; pages++) {
    const h = await rd(`/tickets/${id}/History?limit=50&from=${from}`);
    const items = (h && h.data) || []; let oldest = Infinity;
    for (const it of items) {
      const at = Date.parse(it && it.eventTime); if (!Number.isFinite(at)) continue;
      if (at < oldest) oldest = at;
      if (!(at >= since)) continue;
      const actor = it.actor || {}; let info = it.eventInfo; if (info && !Array.isArray(info)) info = [info];
      for (const i of info || []) {
        if (!i || typeof i !== 'object') continue;
        const pn = String(i.propertyName || i.name || ''), pv = i.propertyValue && typeof i.propertyValue === 'object' ? i.propertyValue : {};
        if (!/^(case owner|status)$/i.test(pn.trim())) continue;
        const e = { at, prop: lc(pn), actor: nameOf(actor), actorId: String(actor.id || ''), prev: valName(pv.previousValue), prevId: valId(pv.previousValue), next: valName(pv.updatedValue), nextId: valId(pv.updatedValue) };
        const k = [e.at, e.prop, e.actor, e.prev, e.next].join('|'); if (seen.has(k)) continue; seen.add(k); ev.push(e);
      }
    }
    if (items.length < 50 || oldest < since) break;
    from += 49; // one event of overlap, so no page boundary can lose an event (repeats are dropped above)
  }
  const th = await rd(`/tickets/${id}/threads?limit=100`);
  for (const x of (th && th.data) || []) {
    if (x.direction !== 'out' || /draft|fail/i.test(String(x.status || ''))) continue;
    const at = Date.parse(x.createdTime || x.sentTime); if (!(at >= since)) continue;
    outs.push({ at, name: nameOf(x.author), id: String((x.author && x.author.id) || '') });
  }
  const v = { mod, ev, outs }; _tk.set(id, v); return v;
}

// ── the numbers ──────────────────────────────────────────────────────────
async function agentsFromRoster() {
  const r = await (D.roster || require('./t1-roster')).load();
  if (!r || !r.ok) throw new Error('The roster sheet could not be read' + (r && r.error ? ': ' + r.error : ''));
  return r.rows.filter((a) => a.active && /^\d+$/.test(String(a.deskId))).map((a) => ({ name: a.name, deskId: String(a.deskId), email: lc(a.email) }));
}
async function callsFor(agent, from, to) {
  try {
    const agents = await (D.monitored ? D.monitored() : require('../database').getMonitoredAgents());
    const m = agents.find((x) => lc(x.email) === agent.email && agent.email) || agents.find((x) => lc(x.name) === lc(agent.name));
    if (!m || !(m.rc_id || m.extension)) return null;
    const r = await (D.callStats || require('../database').getAgentCallStatsRange)({ agentId: m.rc_id || m.extension, from, to });
    return r && !r.unavailable ? Number(r.inboundCalls) || 0 : null;
  } catch (e) { return null; }
}
async function extraTicketIds(sinceIso) {
  if (D.extraIds) return D.extraIds(sinceIso);
  if (!_db) return [];
  const r = await all(`SELECT DISTINCT ticket_id FROM desk_ticket_activity WHERE source = 'history' AND kind = 'team_out' AND created_time >= ?`, [sinceIso]).catch(() => []);
  return r.map((x) => String(x.ticket_id));
}
const chan = (c) => { const s = lc(c); return /mail/.test(s) ? 'EMAIL' : /phone|call|voice|telephony/.test(s) ? 'PHONE' : /chat/.test(s) ? 'CHAT' : 'OTHER'; };

async function collect(now = new Date()) {
  const S = await settings(), t0 = Date.now(); _calls = 0;
  const since = midnightCT(now), nowMs = now.getTime(), day = ct(now).day;
  if (_day !== day) { _day = day; _tk = new Map(); }
  const roster = await agentsFromRoster();
  const byId = new Map(roster.map((a) => [a.deskId, a])), byName = new Map(roster.map((a) => [lc(a.name), a]));
  const who = (name, id) => (id && byId.get(String(id))) || byName.get(lc(name)) || null;
  const tickets = await searchRange('modifiedTimeRange', since, nowMs);
  const extra = new Set(await extraTicketIds(new Date(since).toISOString()));
  const cands = tickets.filter((t) => String(t.teamId || '') === S.teamId || byId.has(String(t.assigneeId || '')) || extra.has(String(t.id)) || _tk.has(String(t.id)));
  const cells = new Map(roster.map((a) => [a.deskId, { auto: new Set(), handled: new Set(), transferred: new Set(), closed: new Set(), bad: false }]));
  let failed = 0;
  await pool(cands, 4, async (t) => {
    let v;
    try { v = await readTicket(t, since); } catch (e) { try { v = await readTicket(t, since); } catch (e2) { v = null; } }
    if (!v) { failed++; const c = cells.get(String(t.assigneeId || '')); if (c) c.bad = true; return; }
    const id = String(t.id);
    for (const e of v.ev) {
      if (e.prop === 'case owner') {
        const to = who(e.next, e.nextId), from = who(e.prev, e.prevId);
        if (to && lc(e.actor) === AUTOMATION) cells.get(to.deskId).auto.add(id);
        if (from && (!to || to.deskId !== from.deskId)) cells.get(from.deskId).transferred.add(id);
      } else if (e.prop === 'status' && /^closed$/i.test(e.next.trim())) {
        const a = who(e.actor, e.actorId); if (a) { const c = cells.get(a.deskId); c.closed.add(id); c.handled.add(id); }
      }
    }
    for (const o of v.outs) { const a = who(o.name, o.id); if (a) cells.get(a.deskId).handled.add(id); }
  });
  const queues = await pool(roster, 3, (a) => queueOf(a.deskId));
  const calls = await pool(roster, 3, (a) => callsFor(a, new Date(since).toISOString(), now.toISOString()));
  const rows = roster.map((a, i) => { const c = cells.get(a.deskId), bad = c.bad; return { name: a.name, auto: bad ? null : c.auto.size, handled: bad ? null : c.handled.size, transferred: bad ? null : c.transferred.size, closed: bad ? null : c.closed.size, queue: queues[i], calls: calls[i] }; });
  // new T1 tickets today by slot (the T1 team, or no team yet)
  const sh = S.slotHours, nSlots = Math.floor(ct(now).hour / sh) + 1;
  const slots = Array.from({ length: nSlots }, (_, i) => ({ label: slotLabel(i * sh, (i + 1) * sh), TOTAL: 0, EMAIL: 0, PHONE: 0, CHAT: 0, OTHER: 0 }));
  for (const t of tickets) {
    const cr = Date.parse(t.createdTime); if (!(cr >= since && cr <= nowMs)) continue;
    if (t.teamId && String(t.teamId) !== S.teamId) continue;
    const idx = Math.min(slots.length - 1, Math.floor((ct(new Date(cr)).hour) / sh)), s = slots[idx];
    s.TOTAL++; s[chan(t.channel)]++;
  }
  return { rows, slots, at: now.toISOString(), since: new Date(since).toISOString(), candidates: cands.length, searched: tickets.length, failed, apiCalls: _calls, ms: Date.now() - t0, slotHours: sh };
}

// ── the message ──────────────────────────────────────────────────────────
const cellTxt = (v) => v == null ? '?' : String(v);
function sum(rows, k) { let n = 0, unk = false; for (const r of rows) { if (r[k] == null) unk = true; else n += r[k]; } return { n, unk }; }
function table(head, body, align) {
  const w = head.map((h, i) => Math.max(h.length, ...body.map((r) => String(r[i]).length)));
  const line = (r) => r.map((c, i) => (align[i] === 'l' ? String(c).padEnd(w[i]) : String(c).padStart(w[i]))).join('  ').replace(/\s+$/, '');
  return [line(head), ...body.map(line)].join('\n');
}
function format(d, now = new Date(d.at)) {
  const R = d.rows, tot = { auto: sum(R, 'auto'), handled: sum(R, 'handled'), transferred: sum(R, 'transferred'), closed: sum(R, 'closed'), queue: sum(R, 'queue'), calls: sum(R, 'calls') };
  const T = (k) => tot[k].n + (tot[k].unk ? '+?' : '');
  const t1 = table(['AGENT', 'AUTO', 'HANDLED', 'TRANSFERRED', 'CLOSED', 'QUEUE', 'CALLS'],
    [...R.map((r) => [r.name, cellTxt(r.auto), cellTxt(r.handled), cellTxt(r.transferred), cellTxt(r.closed), cellTxt(r.queue), cellTxt(r.calls)]), ['TEAM', T('auto'), T('handled'), T('transferred'), T('closed'), T('queue'), T('calls')]],
    ['l', 'r', 'r', 'r', 'r', 'r', 'r']);
  const sl = d.slots, st = (k) => sl.reduce((a, s) => a + s[k], 0);
  const t2 = table(['SLOT', 'TOTAL', 'EMAIL', 'PHONE', 'CHAT', 'OTHER'], [...sl.map((s) => [s.label, s.TOTAL, s.EMAIL, s.PHONE, s.CHAT, s.OTHER]), ['ALL DAY', st('TOTAL'), st('EMAIL'), st('PHONE'), st('CHAT'), st('OTHER')]], ['l', 'r', 'r', 'r', 'r', 'r']);
  const text = [
    '*T1 ticket report*', `${stamp(now)} (since midnight CT)`, '',
    `- Assigned by automation: ${T('auto')}`, `- Handled: ${T('handled')}`, `- Transferred: ${T('transferred')}`, `- Closed: ${T('closed')}`, `- Open in agent queues now: ${T('queue')}`, '',
    '```', t1, '```', '', `*New T1 tickets every ${d.slotHours} hours (CT)*`, '```', t2, '```', '',
    'AUTO = assigned to the agent by automation, HANDLED = tickets with a reply sent or closed by the agent, TRANSFERRED = handed to someone else, CLOSED = closed by the agent, QUEUE = open tickets assigned now, CALLS = inbound calls answered. ? = could not be read.',
  ].join('\n');
  return text.replace(/[—–]/g, '-');
}

// ── posting (live only) ──────────────────────────────────────────────────
function scrub(msg) { const u = webhook(); let s = String(msg || ''); if (u) s = s.split(u).join('[webhook]'); return s.replace(/https:\/\/chat\.googleapis\.com\S*/gi, '[webhook]').replace(/(key|token)=[^&\s"']+/gi, '$1=[hidden]').slice(0, 200); }
async function post(text) {
  const u = webhook(); if (!u) throw new Error('T1_REPORT_WEBHOOK_URL is not set');
  const f = D.fetch || fetch;
  const r = await f(u, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('Google Chat answered HTTP ' + r.status);
  return true;
}

/** Builds the message and, only when live posting is on, posts it. { dry: true } never posts, whatever the setting. */
async function runOnce({ dry = false, key = '', force = false } = {}) {
  if (_running) return { skipped: 'already running' };
  _running = true;
  try {
    const S = await settings(), now = D.now ? D.now() : new Date();
    let d, text, error = '', posted = 0;
    try { d = await collect(now); text = format(d, now); } catch (e) { error = scrub(e.message); }
    const live = (S.live || force) && !dry; // force: an admin pressed Post now, out of schedule
    if (text && live) { try { await post(text); posted = 1; } catch (e) { error = scrub(e.message); } }
    const mode = live ? 'live' : 'dry';
    if (_db) {
      await run(`INSERT INTO t1_report_runs (run_key, mode, posted, error, ms, calls, text) VALUES (?,?,?,?,?,?,?)`, [key || (dry ? 'manual' : ''), mode, posted, error || null, d ? d.ms : null, d ? d.apiCalls : null, text || null]).catch(() => {});
      await run(`DELETE FROM t1_report_runs WHERE id NOT IN (SELECT id FROM t1_report_runs ORDER BY id DESC LIMIT 30)`).catch(() => {});
    }
    console.log(`📊 T1 report (${mode}${posted ? ', posted' : ''}${key ? ', ' + key : ''}): ${error ? 'problem: ' + error : 'built'}${d ? ` in ${Math.round(d.ms / 1000)}s, ${d.apiCalls} Desk calls, ${d.failed} tickets not read` : ''}`);
    return { ok: !error, error, mode, posted: !!posted, text, data: d };
  } finally { _running = false; }
}

/** Called every minute: runs at the set hours (Central), Monday to Friday, once per hour. */
async function tick(now = new Date()) {
  const S = await settings(); if (!S.enabled) return null;
  const t = ct(now); if (t.wd === 0 || t.wd === 6 || !S.hours.includes(t.hour)) return null;
  const key = `${t.day}T${String(t.hour).padStart(2, '0')}`;
  if ((await getState('last_key')) === key) return null;
  await setState('last_key', key);
  return runOnce({ key });
}

async function status() {
  const S = await settings();
  const runs = await all(`SELECT id, at, run_key, mode, posted, error, ms, calls, text FROM t1_report_runs ORDER BY id DESC LIMIT 6`).catch(() => []);
  return { settings: S, webhookSet: !!webhook(), runs, lastKey: await getState('last_key') };
}
function _reset() { _day = ''; _tk = new Map(); _open = null; _running = false; }
// Batch 469: read-only pieces the next-agent service shares, so its count is the report's AUTO number by construction.
function dayGuard(now = new Date()) { const day = ct(now).day; if (_day !== day) { _day = day; _tk = new Map(); } }
const known = (id) => _tk.has(String(id));
module.exports = { searchRange, readTicket, queueOf, agentsFromRoster, extraTicketIds, dayGuard, known, AUTOMATION, lc, _reset, setDB, setDeps, initSchema, settings, saveSettings, collect, format, runOnce, tick, status, midnightCT, slotLabel, _ct: ct, _stamp: stamp, _table: table };
