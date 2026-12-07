import { describe, it, expect, beforeEach } from 'vitest';
const sqlite3 = require('sqlite3');
const A = require('../../lib/desk-avail-time.js');

const T0 = Date.parse('2026-12-07T17:00:00Z'); // Mon Dec 7, 11 AM CT
const min = (n) => n * 60e3;
async function fresh() { const db = new sqlite3.Database(':memory:'); A.setDB(db); await A.initSchema(); }

describe('Desk availability time (Batch 468)', () => {
  beforeEach(fresh);
  it('adds the time since the last read to the state seen then', async () => {
    await A.record({ 'a@x.com': { presence: 'ONLINE' } }, T0);
    await A.record({ 'a@x.com': { presence: 'ONLINE' } }, T0 + min(3));
    await A.record({ 'a@x.com': { presence: 'OFFLINE' } }, T0 + min(6));   // the 3 minutes before this read were online
    await A.record({ 'a@x.com': { presence: 'OFFLINE' } }, T0 + min(9));
    const d = (await A.forDay('2026-12-07'))['a@x.com'];
    expect(d.availSec).toBe(360); expect(d.unavailSec).toBe(180); expect(d.since).toBe(T0);
  });
  it('does not count a long gap, so the numbers are never padded', async () => {
    await A.record({ 'a@x.com': { presence: 'ONLINE' } }, T0);
    await A.record({ 'a@x.com': { presence: 'ONLINE' } }, T0 + min(90));   // tool was not reading
    const d = (await A.forDay('2026-12-07'))['a@x.com'];
    expect(d.availSec).toBe(0);
  });
  it('keeps agents and days apart and ignores a read with no status', async () => {
    await A.record({ 'a@x.com': { presence: 'ONLINE' }, 'b@x.com': { presence: null } }, T0);
    await A.record({ 'a@x.com': { presence: 'ONLINE' }, 'b@x.com': { presence: null } }, T0 + min(3));
    const d = await A.forDay('2026-12-07');
    expect(d['a@x.com'].availSec).toBe(180); expect(d['b@x.com']).toBeUndefined();
    expect(await A.forDay('2026-12-06')).toEqual({});
  });
});
