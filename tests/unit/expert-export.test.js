import { describe, it, expect, beforeAll, afterAll } from 'vitest';
const express = require('express');
const expert = require('../../lib/expert.js');
const X = require('../../lib/expert-export.js');

const KEY = 'unit-test-key-0123456789abcdef';
let server, base;
const get = (p, headers = {}) => fetch(base + p, { headers }).then(async (r) => ({ status: r.status, body: await r.json() }));
const ok = { authorization: 'Bearer ' + KEY };

beforeAll(async () => {
  expert._learnedChunks = async () => [{ id: 'l1', title: 'Answered before: mail jo@x.com', module: 'Engage', at: '2026-12-01', text: 'Call 555 123 4567. password: hunter2' }, { id: 'l2', title: 't', text: 'b' }];
  expert._noteChunks = async () => [{ id: '1', title: 'rule', text: 'x' }];
  const app = express();
  // same handler body as server.js
  app.get('/api/expert/export', async (req, res) => {
    if (!X.enabled()) return res.status(503).json({ success: false, error: 'Export is off' });
    if (!X.keyOk(req.get('authorization'))) return res.status(401).json({ success: false, error: 'Wrong or missing key' });
    try {
      const limit = Math.min(Math.max(Number(req.query.limit) || 200, 1), X.MAX_LIMIT);
      res.json(Object.assign({ success: true }, await X.page(String(req.query.kind || ''), Math.max(Number(req.query.offset) || 0, 0), limit)));
    } catch (e) { res.status(e.status || 500).json({ success: false, error: e.message }); }
  });
  await new Promise((r) => { server = app.listen(0, r); });
  base = 'http://127.0.0.1:' + server.address().port;
});
afterAll(() => { server && server.close(); delete process.env.EXPERT_EXPORT_KEY; delete process.env.EXPERT_EXPORT_KINDS; });

describe('expert export', () => {
  it('503 when the key is not set', async () => {
    delete process.env.EXPERT_EXPORT_KEY;
    expect((await get('/api/expert/export?kind=learned', ok)).status).toBe(503);
  });
  it('401 for a wrong or missing key', async () => {
    process.env.EXPERT_EXPORT_KEY = KEY;
    expect((await get('/api/expert/export?kind=learned')).status).toBe(401);
    expect((await get('/api/expert/export?kind=learned', { authorization: 'Bearer wrong' })).status).toBe(401);
  });
  it('200 with masked, paged items for learned', async () => {
    const r = await get('/api/expert/export?kind=learned&limit=1', ok);
    expect(r.status).toBe(200);
    expect(r.body.total).toBe(2); expect(r.body.items.length).toBe(1);
    const t = JSON.stringify(r.body);
    expect(t).not.toMatch(/jo@x\.com|555 123|hunter2/);
  });
  it('notes and calls stay off unless enabled; unknown kind is 400', async () => {
    expect((await get('/api/expert/export?kind=notes', ok)).status).toBe(403);
    expect((await get('/api/expert/export?kind=nope', ok)).status).toBe(400);
    process.env.EXPERT_EXPORT_KINDS = 'learned,notes';
    expect((await get('/api/expert/export?kind=notes', ok)).status).toBe(200);
  });
  it('mask removes emails, long digit strings and password patterns', () => {
    expect(X.mask('a@b.co call +1 (555) 123-4567 password: x api key=abc')).toBe('[email] call [number] password: [removed] api key: [removed]');
  });
});
