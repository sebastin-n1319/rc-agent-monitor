import { describe, it, expect } from 'vitest';
const sqlite3 = require('sqlite3');

describe('Zoho API meter (Batch 453)', () => {
  it('counts Zoho calls by API, route and caller, and ignores other hosts', async () => {
    const orig = globalThis.fetch;
    globalThis.fetch = async () => ({ ok: true });
    try {
      const M = require('../../lib/api-meter');
      M.install();
      await fetch('https://desk.zoho.com/api/v1/tickets/197800000123456/threads?limit=50');
      await fetch('https://desk.zoho.com/api/v1/tickets/197800000999999/threads');
      await fetch('https://www.zohoapis.com/crm/v6/coql');
      await fetch('https://example.com/x');
      const db = new sqlite3.Database(':memory:'); await M.initSchema(db);
      const r = await M.report();
      expect(r.total).toBe(3);
      expect(r.byApi).toEqual([{ api: 'desk', n: 2 }, { api: 'crm', n: 1 }]);
      expect(r.topRoutes[0]).toMatchObject({ api: 'desk', route: '/tickets/:id/threads', n: 2 });
      expect(r.topRoutes[0].caller).toMatch(/api-meter\.test\.js|unknown/);
    } finally { globalThis.fetch = orig; }
  });
});
