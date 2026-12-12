import { describe, it, expect } from 'vitest';
const T = require('../../lib/expert-ticket');
const page = (n, tag) => ({ data: { data: Array.from({ length: n }, (_, i) => ({ id: tag + i })) } });

describe('Desk history paging (audit fix)', () => {
  it('reads one page when the ticket has fewer than 99 events', async () => {
    const calls = []; T.setDesk({ fetchRaw: async (u) => { calls.push(u); return page(10, 'a'); } });
    const r = await T._historyAll('1');
    expect(r.data.data).toHaveLength(10); expect(calls).toHaveLength(1);
  });
  it('keeps reading while pages are full, up to three pages', async () => {
    const calls = []; T.setDesk({ fetchRaw: async (u) => { calls.push(u); return page(99, 'p' + calls.length + '_'); } });
    const r = await T._historyAll('1');
    expect(r.data.data).toHaveLength(297); expect(calls).toHaveLength(3);
    expect(calls[1]).toContain('from=100'); expect(calls[2]).toContain('from=199');
  });
  it('stops on an empty or failed later page and keeps what it has', async () => {
    let n = 0; T.setDesk({ fetchRaw: async () => { n++; if (n === 1) return page(99, 'a'); throw new Error('boom'); } });
    const r = await T._historyAll('1');
    expect(r.data.data).toHaveLength(99);
  });
});
