import { describe, it, expect } from 'vitest';
const sqlite3 = require('sqlite3');

describe('Live Desk reads only for our own agents\' tickets (Batch 454)', () => {
  it('history and metrics candidates keep tickets our agents own, created, once owned or sit on our teams', async () => {
    const L = require('../../lib/desk-lifecycle');
    const db = new sqlite3.Database(':memory:'); L.setDB(db); await L.initSchema();
    const run = (sql, p = []) => new Promise((res, rej) => db.run(sql, p, (e) => e ? rej(e) : res()));
    const t = (id, o) => run(`INSERT INTO desk_ticket_snapshot (ticket_id, modified_time, assignee_email, assignee_id, created_by_id, team_id, owner_change_log) VALUES (?,?,?,?,?,?,?)`, [id, '2026-12-03T10:0' + id + ':00Z', o.email || null, o.aid || null, o.cby || null, o.team || null, o.log || null]);
    await t('1', { email: 'henry@x.test' }); await t('2', { team: 'T1' }); await t('3', { log: 'Owner changed to Lincy Tabita on 2026-12-01' });
    await t('4', { cby: '777' }); await t('5', { email: 'someone@else.test', team: 'POD' }); await t('6', {});
    const scope = { emails: ['henry@x.test'], names: ['Lincy Tabita'], agentIds: ['777'], teamIds: ['T1'] };
    const ids = (rows) => rows.map((r) => r.ticket_id).sort();
    expect(ids(await L.historyCandidates(50, scope))).toEqual(['1', '2', '3', '4']);
    expect(ids(await L.getMetricsRefreshCandidates(50, scope))).toEqual(['1', '2', '3', '4']);
    expect((await L.historyCandidates(50)).length).toBe(6); // no scope: as before
  });
});
