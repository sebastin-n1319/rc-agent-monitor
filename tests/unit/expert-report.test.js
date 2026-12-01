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

describe('Monthly counts from a live CRM module (Batch 446)', () => {
  it('runs one COUNT per month with the right date range', async () => {
    const qa = require('../../lib/crm-qa');
    const seen = []; const orig = qa.coql;
    qa.coql = async (q) => { seen.push(q); return { data: [{ 'COUNT(id)': seen.length }] }; };
    try {
      const P = require('../../lib/expert-plan');
      const r = await P._coqlMonthly({ module: 'Adit_Pay', date_field: 'Won_Date', from: '2025-12', to: '2026-02' });
      const j = JSON.parse(r.text);
      expect(j.counts.map((c) => c.month)).toEqual(['2025-12', '2026-01', '2026-02']);
      expect(seen.some((q) => /Won_Date between '2026-02-01' and '2026-02-28'/.test(q))).toBe(true);
      await P._coqlMonthly({ module: 'Adit_Pay', date_field: 'Modified_Time', from: '2026-01', to: '2026-01', where: "Status = 'PayChurn'" });
      expect(seen[seen.length - 1]).toMatch(/Modified_Time between '2026-01-01T00:00:00\+00:00' and '2026-01-31T23:59:59\+00:00' and \(Status = 'PayChurn'\)/);
      expect((await P._coqlMonthly({ module: 'Adit Pay; drop', date_field: 'x', from: '2026-01' })).isError).toBe(true);
    } finally { qa.coql = orig; }
  });
  it('a total row is kept in the table but not in the chart', () => {
    const v = E._reportVisuals('TABLE:\n| Month | Joined |\n|---|---|\n| 2026-01 | 10 |\n| 2026-02 | 12 |\n| 2026-03 | 9 |\n| Total | 31 |\nCHECKS: none');
    expect(v[0].rows.length).toBe(4); expect(v[1].labels).toEqual(['2026-01', '2026-02', '2026-03']);
  });
});

describe('The lookup loop can count by month too (Batch 449)', () => {
  it('crm_monthly_count runs through the local CRM tools', async () => {
    const qa = require('../../lib/crm-qa'); const orig = qa.coql;
    qa.coql = async () => ({ data: [{ 'COUNT(id)': 7 }] });
    try {
      const I = require('../../lib/expert-investigate');
      expect(I.LOCAL.map((t) => t.name)).toContain('crm_monthly_count');
      const r = await I._runLocal('crm_monthly_count', { module: 'Adit_Pay', date_field: 'Created_Time', from: '2026-01', to: '2026-02' });
      expect(JSON.parse(r.text).counts).toEqual([{ month: '2026-01', count: 7 }, { month: '2026-02', count: 7 }]);
    } finally { qa.coql = orig; }
  });
  it('a loop whose write-up fails still passes the raw figures on', async () => {
    const I = require('../../lib/expert-investigate');
    let n = 0;
    const out = await I.investigate({ goal: 'report', question: 'joined month wise report', budgetMs: 60000, maxCalls: 3,
      deps: { mcp: { tools: async () => [{ name: 'run_sql', inputSchema: { type: 'object' } }], instructions: async () => '', call: async () => ({ isError: false, text: '[{"m":"2026-01","n":106}]' }) },
        claude: async () => { n++; if (n === 1) return { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'a', name: 'run_sql', input: { sql: 'select 1' } }] }; throw new Error('overloaded'); } } });
    expect(out.summary).toMatch(/NOT WRITTEN UP/); expect(out.summary).toMatch(/"n":106/);
  });
});
