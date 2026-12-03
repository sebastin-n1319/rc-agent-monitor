import { describe, it, expect } from 'vitest';
const sqlite3 = require('sqlite3');
const SG = require('../../lib/storage-guard');

describe('Storage guard trims the ticket mirror when above the band (Batch 450)', () => {
  it('removes the oldest ticket copies step by step, never inside the last 60 days, and stops once back in the band', async () => {
    const db = new sqlite3.Database(':memory:');
    const run = (sql, p = []) => new Promise((res, rej) => db.run(sql, p, (e) => e ? rej(e) : res()));
    const get = (sql, p = []) => new Promise((res, rej) => db.get(sql, p, (e, r) => e ? rej(e) : res(r)));
    await run(`CREATE TABLE desk_ticket_snapshot (ticket_id TEXT, created_time TEXT)`);
    await run(`CREATE TABLE desk_ticket_activity (ticket_id TEXT)`);
    await run(`CREATE TABLE desk_ticket_agents (ticket_id TEXT)`);
    await run(`CREATE TABLE desk_history_state (ticket_id TEXT)`);
    await run(`CREATE TABLE desk_sync_state (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT)`);
    const day = 864e5;
    for (const [id, age] of [['a', 200], ['b', 150], ['c', 100], ['d', 80], ['e', 30]]) {
      await run(`INSERT INTO desk_ticket_snapshot VALUES (?, ?)`, [id, new Date(Date.now() - age * day).toISOString()]);
      await run(`INSERT INTO desk_ticket_activity VALUES (?)`, [id]);
    }
    SG.setDB(db);
    // live use falls by 8 points per ticket removed, starting at 81%
    const vu = async () => { const n = (await get(`SELECT COUNT(*) AS n FROM desk_ticket_snapshot`)).n; return { pct: 81, livePct: 81 - (5 - n) * 8, usedMB: 350, totalMB: 433, freeMB: 83, dbMB: 341, reclaimMB: 0 }; };
    const out = await SG.pruneMirror(vu);
    const left = (await new Promise((res) => db.all(`SELECT ticket_id FROM desk_ticket_snapshot ORDER BY ticket_id`, (e, r) => res(r)))).map((r) => r.ticket_id);
    expect(left).toEqual(['d', 'e']); // 200, 150 and 100 days old went (120 then 90 days kept); in band at 57%
    expect(out.keptDays).toBe(90);
    expect((await get(`SELECT COUNT(*) AS n FROM desk_ticket_activity`)).n).toBe(2);
    expect((await get(`SELECT value FROM desk_sync_state WHERE key = 'hot_floor'`)).value).toBeTruthy();
  });
});
