import { describe, it, expect, beforeEach } from 'vitest';
const sqlite3 = require('sqlite3');
const R = require('../../lib/t1-report.js');
const N = require('../../lib/next-agent.js');

const TEAM = '197800000052125116';
const NOW = new Date('2026-12-07T17:13:00Z'); // Mon Dec 7, 11:13 AM CT
const A = '111', B = '222', C = '333', X = '444';
const row = (name, id, o = {}) => Object.assign({ name, deskId: id, active: true, general: true, weight: 1, email: '' }, o);
const rosterRows = [row('Ann A', A), row('Bob B', B), row('Cy C', C, { weight: 0.5 }), row('Dee D', X, { general: false })];
const roster = { load: async () => ({ ok: true, rows: rosterRows }) };
const auto = (to, id, at = '2026-12-07T13:05:00Z', actor = 'Adit Support Ops') => ({ eventTime: at, actor: { name: actor }, eventInfo: [{ propertyName: 'Case Owner', propertyValue: { previousValue: '', updatedValue: { name: to, id } } }] });
// t1: set to Ann by automation, then moved to Bob (moved away does not reduce Ann); t2: Ann twice (counts once); t3: set by a person, not automation
const hist = { t1: [auto('Ann A', A), { eventTime: '2026-12-07T14:00:00Z', actor: { name: 'Ann A' }, eventInfo: [{ propertyName: 'Case Owner', propertyValue: { previousValue: 'Ann A', updatedValue: 'Bob B' } }] }], t2: [auto('Ann A', A), auto('Ann A', A, '2026-12-07T15:00:00Z')], t3: [auto('Bob B', B, '2026-12-07T13:30:00Z', 'Someone')], t4: [auto('Bob B', B, '2026-12-07T13:40:00Z')] };
function desk() {
  return async (p) => {
    if (/organizationFields/.test(p)) return { data: [] };
    if (/assigneeId=/.test(p)) return { data: [] };
    if (/tickets\/search/.test(p)) return { data: ['t1', 't2', 't3', 't4'].map((id) => ({ id, teamId: TEAM, assigneeId: '', modifiedTime: 'm' + id, createdTime: '2026-12-07T12:00:00Z' })) };
    const m = /tickets\/(t\d)\/History/.exec(p); if (m) return { data: hist[m[1]] || [] };
    return { data: [] };
  };
}
async function fresh(queues = {}) {
  R._reset(); N._reset();
  const db = new sqlite3.Database(':memory:'); R.setDB(db); N.setDB(db); await R.initSchema(); await N.initSchema();
  R.setDeps({ roster, now: () => NOW, deskRead: desk(), extraIds: async () => [], monitored: async () => [], callStats: async () => ({}) });
  N.setDeps({ roster, now: () => NOW, queueOf: async (id) => queues[id] == null ? 0 : queues[id], inHours: () => true });
  await N.rebuild(); await N.refreshQueues();
}
const ask = (o) => N.nextAgent(o);

describe('next agent (Batch 469)', () => {
  beforeEach(() => fresh());
  it('counts exactly what the report shows in its AUTO column', async () => {
    const d = await R.collect(NOW);
    const reportAuto = Object.fromEntries(d.rows.map((r) => [r.name, r.auto]));
    const st = await N.status(); const mine = Object.fromEntries(st.rows.map((r) => [r.name, r.count]));
    expect(mine['Ann A']).toBe(reportAuto['Ann A']); expect(mine['Bob B']).toBe(reportAuto['Bob B']); expect(mine['Cy C']).toBe(reportAuto['Cy C']);
    expect(mine['Ann A']).toBe(2);   // t1 (even though it moved away) and t2 once
    expect(mine['Bob B']).toBe(1);   // t4 only: t3 was set by a person
  });
  it('counts only grow within a day: a later read that misses a ticket does not lose it', async () => {
    const before = (await N.status()).rows.find((r) => r.id === A).count;
    R.setDeps({ deskRead: async (p) => /tickets\/search/.test(p) ? { data: [] } : desk()(p) }); await N.rebuild();   // the search skips every ticket this time
    expect((await N.status()).rows.find((r) => r.id === A).count).toBe(before);
  });
  it('keeps a log of every call, refused ones too, and never stores a key', async () => {
    await N.logCall({ status: 401, ticket: '1', note: 'a key was sent but it is not the right one' });
    await N.logCall({ status: 503, ticket: '2', note: 'The counts are not built yet', ms: 5 });
    await N.logCall({ status: 200, ticket: '3', agent: 'Ann A', note: 'lowest count today', nEligible: 4, ms: 3 });
    const c = (await N.status()).calls;
    expect(c.map((x) => x.status)).toEqual([200, 503, 401]);     // newest first
    expect(JSON.stringify(c)).not.toMatch(/key":/i);
  });
  it('picks the lowest count, leaves out roster-excluded agents, and does not write anything', async () => {
    const r = await ask({ eligible: [A, B, C, X, '999'], ticket: '5001', dry: true });
    expect(r.agentId).toBe(C); expect(r.name).toBe('Cy C');
    expect(r.reason).toMatch(/lowest count/); expect(r.reason).toMatch(/general tickets No/); expect(r.reason).toMatch(/not on the roster/);
    expect(r.counts).toMatchObject({ [A]: 2, [B]: 1, [C]: 0 });
  });
  it('ranks by count divided by share weight', async () => {
    // Cy has weight 0.5, so 1 ticket counts as 2; Bob has 1 of weight 1, Cy 0 now: give Cy one real pick
    await ask({ eligible: [C], ticket: '5001' });        // Cy 0 -> 1 provisional
    const r = await ask({ eligible: [B, C], ticket: '5002', dry: true });
    expect(r.agentId).toBe(B);                           // Bob 1/1 = 1, Cy 1/0.5 = 2
  });
  it('adds a provisional +1 right away so back to back tickets spread', async () => {
    const first = await ask({ eligible: [A, B], ticket: '6001' });      // Bob 1 vs Ann 2 -> Bob
    expect(first.agentId).toBe(B);
    const second = await ask({ eligible: [A, B], ticket: '6002' });     // Bob 2 now ties Ann 2: smaller queue, then least recent -> Ann
    expect(second.agentId).toBe(A);
    expect((await N.status()).rows.find((r) => r.id === B).provisional).toBe(1);
  });
  it('is idempotent per ticket', async () => {
    const a = await ask({ eligible: [A, B], ticket: '7001' }), b = await ask({ eligible: [A, B], ticket: '7001' });
    expect(b.agentId).toBe(a.agentId); expect(b.reason).toMatch(/already picked/);
    const st = await N.status(); expect(st.rows.reduce((n, r) => n + r.provisional, 0)).toBe(1);
  });
  it('a dry call records nothing that counts', async () => {
    await ask({ eligible: [A, B], ticket: '8001', dry: true });
    expect((await N.status()).rows.every((r) => r.provisional === 0)).toBe(true);
    const real = await ask({ eligible: [A, B], ticket: '8001' }); expect(real.reason).not.toMatch(/already picked/);
  });
  it('breaks ties on the smaller open queue', async () => {
    await fresh({ [A]: 9, [B]: 3 });
    await N.rebuild();
    const r = await ask({ eligible: [A, B], ticket: '9001', dry: true });   // Ann 2, Bob 1 -> Bob anyway; make it a tie with a weight-free pair
    expect(r.agentId).toBe(B);
    const t = N.choose([{ id: 'a', name: 'A', count: 3, weight: 1, queue: 9, last: 0, order: 0 }, { id: 'b', name: 'B', count: 3, weight: 1, queue: 3, last: 0, order: 1 }], []);
    expect(t.row.id).toBe('b'); expect(t.reason).toMatch(/smaller open queue/);
  });
  it('drops anyone at or over the cap', async () => {
    await fresh({ [B]: 25 });
    const r = await ask({ eligible: [A, B], cap: 25, ticket: '9101', dry: true });
    expect(r.agentId).toBe(A); expect(r.reason).toMatch(/at the cap/);
  });
  it('limits a run: the lowest agent with the last 2 picks gives way when someone is within 2', async () => {
    const rows = [{ id: 'a', name: 'A', count: 4, weight: 1, queue: 0, last: 5, order: 0 }, { id: 'b', name: 'B', count: 5, weight: 1, queue: 0, last: 1, order: 1 }, { id: 'c', name: 'C', count: 9, weight: 1, queue: 0, last: 0, order: 2 }];
    expect(N.choose(rows, ['a', 'a']).row.id).toBe('b');       // B is within 2 of A
    expect(N.choose(rows, ['b', 'a']).row.id).toBe('a');       // not two in a row
    expect(N.choose([rows[0], rows[2]], ['a', 'a']).row.id).toBe('a');   // nobody within 2: no change
  });
  it('answers nobody (200 style) when no one qualifies, and an error when the counts are not ready', async () => {
    const r = await ask({ eligible: [X], ticket: '9201', dry: true });
    expect(r.agentId).toBeNull(); expect(r.reason).toMatch(/nobody qualifies/);
    expect((await ask({ eligible: [], dry: true })).reason).toMatch(/no eligible/);
    N._reset();
    await expect(ask({ eligible: [A] })).rejects.toThrow(/not built/);
  });
  it('sets an agent share in percent, writes it through the roster, uses it at once and logs who did it (Batch 474)', async () => {
    const wrote = [];
    N.setDeps({ roster: { load: roster.load, setWeight: async (id, w) => { wrote.push([id, w]); return { row: 5, weight: w === null ? 1 : w }; } } });
    const r = await N.setShare({ id: B, percent: 25, by: 'boss@x.com' });
    expect(wrote).toEqual([[B, 0.25]]); expect(r.weight).toBe(0.25); expect(r.was).toBe(1);
    const st = await N.status();
    expect(st.rows.find((x) => x.id === B).weight).toBe(0.25);
    expect(st.shareLog[0]).toMatchObject({ agent: 'Bob B', from: 1, to: 0.25, by: 'boss@x.com' });
    // 1 ticket at a share of 0.25 counts as 4, so Ann (2 at 1) is ahead of Bob now
    expect((await ask({ eligible: [A, B], ticket: '9301', dry: true })).agentId).toBe(A);
    await expect(N.setShare({ id: '999', percent: 50 })).rejects.toThrow(/not in the roster/);
    await expect(N.setShare({ id: A, percent: 'abc' })).rejects.toThrow(/number/);
    await N.setShare({ id: B, percent: '' }); expect(wrote[1]).toEqual([B, null]);
  });
  it('reads a Case Owner given as plain text and as an object, and an automation actor only', () => {
    const who = (name, id) => (id === A || name === 'Ann A' ? { deskId: A } : null);
    const v = { ev: [{ prop: 'case owner', actor: 'Adit Support Ops', next: 'Ann A', nextId: '' }, { prop: 'case owner', actor: 'Zed', next: 'Ann A', nextId: A }, { prop: 'status', actor: 'Adit Support Ops', next: 'Ann A', nextId: A }] };
    expect([...N.autoAgents(v, who)]).toEqual([A]);
  });
});

describe('roster write limits (Batch 474)', () => {
  it('refuses a share outside 5% to 300% and a missing agent before touching the sheet', async () => {
    const R = require('../../lib/t1-roster.js'); R.setDeps({ writeCell: async (id, w) => ({ row: 2, weight: w === null ? 1 : w }) });
    await expect(R.setWeight('1', 0.01)).rejects.toThrow(/between 5% and 300%/);
    await expect(R.setWeight('1', 4)).rejects.toThrow(/between 5% and 300%/);
    await expect(R.setWeight('', 1)).rejects.toThrow(/No agent/);
    expect((await R.setWeight('1', 1.2)).weight).toBe(1.2);
    R.setDeps({ writeCell: null });
  });
});

describe('roster columns for the round robin (Batch 469)', () => {
  it('reads General tickets (P) and Share weight (U); only an explicit No or Inactive leaves the pool', () => {
    const mk = (b, n, p, u) => { const r = Array(21).fill(''); r[0] = 'X'; r[1] = b; r[13] = n; r[15] = p; r[20] = u; return r; };
    const rows = require('../../lib/t1-roster.js')._parse([mk('1', 'Active', '', ''), mk('2', 'Active', 'No', '0.5'), mk('3', 'Active', 'Yes', 'abc'), mk('4', 'Inactive', 'Yes', '1')]);
    expect(rows.map((r) => [r.general, r.weight, r.active])).toEqual([[true, 1, true], [false, 0.5, true], [true, 1, true], [true, 1, false]]);
  });
});
