import { describe, it, expect } from 'vitest';
const E = require('../../lib/expert');

describe('Expert data reports (Batch 444)', () => {
  it('knows a month-wise report from a how-to question', () => {
    expect(E._isReport('from Dec 2025, total clients joined adit and adit pay, left adit and adit pay month wise report needed')).toBe(true);
    expect(E._isReport('weekly ticket count by agent for November')).toBe(true);
    expect(E._isReport('bar chart needed for adit pay also') ).toBe(false);
    expect(E._isReport('How do I change the voicemail greeting?')).toBe(false);
    expect(E._isReport('How can I add an IP address in Adit?')).toBe(false);
  });
  it('draws the table and chart straight from the lookup figures', () => {
    const summary = `DEFINITIONS:\n- Joined: deals by agreement signed date\nTABLE:\n| Month | Joined Adit | Left Adit |\n|---|---|---|\n| Dec 2025 | 139 | 33 |\n| Jan 2026 | 111 | 50 |\n| Feb 2026 | 1,151 | 51 |\n| Dec 2026 (partial) | 5 | 54 |\nCHECKS:\n- Dec 2026 is 1 day in\nREADING: steady`;
    const v = E._reportVisuals(summary);
    expect(v[0]).toMatchObject({ type: 'table', columns: ['Month', 'Joined Adit', 'Left Adit'] });
    expect(v[0].rows.length).toBe(4);
    expect(v[0].rows[2]).toEqual(['Feb 2026', '1,151', '51']);
    expect(v[1]).toMatchObject({ type: 'bar', values: [139, 111, 1151, 5] });
    expect(E._reportVisuals('ACCOUNT: x\nFINDINGS:\n- y')).toEqual([]);
  });
});

describe('Reports are for admins only (Batch 444)', () => {
  it('a non-admin asking for a report, or following up in a report conversation, gets the admins-only answer', async () => {
    const E2 = require('../../lib/expert');
    E2.setDeps({ ai: { anyConfigured: () => true } });
    const a = await E2.ask({ question: 'clients joined adit month wise report needed', insights: false, email: 'agent@x.test' });
    expect(a.restricted).toBe(true);
    expect(a.answer.brief.bottom_line).toMatch(/admins only/);
    const b = await E2.ask({ question: 'bar chart needed for adit pay also', insights: false, email: 'agent@x.test', history: [{ role: 'user', content: 'clients joined adit month wise report needed' }, { role: 'assistant', content: '...' }] });
    expect(b.restricted).toBe(true);
  });
});
