import { describe, it, expect, beforeAll } from 'vitest';
const sqlite3 = require('sqlite3');
const O = require('../../lib/ob-tag');

const AGENTS = { data: [
  { id: '11', zuid: '9001', name: 'Stephanie Wade', status: 'ACTIVE' },
  { id: '12', zuid: '9002', name: 'Henry P', status: 'ACTIVE' },
  { id: '13', zuid: '9003', name: 'Sam Lee', status: 'ACTIVE' }, { id: '14', zuid: '9004', name: 'Sam Lee', status: 'ACTIVE' },
] };
const crmOf = (stage, ob) => ({ facts: { stage, ob }, header: {} });
const tk = (o) => Object.assign({ id: 't1', ticketNumber: '433752', assigneeId: '12', tags: [], team: { name: 'T1 - Customer Support' } }, o);

describe('OB tag on onboarding tickets (Batch 440)', () => {
  beforeAll(async () => {
    const db = new sqlite3.Database(':memory:'); O.setDB(db); await O.initSchema();
    O.setDeps({ deskRead: async (p) => /\/agents/.test(p) ? AGENTS : { data: [] } });
  });
  it('starts in dry run and only applies to onboarding deals', async () => {
    expect(await O.mode()).toBe('dry');
    expect(await O.decide(tk(), crmOf('CSM', 'Stephanie Wade'))).toBe(null);
    const d = await O.decide(tk(), crmOf('Onboarding', 'Stephanie Wade'));
    expect(d).toMatchObject({ action: 'tag', zuid: '9001', mode: 'dry' });
    expect(O.line(d)).not.toMatch(/zsu\[@user/); // dry run never mentions
  });
  it('tags with a real mention when on, and skips TechOB tickets and tickets the OB owns', async () => {
    await O.setMode('on');
    const d = await O.decide(tk(), crmOf('Onboarding', 'Stephanie Wade'));
    expect(O.line(d)).toMatch(/OB: zsu\[@user:9001\]zsu, FYI this onboarding client contacted T1/);
    expect((await O.decide(tk({ tags: ['techob-pod-4'] }), crmOf('Onboarding', 'Stephanie Wade'))).action).toBe('skip');
    expect((await O.decide(tk({ assigneeId: '11' }), crmOf('Onboarding', 'Stephanie Wade'))).why).toMatch(/OB owns/);
  });
  it('never guesses a person: unknown or shared names stay plain text', async () => {
    const a = await O.decide(tk(), crmOf('Onboarding', 'Nobody Known'));
    expect(a.action).toBe('plain'); expect(O.line(a)).toMatch(/OB: Nobody Known/); expect(O.line(a)).not.toMatch(/zsu/);
    expect((await O.decide(tk(), crmOf('Onboarding', 'Sam Lee'))).action).toBe('plain');
    expect(await O.decide(tk(), null)).toBe(null); // no confirmed account
  });
  it('an edit turns the mention back into a plain name, so nobody is notified twice', async () => {
    const html = '<div>OB: <a class="zd_v2-commentcontent-mention">zsu[@user:9001]zsu</a>, FYI</div><div>zsu[@user:9001]zsu</div>';
    const out = await O.plain(html);
    expect(out).not.toMatch(/zsu/); expect(out).toMatch(/OB: Stephanie Wade, FYI/);
  });
  it('logs once per ticket and reports name matching', async () => {
    await O.record({ id: 't1', ticketNumber: '433752' }, { name: 'Stephanie Wade', zuid: '9001', mode: 'on', stage: 'Onboarding' }, 'tagged');
    expect((await O.logged('t1')).action).toBe('tagged');
    const m = await O.mapping(['Stephanie Wade', 'Sam Lee', 'Nobody Known']);
    expect(m.mapped).toEqual(['Stephanie Wade']); expect(m.unmatched.length).toBe(2);
  });
});
