import { describe, it, expect, beforeAll, afterEach } from 'vitest';
const sqlite3 = require('sqlite3');
const A = require('../../lib/aria-data');
const xd = require('../../lib/expert-desk-draft');

const reply = (columns, rows) => ({ isError: false, text: JSON.stringify({ columns, rows }) });

describe('Batch 455: Aria reads before Zoho', () => {
  afterEach(() => { A.setDeps({}); A._reset(); });
  it('returns null when Aria is off, and rows as objects when on', async () => {
    A.setDeps({ ariaOn: () => false });
    expect(await A.query('select 1')).toBe(null);
    A.setDeps({ ariaOn: () => true, aria: async () => reply(['a', 'b'], [[1, 'x']]) });
    expect(await A.query('select 1')).toEqual([{ a: 1, b: 'x' }]);
  });
  it('leaves Aria alone for 2 minutes after it cannot be reached', async () => {
    let n = 0;
    A.setDeps({ ariaOn: () => true, aria: async () => { n++; throw new Error('timeout'); } });
    expect(await A.query('select 1')).toBe(null);
    expect(await A.query('select 1')).toBe(null);
    expect(n).toBe(1);
  });
  it('a query error is not an outage', async () => {
    let n = 0;
    A.setDeps({ ariaOn: () => true, aria: async () => { n++; return { isError: true, text: 'syntax' }; } });
    await A.query('x'); await A.query('x');
    expect(n).toBe(2);
  });
  it('marks: signature changes with a new message, only digit IDs are sent, missing tickets stay out', async () => {
    let sql = '';
    A.setDeps({ ariaOn: () => true, aria: async (n, a) => { sql = a.sql; return reply(['ticket_id', 'status', 'status_type', 'ticket_owner', 'tn', 'tl', 'cn', 'cl'], [['111111', 'Open', 'Open', 'Lincy Tabita', 3, '2026-12-03T10:00:00Z', 1, null]]); } });
    const m = await A.marks(['111111', "2'; drop table x"]);
    expect(sql).not.toMatch(/drop/);
    expect(sql).toMatch(/Case update,/); // our own notes are left out of the count
    expect(m.get('111111').sig).toBe('Open|Lincy Tabita|3|2026-12-03T10:00:00Z|1');
    expect(m.has('222222')).toBe(false);
  });
  it('deal and Tech-OB: Aria first; no Tech-OB record is told apart from a deal Aria lacks', async () => {
    A.setDeps({ ariaOn: () => true, aria: async (n, a) => /tech_ob/.test(a.sql)
      ? reply(['deal', 'id', 'owner_name', 'stage', 'created_time'], /9000000001/.test(a.sql) ? [['9000000001', null, null, null, null]] : [['9000000002', '5', 'Ian Stewart', '10. Tech Onboarding Complete', 'x']])
      : reply(['id', 'stage', 'csm', 'csm_pod', 'escalation_status'], [['9000000002', 'CSM', 'Gia Evans', "Gia's POD", 'Escalated - Tier 2']]) });
    expect(await A.techOb('9000000001')).toEqual({ none: true });
    expect((await A.techOb('9000000002')).name).toBe('Ian Stewart');
    expect(await A.deal('9000000002')).toEqual({ stage: 'CSM', csm: 'Gia Evans', pod: "Gia's POD", escalation: 'Escalated - Tier 2' });
    A.setDeps({ ariaOn: () => true, aria: async () => reply(['deal'], []) });
    expect(await A.techOb('9000000003')).toBe(null);
  });
  it('chat hours are Mon to Fri, 7 AM to 7 PM CT', () => {
    expect(A.chatHours(new Date('2026-12-03T15:00:00Z'))).toBe(true); // Thu 9 AM CT
    expect(A.chatHours(new Date('2026-12-04T02:00:00Z'))).toBe(false); // Thu 8 PM CT
    expect(A.chatHours(new Date('2026-12-05T15:00:00Z'))).toBe(false); // Sat
  });
});

describe('Batch 455: draft cleanup reads Desk only for changed tickets', () => {
  const env = { ...process.env };
  beforeAll(async () => { const db = new sqlite3.Database(':memory:'); xd.setDB(db); await xd.initSchema(); });
  afterEach(() => { process.env = { ...env }; xd.setDeps({ aria: null }); });
  it('skips an unchanged ticket on the next sweep and reads it again when Aria shows a change', async () => {
    Object.assign(process.env, { ZOHO_CLIENT_ID: 'c', ZOHO_CLIENT_SECRET: 's', ZOHO_DESK_WRITE_REFRESH_TOKEN: 'r', ZOHO_DESK_ORG_ID: '1', DESK_DRAFT_FROM: 'support@adit.com' });
    const brief = { bottom_line: 'x', reply: 'Hi Dr. C,\n\nSteps.\n\nBest regards,', replies: [] };
    const reads = [];
    let threads = [];
    let sig = 'Open|A|1|t1|0';
    xd.setDeps({ ai: null, expert: { ask: async () => ({ logId: 77, answer: { brief } }) },
      deskRead: async (p) => { reads.push(p); return /threads/.test(p) ? { data: threads } : { ticketNumber: '429977', email: 'dr@x.com' }; },
      aria: { marks: async (list) => new Map(list.map((id) => [String(id), { id: String(id), sig }])) },
      fetch: async (url) => /oauth/.test(url) ? { json: async () => ({ access_token: 't', expires_in: 3600 }) } : { ok: true, status: 200, text: async () => JSON.stringify({ id: /draftReply/.test(url) ? 'd77' : 'c77' }) } });
    const r = await xd.start({ ticketId: '1978000977', mode: 'save' });
    for (let i = 0; i < 40 && (await xd.status(r.jobId)).status !== 'done'; i++) await new Promise((res) => setTimeout(res, 25));
    expect((await xd.status(r.jobId)).status).toBe('done');
    threads = [{ id: 'd77', direction: 'out', status: 'DRAFT', createdTime: new Date().toISOString() }];
    reads.length = 0;
    await xd.sweep();
    const count = () => reads.filter((p) => /1978000977\/threads/.test(p)).length;
    const first = count();
    expect(first).toBeGreaterThanOrEqual(1);
    const s2 = await xd.sweep();
    expect(count()).toBe(first); // unchanged: no Desk read
    expect(s2.unchanged).toBeGreaterThanOrEqual(1);
    sig = 'Open|A|2|t2|0';
    await xd.sweep();
    expect(count()).toBe(first + 1); // a new message: read live
  });
});

describe('Batch 455: case notes sweep uses Aria to find changed tickets', () => {
  const dn = require('../../lib/ticket-doc-note.js');
  it('touches a ticket only when its Aria signature changed, and searches Desk when Aria cannot answer', async () => {
    const db = new sqlite3.Database(':memory:'); dn.setDB(db); await dn.initSchema(); dn._reset();
    const T = { id: '1978000666', ticketNumber: '123666', teamId: '197800000052125116', statusType: 'Open', modifiedTime: new Date().toISOString() };
    const reads = []; let sig = 'Open|Lincy Tabita|1|t|0', ariaUp = true;
    dn.setDeps({
      deskRead: async (p) => { reads.push(p); return /search/.test(p) ? { data: [T] } : /threads|comments/.test(p) ? { data: [] } : T; },
      ticket: { load: async () => ({ text: 'ticket text', meta: {} }) },
      expert: { crmContext: async () => null },
      ai: { bestJSON: async () => ({ json: { query: 'q', trouble: ['a'], next: ['b'] } }) },
      write: { note: async () => ({ id: 'c1' }) },
      aria: { changedTickets: async () => ariaUp ? [{ id: '1978000666', sig }] : null },
    });
    const r1 = await dn.sweep({ ownerIds: ['111'], ownerNames: ['Lincy Tabita'] });
    expect(r1.viaAria).toBe(1);
    expect(r1.deskSearch).toBe(true); // first sweep also runs the 30-minute Desk search
    reads.length = 0;
    const r2 = await dn.sweep({ ownerIds: ['111'], ownerNames: ['Lincy Tabita'] });
    expect(r2.checked).toBe(0);
    expect(reads.length).toBe(0); // nothing changed: no Desk call at all
    sig = 'Open|Lincy Tabita|2|t2|0';
    const r3 = await dn.sweep({ ownerIds: ['111'], ownerNames: ['Lincy Tabita'] });
    expect(r3.checked).toBe(1);
    ariaUp = false; reads.length = 0;
    const r4 = await dn.sweep({ ownerIds: ['111'], ownerNames: ['Lincy Tabita'] });
    expect(r4.deskSearch).toBe(true);
    expect(reads.some((p) => /search\?assigneeId=111/.test(p))).toBe(true);
    dn.setDeps({ aria: null });
  });
});
