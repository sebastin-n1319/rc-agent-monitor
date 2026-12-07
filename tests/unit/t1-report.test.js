import { describe, it, expect, beforeEach } from 'vitest';
const sqlite3 = require('sqlite3');
const T = require('../../lib/t1-report.js');

const TEAM = '197800000052125116';
const NOW = new Date('2026-12-07T17:13:00Z'); // Mon Dec 7, 11:13 AM CT
const roster = { load: async () => ({ ok: true, rows: [
  { name: 'Anold Fernandes', deskId: '111', active: true, email: 'anold@example.com' },
  { name: 'Left Agent', deskId: '222', active: false, email: '' },
  { name: 'No Id', deskId: '', active: true, email: '' },
  { name: 'Evan Cruz', deskId: '333', active: true, email: 'evan@example.com' },
] }) };

function desk(over = {}) {
  const calls = [];
  const fn = async (p) => {
    calls.push(p);
    if (over.fail && over.fail(p)) throw new Error('Desk down');
    if (/organizationFields/.test(p)) return { data: [] };
    if (/assigneeId=111/.test(p)) return { data: [{ assigneeId: '111', status: 'Open', statusType: 'Open' }, { assigneeId: '111', status: 'Pending Adit', statusType: 'Open' }, { assigneeId: '111', status: 'Closed', statusType: 'Closed' }] };
    if (/assigneeId=333/.test(p)) return { data: [] };
    if (/tickets\/search/.test(p)) return { data: [
      { id: 't1', teamId: TEAM, assigneeId: '111', createdTime: '2026-12-07T13:00:00Z', modifiedTime: 'm1', channel: 'Email' },
      { id: 't2', teamId: '999', assigneeId: '888', createdTime: '2026-12-06T21:00:00Z', modifiedTime: 'm2', channel: 'Email' },
      { id: 't3', teamId: '', assigneeId: '', createdTime: '2026-12-07T15:30:00Z', modifiedTime: 'm3', channel: 'Phone' },
      { id: 't4', teamId: TEAM, assigneeId: '333', createdTime: '2026-12-07T16:00:00Z', modifiedTime: 'm4', channel: 'Chat' },
      { id: 't5', teamId: '555', assigneeId: '', createdTime: '2026-12-07T16:10:00Z', modifiedTime: 'm5', channel: 'Email' },
    ] };
    if (/tickets\/t1\/History/.test(p)) return { data: [
      { eventTime: '2026-12-07T13:05:00Z', actor: { name: 'Adit Support Ops' }, eventInfo: [{ propertyName: 'Case Owner', propertyValue: { previousValue: '', updatedValue: { name: 'Anold Fernandes', id: '111' } } }] },
      { eventTime: '2026-12-07T14:00:00Z', actor: { name: 'Anold Fernandes' }, eventInfo: { propertyName: 'Status', propertyValue: { previousValue: 'Open', updatedValue: 'Closed' } } },
      { eventTime: '2026-12-07T14:30:00Z', actor: { name: 'Anold Fernandes' }, eventInfo: [{ propertyName: 'Case Owner', propertyValue: { previousValue: 'Anold Fernandes', updatedValue: 'Bob Smith' } }] },
      { eventTime: '2026-12-05T14:30:00Z', actor: { name: 'Adit Support Ops' }, eventInfo: [{ propertyName: 'Case Owner', propertyValue: { previousValue: '', updatedValue: 'Anold Fernandes' } }] },
    ] };
    if (/tickets\/t1\/threads/.test(p)) return { data: [
      { direction: 'out', status: 'SUCCESS', createdTime: '2026-12-07T13:30:00Z', author: { name: 'Anold Fernandes', id: '111' } },
      { direction: 'out', status: 'SUCCESS', createdTime: '2026-12-07T13:40:00Z', author: { name: 'Someone Else', id: '5' } },
      { direction: 'in', status: 'SUCCESS', createdTime: '2026-12-07T13:10:00Z', author: { name: 'Client' } },
    ] };
    if (/tickets\/t4\/History/.test(p)) return { data: [] };
    if (/tickets\/t4\/threads/.test(p)) return { data: [{ direction: 'out', status: 'DRAFT', createdTime: '2026-12-07T16:30:00Z', author: { name: 'Evan Cruz', id: '333' } }] };
    return { data: [] };
  };
  fn.calls = calls; return fn;
}
async function fresh() { T._reset(); const db = new sqlite3.Database(':memory:'); T.setDB(db); await T.initSchema(); T.setDeps({ roster, now: () => NOW, monitored: async () => [{ name: 'Anold Fernandes', email: 'anold@example.com', extension: '101' }], callStats: async () => ({ inboundCalls: 4 }), extraIds: async () => [], deskRead: desk(), fetch: null }); }

describe('T1 ticket report (Batch 462)', () => {
  beforeEach(fresh);
  it('finds midnight Central and labels the slots', () => {
    expect(new Date(T.midnightCT(NOW)).toISOString()).toBe('2026-12-07T06:00:00.000Z');
    expect(T.slotLabel(0, 2)).toBe('12-2 AM');
    expect(T.slotLabel(10, 12)).toBe('10 AM-12 PM');
    expect(T.slotLabel(12, 14)).toBe('12-2 PM');
    expect(T.slotLabel(22, 24)).toBe('10 PM-12 AM');
  });
  it('counts auto, handled, transferred, closed, queue and calls per agent, each ticket once', async () => {
    const d = await T.collect(NOW);
    const a = d.rows.find((r) => r.name === 'Anold Fernandes');
    expect(d.rows.map((r) => r.name)).toEqual(['Anold Fernandes', 'Evan Cruz']); // inactive and no-id rows left out, sheet order
    expect(a).toMatchObject({ auto: 1, handled: 1, transferred: 1, closed: 1, queue: 2, calls: 4 });
    const e = d.rows.find((r) => r.name === 'Evan Cruz');
    expect(e).toMatchObject({ auto: 0, handled: 0, queue: 0, calls: null }); // a draft is not a reply; no RingCentral mapping shows ?
  });
  it('counts new T1 tickets by slot: the T1 team or no team, not other teams', async () => {
    const d = await T.collect(NOW);
    expect(d.slots.length).toBe(6);
    expect(d.slots[3]).toMatchObject({ label: '6-8 AM', TOTAL: 1, EMAIL: 1 });
    expect(d.slots[4]).toMatchObject({ label: '8-10 AM', TOTAL: 1, PHONE: 1 });
    expect(d.slots[5]).toMatchObject({ label: '10 AM-12 PM', TOTAL: 1, CHAT: 1 }); // t5 is on another team, t2 was created yesterday
  });
  it('writes the message in the Deluge layout, with no em dashes, and ? for unreadable cells', async () => {
    T.setDeps({ deskRead: desk({ fail: (p) => /tickets\/t1\/History/.test(p) }) });
    const { text } = await T.runOnce({ dry: true });
    expect(text).toMatch(/^\*T1 ticket report\*\nMon Dec 7, 11:13 AM CT \(since midnight CT\)/);
    expect(text).toContain('- Open in agent queues now: 2');
    expect(text).toContain('*New T1 tickets every 2 hours (CT)*');
    expect(text).toMatch(/AGENT\s+AUTO\s+HANDLED\s+TRANSFERRED\s+CLOSED\s+QUEUE\s+CALLS/);
    expect(text).toMatch(/Anold Fernandes\s+\?\s+\?\s+\?\s+\?\s+2\s+4/);
    expect(text).toMatch(/TEAM\s+0\+\?/);
    expect(text).not.toMatch(/[—–]/);
    expect((text.match(/```/g) || []).length).toBe(4);
  });
  it('reads History 50 at a time, the most Desk allows', async () => {
    const dk = desk(); T.setDeps({ deskRead: dk }); await T.collect(NOW);
    const h = dk.calls.filter((p) => /History/.test(p));
    expect(h.length).toBeGreaterThan(0); expect(h.every((p) => /limit=50/.test(p))).toBe(true);
  });
  it('a dry run never posts, and the webhook never shows in a stored error', async () => {
    process.env.T1_REPORT_WEBHOOK_URL = 'https://chat.googleapis.com/v1/spaces/AAA/messages?key=SECRETKEY&token=SECRETTOK';
    let sent = 0; T.setDeps({ fetch: async () => { sent++; throw new Error('boom https://chat.googleapis.com/v1/spaces/AAA/messages?key=SECRETKEY&token=SECRETTOK'); } });
    await T.runOnce({ dry: true }); expect(sent).toBe(0);
    await T.saveSettings({ live: true });
    const r = await T.runOnce({}); expect(sent).toBe(1); expect(r.posted).toBe(false);
    const st = await T.status();
    expect(JSON.stringify(st)).not.toMatch(/SECRET/);
    expect(st.webhookSet).toBe(true);
    delete process.env.T1_REPORT_WEBHOOK_URL;
  });
  it('post now posts once even when live is off, and never when dry', async () => {
    process.env.T1_REPORT_WEBHOOK_URL = 'https://chat.googleapis.com/v1/spaces/AAA/messages?key=K&token=T';
    let sent = 0; T.setDeps({ fetch: async () => { sent++; return { ok: true, status: 200, text: async () => '' }; } });
    await T.runOnce({}); expect(sent).toBe(0);                 // live is off by default
    const r = await T.runOnce({ force: true, key: 'post-now' }); expect(sent).toBe(1); expect(r.posted).toBe(true);
    await T.runOnce({ force: true, dry: true }); expect(sent).toBe(1);
    delete process.env.T1_REPORT_WEBHOOK_URL;
  });
  it('runs at the set hours on weekdays, once per hour', async () => {
    const at = (iso) => T.tick(new Date(iso));
    expect(await at('2026-12-07T12:30:00Z')).toBeNull();            // 6:30 AM CT
    expect((await at('2026-12-07T13:00:00Z')).mode).toBe('dry');     // 7 AM CT
    expect(await at('2026-12-07T13:20:00Z')).toBeNull();            // same hour, already ran
    expect(await at('2026-12-12T13:00:00Z')).toBeNull();            // Saturday
    await T.saveSettings({ enabled: false });
    expect(await at('2026-12-08T17:00:00Z')).toBeNull();            // off
  });
  it('checks the settings it is given', async () => {
    await expect(T.saveSettings({ hours: '7,25' })).rejects.toThrow(/0 to 23/);
    await expect(T.saveSettings({ slotHours: 5 })).rejects.toThrow(/Slot size/);
    const s = await T.saveSettings({ hours: '16, 7,11', slotHours: 3 });
    expect(s.hours).toEqual([7, 11, 16]); expect(s.slotHours).toBe(3);
  });
});
