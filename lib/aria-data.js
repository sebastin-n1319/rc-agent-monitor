'use strict';
/**
 * Batch 455: reads from Aria's warehouse (tickets, threads, notes, deals, Tech-OB) so background jobs call Zoho Desk and
 * Zoho CRM only when something changed. Aria mirrors Desk threads and notes within about a minute and the CRM about every
 * 10 minutes. Every helper returns null when Aria is off, slow or does not have the record, and the caller then reads
 * Zoho live as before, so nothing depends on Aria being up. Free and test customers are not in Aria's tables: a ticket
 * or deal Aria does not have is always read live.
 */
let D = {};
function setDeps(d) { D = d || {}; }
const P = () => require('./expert-plan');
const on = () => (D.ariaOn || P().ariaOn)();
const stats = { ok: 0, failed: 0, skipped: 0, lastError: '', byKind: {} };
let _downUntil = 0, _netFails = 0;

/** Mon to Fri, 7 AM to 7 PM CT. */
function chatHours(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  const h = Number(p.hour) % 24;
  return !['Sat', 'Sun'].includes(p.weekday) && h >= 7 && h < 19;
}
const ids = (list) => Array.from(new Set((list || []).map((x) => String(x || '').trim()).filter((x) => /^\d{6,25}$/.test(x))));
const lit = (list) => list.map((x) => `'${x}'`).join(',');
const name = (s) => String(s || '').replace(/'/g, "''").slice(0, 80);

/** One read-only query. Rows as objects, or null (Aria off, down, or the query failed). */
async function query(sql, { timeoutMs = 30000, limit = 2000, kind = 'other' } = {}) {
  const k = stats.byKind[kind] = stats.byKind[kind] || { ok: 0, failed: 0, ms: 0 }; const t0 = Date.now();
  if (!on()) { stats.skipped++; return null; }
  if (Date.now() < _downUntil) { stats.skipped++; return null; }
  try {
    const r = await (D.aria || P().aria)('query', { sql, limit }, { timeoutMs, maxChars: 2000000 });
    if (!r || r.isError) { stats.failed++; k.failed++; stats.lastError = kind + ': ' + String((r && r.text) || 'error').slice(0, 200); return null; }
    const j = JSON.parse(r.text);
    const cols = j.columns || [];
    stats.ok++; k.ok++; k.ms = Math.max(k.ms, Date.now() - t0); _netFails = 0;
    return (j.rows || []).map((row) => Object.fromEntries(cols.map((c, i) => [c, row[i]])));
  } catch (e) {
    stats.failed++; k.failed++; stats.lastError = kind + ': ' + String(e.message || e).slice(0, 200);
    // three failures in a row: leave Aria alone for 2 minutes, Zoho is read live meanwhile
    if (++_netFails >= 3) { _downUntil = Date.now() + 2 * 60e3; _netFails = 0; }
    return null;
  }
}

// Our own notes (Expert, case notes, automation), left out of the note count so writing one never looks like a change.
const OURS_SQL = `'^\\s*(Client Name:|Case update,|Adit Expert is writing|Expert draft ready|Adit Expert (did not|could not|stopped)|Taken over by|Same caller as)'`;
const plainSql = (col) => `regexp_replace(replace(coalesce(${col}, ''), '&nbsp;', ' '), '<[^>]+>', ' ', 'g')`;

/**
 * For each ticket Aria has: status, owner, message count and time of the newest message, people's note count, and a
 * signature that changes when any of those change. Map ticket_id -> mark. Tickets missing from the map must be read live.
 */
async function marks(ticketIds) {
  const list = ids(ticketIds).slice(0, 500);
  if (!list.length) return new Map();
  const rows = await query(`with th as (select ticket_id, count(*) n, max(created_time) last from ticket_threads where ticket_id in (${lit(list)}) group by ticket_id),
cm as (select ticket_id, count(*) filter (where ${plainSql('content')} !~* ${OURS_SQL}) n, max(created_time) last from ticket_comments where ticket_id in (${lit(list)}) group by ticket_id)
select t.ticket_id, t.status, t.status_type, t.ticket_owner, coalesce(th.n, 0) tn, th.last tl, coalesce(cm.n, 0) cn, cm.last cl
from tickets t left join th on th.ticket_id = t.ticket_id left join cm on cm.ticket_id = t.ticket_id where t.ticket_id in (${lit(list)})`, { kind: 'marks' });
  if (!rows) return null;
  const m = new Map();
  for (const r of rows) {
    const id = String(r.ticket_id);
    m.set(id, { id, status: r.status || '', statusType: r.status_type || '', owner: r.ticket_owner || '', threads: Number(r.tn) || 0, lastThread: r.tl || null, notes: Number(r.cn) || 0, lastNote: r.cl || null,
      sig: [r.status_type || '', r.ticket_owner || '', Number(r.tn) || 0, r.tl || '', Number(r.cn) || 0].join('|'),
      msgSig: [r.status_type || '', r.ticket_owner || '', Number(r.tn) || 0, r.tl || ''].join('|') }); // Batch 459: without notes
  }
  return m;
}

/**
 * Open tickets with a new message, a new note, or created since `sinceMs`, on a team or owned by one of the names.
 * Returns the same marks as marks(), newest first, or null when Aria cannot answer.
 */
async function changedTickets({ sinceMs, teams = [], owners = [], limit = 300 } = {}) {
  const since = new Date(Number(sinceMs) || Date.now() - 30 * 60e3).toISOString();
  const who = [].concat(teams.map((t) => `t.ticketing_team = '${name(t)}'`), owners.filter(Boolean).length ? [`t.ticket_owner in (${owners.filter(Boolean).map((o) => `'${name(o)}'`).join(',')})`] : []);
  if (!who.length) return [];
  const rows = await query(`with act as (
  select ticket_id from ticket_threads where created_time > '${since}'
  union select ticket_id from ticket_comments where created_time > '${since}'
  union select ticket_id from tickets where created_time > '${since}')
select t.ticket_id from tickets t join act on act.ticket_id = t.ticket_id
where coalesce(t.status_type, '') <> 'Closed' and (${who.join(' or ')}) limit ${Math.min(500, Number(limit) || 300)}`, { kind: 'changed' });
  if (!rows) return null;
  const m = await marks(rows.map((r) => r.ticket_id));
  return m ? [...m.values()] : null;
}

/** Desk ticket id for a ticket number, or null. */
async function ticketIdByNumber(number) {
  const n = String(number || '').replace(/\D/g, '');
  if (!n) return null;
  const rows = await query(`select ticket_id, subject from tickets where ticket_number = '${n}' limit 1`, { timeoutMs: 10000, kind: 'ticket id' });
  return rows && rows[0] ? { id: String(rows[0].ticket_id), subject: rows[0].subject || '' } : null;
}

/** The deal's stage, CSM, CSM pod and escalation status, and its Tech-OB records (newest first). null when Aria lacks it. */
async function deal(dealId) {
  const id = ids([dealId])[0];
  if (!id) return null;
  const rows = await query(`select d.id, d.stage, d.csm, d.csm_pod, d.escalation_status from deals d where d.id = '${id}' limit 1`, { timeoutMs: 15000, kind: 'deal' });
  return rows && rows[0] ? { stage: rows[0].stage || '', csm: rows[0].csm || '', pod: rows[0].csm_pod || '', escalation: rows[0].escalation_status || '' } : null;
}
async function techOb(dealId) {
  const id = ids([dealId])[0];
  if (!id) return null;
  // Joined to the deal so "Aria has the deal but no Tech-OB record" ({ none: true }) is told apart from "Aria lacks the deal" (null).
  const rows = await query(`select d.id deal, t.id, t.owner_name, t.stage, t.created_time from deals d left join tech_ob t on t.aria_deal = d.id where d.id = '${id}' order by t.created_time desc nulls last limit 20`, { timeoutMs: 15000, kind: 'tech ob' });
  if (!rows || !rows.length) return null;
  const recs = rows.filter((r) => r.id);
  if (!recs.length) return { none: true };
  const pick = recs.find((r) => r.stage) || recs[0];
  return pick && pick.owner_name ? { name: String(pick.owner_name).trim(), stage: pick.stage || '', record: String(pick.id || '') } : null;
}

// Small time-limited cache for live Desk reads that rarely change (a ticket's tags).
const _memo = new Map();
async function memo(key, ttlMs, fn) {
  if (process.env.VITEST && !D.memo) return fn(); // other features' tests mock Desk per test
  const h = _memo.get(key);
  if (h && Date.now() - h.at < ttlMs) return h.v;
  const v = await fn();
  _memo.set(key, { at: Date.now(), v });
  if (_memo.size > 2000) _memo.delete(_memo.keys().next().value);
  return v;
}
function _reset() { _downUntil = 0; _netFails = 0; _memo.clear(); Object.assign(stats, { ok: 0, failed: 0, skipped: 0, lastError: '', byKind: {} }); }
module.exports = { setDeps, on, chatHours, query, marks, changedTickets, ticketIdByNumber, deal, techOb, memo, stats, _reset };
