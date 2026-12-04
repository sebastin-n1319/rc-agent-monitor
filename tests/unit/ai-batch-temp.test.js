import { describe, it, expect } from 'vitest';
const AB = require('../../lib/ai-batch.js');

describe('Batch 460: batch requests leave out temperature for models that refuse it', () => {
  it('a Sonnet 5.5 batch request is sent without temperature and its answer is used', async () => {
    process.env.ANTHROPIC_API_KEY = 'test'; process.env.AI_BATCH_POLL_MS = '1'; AB._reset();
    const ai = require('../../lib/ai.js');
    let sent = null;
    AB._setFetch(async (url, o) => {
      if (/batches$/.test(url)) { sent = JSON.parse(o.body).requests; return { ok: true, status: 200, json: async () => ({ id: 'b9' }) }; }
      if (/batches\/b9$/.test(url)) return { ok: true, json: async () => ({ processing_status: 'ended', results_url: 'https://x/r' }) };
      return { ok: true, text: async () => sent.map((r) => JSON.stringify({ custom_id: r.custom_id, result: { type: 'succeeded', message: { content: [{ type: 'text', text: '{"ok":true}' }], usage: { input_tokens: 1, output_tokens: 1 } } } })).join('\n') };
    });
    const p = ai.bestJSON({ system: 's', user: 'u', temperature: 0, batch: true, feature: 'call-qa', maxTokens: 50 });
    await new Promise((r) => setTimeout(r, 20)); await AB.flush();
    const r = await p;
    expect(r.batch).toBe(true);
    expect(r.json.ok).toBe(true);
    expect(sent[0].params.temperature).toBeUndefined();
    AB._reset(); delete process.env.ANTHROPIC_API_KEY;
  });
});
