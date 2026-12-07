/* Batch 468: Desk availability time per agent per Central day.
   Zoho Desk only tells us the toggle's state right now. Every time the tool reads it (already happening, nothing extra is
   called) we add the time since the previous read to the state seen then: Online counts as available, anything else as
   unavailable. A gap longer than MAX_GAP (tool restarted, nobody had the page open) is not counted, so the numbers are
   never padded: they can be lower than real, not higher. */
'use strict';
const MAX_GAP = 12 * 60e3; // reads come every 3 minutes in chat hours and every 30 outside; beyond this the gap is unknown
const MAX_GAP_OFF_HOURS = 40 * 60e3;
let _db = null;
const run = (sql, p = []) => new Promise((res, rej) => _db.run(sql, p, function (e) { e ? rej(e) : res(this); }));
const all = (sql, p = []) => new Promise((res, rej) => _db.all(sql, p, (e, r) => e ? rej(e) : res(r)));
function setDB(db) { _db = db; }
async function initSchema() {
  await run(`CREATE TABLE IF NOT EXISTS desk_avail_day (day TEXT, email TEXT, avail_ms INTEGER DEFAULT 0, unavail_ms INTEGER DEFAULT 0, first_ms INTEGER, last_ms INTEGER, last_state TEXT, PRIMARY KEY (day, email))`);
  await run(`DELETE FROM desk_avail_day WHERE day < date('now','-45 day')`).catch(() => {});
}
function dayOf(ms) { return new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }); }

/** data: { email: { presence } } as read from Desk. Adds the time since each agent's previous sample. */
async function record(data, now = Date.now(), { offHours = false } = {}) {
  if (!_db || !data) return 0;
  const day = dayOf(now); let n = 0;
  const cap = offHours ? MAX_GAP_OFF_HOURS : MAX_GAP;
  for (const email of Object.keys(data)) {
    const presence = data[email] && data[email].presence; if (!presence) continue;
    const state = presence === 'ONLINE' ? 'on' : 'off';
    const row = (await all(`SELECT last_ms, last_state FROM desk_avail_day WHERE day=? AND email=?`, [day, email]))[0];
    if (!row) { await run(`INSERT INTO desk_avail_day (day, email, first_ms, last_ms, last_state) VALUES (?,?,?,?,?)`, [day, email, now, now, state]); n++; continue; }
    const gap = now - row.last_ms;
    if (gap <= 0) continue;
    // time since the previous read belongs to the state seen at that read, only when the gap is a normal one
    const add = gap <= cap ? gap : 0;
    const col = row.last_state === 'on' ? 'avail_ms' : 'unavail_ms';
    await run(`UPDATE desk_avail_day SET ${col} = ${col} + ?, last_ms=?, last_state=? WHERE day=? AND email=?`, [add, now, state, day, email]);
    n++;
  }
  return n;
}
/** email -> { availSec, unavailSec, since (ms of the first read that day) } for one Central day. */
async function forDay(day) {
  if (!_db) return {};
  const out = {};
  for (const r of await all(`SELECT email, avail_ms, unavail_ms, first_ms FROM desk_avail_day WHERE day=?`, [day])) out[r.email] = { availSec: Math.round(r.avail_ms / 1000), unavailSec: Math.round(r.unavail_ms / 1000), since: r.first_ms };
  return out;
}
module.exports = { setDB, initSchema, record, forDay, dayOf, MAX_GAP };
