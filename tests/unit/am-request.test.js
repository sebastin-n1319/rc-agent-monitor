import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
const sqlite3 = require('sqlite3');
const A = require('../../lib/am-request');
const M = require('../../lib/desk-mention');

const AGENTS = { data: [
  { id: '21', zuid: '7001', name: 'Gareth Perry', emailId: 'gareth@x.test', status: 'ACTIVE' },
  { id: '22', zuid: '7002', name: 'Kate Wilson', emailId: 'kate@x.test', status: 'ACTIVE' },
  { id: '23', zuid: '7003', name: 'Ronnie G', emailId: 'ronnie@x.test', status: 'ACTIVE' },
  { id: '24', zuid: '7004', name: 'Anold Fernandes', status: 'ACTIVE' },
  { id: '25', zuid: '7005', name: 'Molly Selene', emailId: 'molly@x.test', status: 'ACTIVE' },
  { id: '26', zuid: '7006', name: 'Mike Norris', emailId: 'mike@x.test', status: 'ACTIVE' },
] };
let THREADS = [], FULL = {}, COMMENTS = [], AI = null, POSTS = [];
const crmOf = (csm, managers, more) => Object.assign({ facts: Object.assign({ csm, managers: managers || [] }, (more && more.facts) || {}), header: {}, account: { name: 'iRefract' } }, (more && more.top) || {});
const tk = (o) => Object.assign({ id: 't9', ticketNumber: '434783', assignee: { firstName: 'Anold', lastName: 'Fernandes', emailId: 'anold@x.test' } }, o);
const th = (id, dir, summary, author, at) => ({ id, direction: dir, summary, author: author || { name: dir === 'in' ? 'Client' : 'Anold Fernandes' }, createdTime: at || '2026-11-30T22:3' + id + ':00Z' });

describe('Account manager requests (Batch 442)', () => {
  beforeAll(async () => {
    const db = new sqlite3.Database(':memory:'); A.setDB(db); await A.initSchema();
    M._reset();
    A.setDeps({
      deskRead: async (p) => /\/agents/.test(p) ? AGENTS : /\/threads\/(\w+)$/.test(p) ? FULL[p.match(/\/threads\/(\w+)$/)[1]] || {} : /\/threads/.test(p) ? { data: THREADS } : /\/comments/.test(p) ? { data: COMMENTS } : { data: [] },
      ai: { bestJSON: async () => { AI.calls++; return { json: AI.json }; } },
      resolveChatId: async (em) => em === 'gareth@x.test' ? '111' : null,
      postChat: async (text) => { POSTS.push(text); return { ok: true }; },
    });
  });
  beforeEach(() => { COMMENTS = []; POSTS = []; AI = { calls: 0, json: { match: true, ask: '30 minute checkpoint', times: '1 to 3 PM MST', why: 'asks for a checkpoint with Gareth', confidence: 0.95 } }; });

  it('the word check only lets possible requests through to AI', () => {
    expect(A.maybe('When are you available for a 30 minute checkpoint?', '')).toBe(true);
    expect(A.maybe('I would like to speak to my account manager', '')).toBe(true);
    expect(A.maybe('Our texts are not going out since Monday', '')).toBe(false);
    expect(A.maybe("I'm free 1 to 3 PM MST", 'Adit: happy to set up a call with your account manager')).toBe(true);
    expect(A.maybe("I'm free 1 to 3 PM MST", 'Client: texts are not sending')).toBe(false);
    expect(A.ownPart('Can we meet Tuesday?\nOn Mon, Nov 30, 2026 at 4 PM Adit wrote:\nschedule a call with your account manager')).toBe('Can we meet Tuesday?');
  });

  it('starts in dry run: logs who it would tag and writes nothing', async () => {
    THREADS = [th('1', 'in', 'Hey Gareth, when are you available for a 30 minute checkpoint?')];
    FULL['1'] = { content: '<div>Hey Gareth, let\'s find a time. When are you available for a 30 minute checkpoint?</div>' };
    expect(await A.mode()).toBe('dry');
    const d = await A.decide(tk(), crmOf('Gareth Perry'));
    expect(d).toMatchObject({ action: 'tag', mode: 'dry', times: '1 to 3 PM MST' });
    expect(A.line(d)).not.toMatch(/zsu\[@user/);
    await A.done(tk(), d, false);
    const rep = await A.report();
    expect(rep.rows[0]).toMatchObject({ number: '434783', action: 'would tag' });
    expect(rep.rows[0].chat_state).toBe(null);
    expect(await A.decide(tk(), crmOf('Gareth Perry'))).toBe(null); // once per client message
  });

  it('when on, mentions the AM in the note line and gives the T1 owner the instruction', async () => {
    await A.setMode('on');
    THREADS = [th('1', 'in', 'checkpoint?'), th('2', 'in', 'I am free 1 to 3 PM MST')];
    FULL['2'] = { content: 'Hi Gareth, when are you available for a call? I am free 1 to 3 PM MST' };
    const d = await A.decide(tk(), crmOf('Gareth Perry'));
    const l = A.line(d);
    expect(l).toMatch(/Account manager request: zsu\[@user:7001\]zsu, the client is asking for a 30 minute checkpoint\. Their availability: 1 to 3 PM MST\./);
    expect(l).toMatch(/do not book the call yourself/);
  });

  it('never guesses: an AM who is not a Desk agent stays plain text and the fallback lead is tagged', async () => {
    THREADS = [th('3', 'in', 'please have my account manager call me')];
    FULL['3'] = { content: 'Please have my account manager call me about our renewal.' };
    const d = await A.decide(tk({ id: 't10' }), crmOf('Nobody Known'));
    const l = A.line(d);
    expect(l).toMatch(/Nobody Known \(not a Desk agent, so zsu\[@user:7003\]zsu is tagged instead\)/);
    expect(l).not.toMatch(/Nobody Known zsu/);
  });

  it('tags every AM when no deal is linked and the deals have different AMs', async () => {
    THREADS = [th('4', 'in', 'speak to my account manager')];
    FULL['4'] = { content: 'I would like to speak to my account manager.' };
    const d = await A.decide(tk({ id: 't11' }), crmOf('', ['Gareth Perry', 'Kate Wilson']));
    expect(A.line(d)).toMatch(/zsu\[@user:7001\]zsu, zsu\[@user:7002\]zsu, .*more than one account manager/);
  });

  it('skips when AI says no, and when the AM already wrote on the ticket', async () => {
    AI.json = { match: false, confidence: 0.9 };
    THREADS = [th('5', 'in', 'can we hop on a call to fix texts')];
    FULL['5'] = { content: 'Can we hop on a call to fix our texts?' };
    expect(await A.decide(tk({ id: 't12' }), crmOf('Gareth Perry'))).toBe(null);
    expect(await A.decide(tk({ id: 't12' }), crmOf('Gareth Perry'))).toBe(null);
    expect(AI.calls).toBe(1); // the same message is never read twice
    AI.json = { match: true, ask: 'call', times: '', confidence: 0.9 };
    THREADS = [th('6', 'out', 'Hi, Gareth here', { name: 'Gareth Perry', id: '21' }), th('7', 'in', 'speak with my account manager')];
    FULL['7'] = { content: 'Can I speak with my account manager?' };
    const d = await A.decide(tk({ id: 't13' }), crmOf('Gareth Perry'));
    expect(d).toMatchObject({ action: 'skip', skip: 'the account manager is already on the ticket' });
  });

  it('Chat: posts in working hours with real tags, waits for 7 AM CT outside them', async () => {
    expect(A.isOpen(Date.parse('2026-12-01T15:00:00Z'))).toBe(true);  // Tue 9 AM CT
    expect(A.isOpen(Date.parse('2026-12-02T02:00:00Z'))).toBe(false); // Tue 8 PM CT
    expect(new Date(A.nextOpen(Date.parse('2026-12-02T02:00:00Z'))).toISOString()).toBe('2026-12-02T13:00:00.000Z'); // Wed 7 AM CT
    expect(new Date(A.nextOpen(Date.parse('2026-12-05T18:00:00Z'))).toISOString()).toBe('2026-12-07T13:00:00.000Z'); // Sat to Mon 7 AM CT
    const txt = await A.chatText({ ticket_id: 't9', number: '434783', account: 'iRefract', ask: '30 minute checkpoint', times: '1 to 3 PM MST', ams: JSON.stringify([{ name: 'Gareth Perry', zuid: '7001', email: 'gareth@x.test' }]), owner: JSON.stringify({ name: 'Anold Fernandes', email: 'anold@x.test' }) });
    expect(txt).toMatch(/<users\/111> @Anold Fernandes/);
    expect(txt).toMatch(/#434783/); expect(txt).toMatch(/1 to 3 PM MST/);
  });

  it('the Expert draft is told to confirm the AM will reach out (live mode only)', async () => {
    THREADS = [th('8', 'in', 'checkpoint')];
    FULL['8'] = { content: 'When are you available for a 30 minute checkpoint?' };
    const t = tk({ id: 't14' });
    const d = await A.decide(t, crmOf('Gareth Perry'));
    await A.done(t, d, true);
    const h = await A.draftHint('t14');
    expect(h).toMatch(/account manager has been looped in and will reach out/);
    expect(h).toMatch(/1 to 3 PM MST/);
  });

  it('Batch 443: checks the CSM POD against the deal, and escalated clients go to the escalation manager', async () => {
    const W = async (crm) => (await A.whoToTag(crm));
    let w = await W(crmOf('Molly Selene', [], { facts: { pod: "Molly's POD" } }));
    expect(w.people.map((p) => p.name)).toEqual(['Molly Selene']); expect(w.note).toBe('');
    w = await W(crmOf('Gareth Perry', [], { facts: { pod: "Molly's POD" } }));
    expect(w.people.map((p) => p.name)).toEqual(['Molly Selene', 'Gareth Perry']); expect(w.note).toMatch(/both are tagged/);
    w = await W(crmOf('', [], { facts: { pod: "Molly's POD" } }));
    expect(w.people.map((p) => p.name)).toEqual(['Molly Selene']);
    w = await W(crmOf('Kate Wilson', [], { facts: { pod: 'Pod B' } }));
    expect(w.people.map((p) => p.name)).toEqual(['Kate Wilson']);
    w = await W(crmOf('Molly Selene', [], { facts: { pod: "Molly's POD", escOwner: 'Mike Norris - Escalation Manager' } }));
    expect(w.people).toMatchObject([{ name: 'Mike Norris', zuid: '7006', role: 'escalation manager' }]);
    w = await W(crmOf('Molly Selene', [], { top: { escAlert: { tier: '1' } } }));
    expect(w.people).toEqual([]); expect(w.how).toMatch(/escalated/);
    w = await W(crmOf('Molly Selene', [], { top: { sharedEmail: ['A', 'B'] } }));
    expect(w.people).toEqual([]); expect(w.note).toMatch(/not confirmed/);
    expect((await W(null)).people).toEqual([]);
  });
});
