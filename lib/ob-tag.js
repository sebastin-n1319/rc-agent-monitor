'use strict';
/**
 * Batch 440: tag the account's onboarding owner (OB) on T1 tickets from accounts still in onboarding (Balaji's ask),
 * inside the case note the tool already writes, once per ticket, so the OB knows their client contacted T1.
 *
 *  - Applies to open T1 tickets whose deal stage is in onboarding (Deal Stage "Onboarding" by default).
 *  - Skips TechOB tickets (techob- tags or a TechOB POD team) and tickets the OB already owns.
 *  - The OB is the same person the case note's "Deal Stage: Pod X | Name" line shows: the owner of the deal's newest
 *    Tech_OB record in Zoho CRM that has a stage (deal-context.techObOwner), else the ticket's Onboarding Owner field.
 *  - The name becomes a Desk mention zsu[@user:<zuid>]zsu, with the zuid from the Desk agent record (matched by full
 *    name, exactly). No match means no mention: the plain name stays, and the case is logged here. Nobody is guessed.
 *  - Modes: dry (log who would be tagged, write nothing extra), on, off. Starts in dry.
 * Tables: ob_tag_state (mode), ob_tag_log (one row per ticket).
 */
let _db = null, D = {};
function setDB(db) { _db = db; }
function setDeps(d) { D = Object.assign({}, D, d || {}); if (d && d.deskRead) require('./desk-mention').setDeps({ deskRead: d.deskRead }); }
const run = (sql, p = []) => new Promise((res, rej) => _db.run(sql, p, function (e) { e ? rej(e) : res(this); }));
const get = (sql, p = []) => new Promise((res, rej) => _db.get(sql, p, (e, r) => e ? rej(e) : res(r)));
const all = (sql, p = []) => new Promise((res, rej) => _db.all(sql, p, (e, r) => e ? rej(e) : res(r || [])));
const key = (s) => require('./desk-mention').key(s);
const esc = (t) => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const read = (p) => (D.deskRead || require('./desk-service').fetchRaw)(p);
const MODES = ['dry', 'on', 'off'];
const ONBOARDING = /^\s*onboarding\s*$/i; // the CRM deal stage; see stages() for others to add

async function initSchema() {
  await run(`CREATE TABLE IF NOT EXISTS ob_tag_state (k TEXT PRIMARY KEY, v TEXT)`);
  await run(`CREATE TABLE IF NOT EXISTS ob_tag_log (ticket_id TEXT PRIMARY KEY, number TEXT, stage TEXT, ob_name TEXT, zuid TEXT, agent_id TEXT,
    action TEXT, mode TEXT, at TEXT DEFAULT (datetime('now')))`);
}
async function mode() { if (!_db) return 'off'; const r = await get(`SELECT v FROM ob_tag_state WHERE k = 'mode'`).catch(() => null); return r && MODES.includes(r.v) ? r.v : 'dry'; }
async function setMode(m) { if (!MODES.includes(m)) throw Object.assign(new Error('Mode must be dry, on or off'), { status: 400 }); await run(`INSERT INTO ob_tag_state (k, v) VALUES ('mode', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`, [m]); return m; }

// ── names to mentions: the shared helper (Batch 442, desk-mention.js) ─────
const M = require('./desk-mention');
const agents = () => M.agents();
const agentFor = (name) => M.agentFor(name);
/** Our own notes sent back on an edit: a mention becomes plain text, so an edit never notifies anyone again. */
const plain = (html) => M.plain(html, 'the OB');

function stageOf(t, crm) {
  const F = (crm && crm.facts) || {}, H = (crm && crm.header) || {}, cf = (t && t.customFields) || {};
  return String(F.stage || H.stage || cf['Deal Stage'] || '').trim();
}
function obOf(crm, t) {
  const P_ = require('./manager-guard').person;
  const F = (crm && crm.facts) || {}, H = (crm && crm.header) || {}, cf = (t && t.customFields) || {};
  return P_(F.ob) || P_(H.ob) || P_(cf['Onboarding Owner']) || '';
}

/**
 * What to do for this ticket's OB. Returns null when the rule does not apply, else
 * { action: 'tag'|'plain'|'skip', name, zuid, agentId, why, mode }.
 */
async function decide(t, crm) {
  if (!_db || !t) return null;
  const m = await mode();
  if (m === 'off') return null;
  if (!crm || crm.blank) return null; // no confirmed account (for example an unknown caller): nobody to tag
  const stage = stageOf(t, crm);
  if (!ONBOARDING.test(stage)) return null;
  if (crm && (crm.ambiguous || crm.sharedEmail || (crm.practiceCheck && !crm.confirmed))) return { action: 'skip', why: 'practice not confirmed', stage, mode: m };
  let tags = Array.isArray(t.tags) ? t.tags : null;
  if (!tags) { const r = await require('./aria-data').memo('tags:' + t.id, 10 * 60000, () => read(`/tickets/${t.id}/tags?limit=50`).catch(() => null)); /* Batch 455: shared 10 minute cache */ tags = ((r && (r.data || r.tags)) || []).map((x) => typeof x === 'string' ? x : (x && (x.name || x.tag)) || ''); }
  const teamName = (t.team && t.team.name) || '';
  const tob = require('./t1-roster').techobReason({ tags, teamName });
  if (tob) return { action: 'skip', why: tob, stage, mode: m };
  const name = obOf(crm, t);
  if (!name) return { action: 'skip', why: 'no onboarding owner on the deal', stage, mode: m };
  const a = await agentFor(name).catch(() => null);
  if (a && String(t.assigneeId || '') === a.id) return { action: 'skip', why: 'the OB owns the ticket', name, stage, mode: m };
  return a ? { action: 'tag', name: a.name, zuid: a.zuid, agentId: a.id, stage, mode: m } : { action: 'plain', name, why: 'not matched to a Desk agent', stage, mode: m };
}
/** The note line. Only a real 'tag' in mode 'on' carries a mention. */
function line(d, { mention = true } = {}) {
  if (!d || !d.name || (d.action !== 'tag' && d.action !== 'plain')) return '';
  const who = d.action === 'tag' && d.mode === 'on' && mention ? `zsu[@user:${d.zuid}]zsu` : esc(d.name);
  return `<div><br>OB: ${who}, FYI this onboarding client contacted T1.</div>`;
}
async function logged(ticketId) { return get(`SELECT * FROM ob_tag_log WHERE ticket_id = ?`, [String(ticketId)]).catch(() => null); }
async function record(t, d, action) {
  await run(`INSERT INTO ob_tag_log (ticket_id, number, stage, ob_name, zuid, agent_id, action, mode, at) VALUES (?,?,?,?,?,?,?,?,datetime('now'))
    ON CONFLICT(ticket_id) DO UPDATE SET stage = excluded.stage, ob_name = excluded.ob_name, zuid = excluded.zuid, agent_id = excluded.agent_id, action = excluded.action, mode = excluded.mode, at = excluded.at`,
  [String(t.id), String(t.ticketNumber || ''), d.stage || '', d.name || '', d.zuid || '', d.agentId || '', action, d.mode || '']).catch(() => {});
}

async function report({ limit = 100 } = {}) {
  const rows = await all(`SELECT * FROM ob_tag_log ORDER BY at DESC LIMIT ?`, [Math.max(1, Math.min(500, Number(limit) || 100))]);
  const counts = {}; for (const r of await all(`SELECT action, COUNT(*) AS n FROM ob_tag_log GROUP BY action`)) counts[r.action] = r.n;
  return { mode: await mode(), counts, rows };
}
/** How many OB names (from recent Desk tickets' Onboarding Owner and the CRM) match a Desk agent with a zuid. */
async function mapping(names) { const m = await M.mapping(names); return { deskAgents: m.deskAgents, withZuid: m.withZuid, obNames: m.names, mapped: m.mapped, unmatched: m.unmatched }; }

module.exports = { setDB, setDeps, initSchema, mode, setMode, decide, line, plain, logged, record, report, mapping, agents, _key: key };
