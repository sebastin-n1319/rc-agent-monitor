import { describe, it, expect, beforeAll } from 'vitest';
const sqlite3 = require('sqlite3');
const xd = require('../../lib/expert-desk-draft');
const A = require('../../lib/aria-data');

describe('Batch 459: fewer unused drafts', () => {
  beforeAll(async () => { const db = new sqlite3.Database(':memory:'); xd.setDB(db); await xd.initSchema(); });
  it('an agent who used fewer than 1 in 4 drafts gets drafts on 1 ticket in 5; others always', async () => {
    const db = new sqlite3.Database(':memory:'); xd.setDB(db); await xd.initSchema();
    const ins = (o, st) => new Promise((res, rej) => db.run(`INSERT INTO expert_desk_drafts (ticket_id, status, draft_state, owner_id) VALUES ('1', 'done', ?, ?)`, [st, o], (e) => e ? rej(e) : res()));
    for (let i = 0; i < 1; i++) await ins('555', 'sent');          // Batch 473: the bar is 10% now
    for (let i = 0; i < 11; i++) await ins('555', 'agent replied');
    for (let i = 0; i < 2; i++) await ins('666', 'sent');           // 17%: no longer limited
    for (let i = 0; i < 10; i++) await ins('666', 'agent replied');
    for (let i = 0; i < 5; i++) await ins('777', 'edited');
    for (let i = 0; i < 7; i++) await ins('777', 'gone');
    for (let i = 0; i < 3; i++) await ins('888', 'agent replied'); // too few to judge
    xd._resetUse();
    expect(await xd._lowUse('555', '1978000101')).toMatch(/rarely uses drafts \(8% of 12/);
    expect(await xd._lowUse('666', '1978000101')).toBe('');
    expect(await xd._lowUse('555', '1978000105')).toBe(''); // the 1 ticket in 5 still drafted
    expect(await xd._lowUse('777', '1978000101')).toBe(''); // 5 of 12 used
    expect(await xd._lowUse('888', '1978000101')).toBe('');
    process.env.EXPERT_DRAFT_MIN_USE = '0'; expect(await xd._lowUse('555', '1978000101')).toBe(''); delete process.env.EXPERT_DRAFT_MIN_USE;
  });
  it('the case notes sweep ignores note-only changes (message signature)', async () => {
    A.setDeps({ ariaOn: () => true, aria: async () => ({ isError: false, text: JSON.stringify({ columns: ['ticket_id', 'status', 'status_type', 'ticket_owner', 'tn', 'tl', 'cn', 'cl'], rows: [['111111', 'Open', 'Open', 'X', 3, 't', 4, 'c']] }) }) });
    const m = (await A.marks(['111111'])).get('111111');
    expect(m.msgSig).toBe('Open|X|3|t');
    expect(m.sig).toBe('Open|X|3|t|4');
    A.setDeps({}); A._reset();
  });
});
