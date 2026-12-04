import { describe, it, expect } from 'vitest';
const AB = require('../../lib/ai-batch.js');
const ew = require('../../lib/escalation-watch.js');

describe('Batch 458: AI cost', () => {
  it('batch failures are counted per feature with the reason, so a feature that never batches shows up', async () => {
    process.env.ANTHROPIC_API_KEY = 'test'; AB._reset();
    AB._setFetch(async () => ({ ok: false, status: 400, json: async () => ({ error: { message: 'bad cache_control' } }) }));
    const p = AB.submit({ model: 'm', max_tokens: 1, messages: [] }, { feature: 'call-qa' });
    await AB.flush();
    await expect(p).rejects.toThrow('bad cache_control');
    const s = AB.status();
    expect(s.byFeature['call-qa']).toMatchObject({ submitted: 1, done: 0, failed: 1 });
    expect(s.byFeature['call-qa'].lastError).toMatch(/HTTP 400 bad cache_control/);
    AB._reset(); delete process.env.ANTHROPIC_API_KEY;
  });
  it('escalation watch puts the team rules in the cached system prompt, not in every message', async () => {
    let seen = null, asked = null;
    ew.setDeps({
      ai: { anyConfigured: () => true, bestJSON: async (o) => { seen = o; return { json: { escalate: false, confidence: 0.2 } }; } },
      expert: { knowledgeFor: async (t, o) => { asked = o; return '[EXPERT KNOWLEDGE]\nMatching Adit knowledge: x'; }, rulesText: async () => 'Team rules (follow these):\n- Port out: goes to the CSM' },
    });
    const r = await ew._aiRead('TICKET #1 client says the texts are late');
    expect(r.escalate).toBe(false);
    expect(asked.withRules).toBe(false);
    expect(seen.system).toMatch(/Team rules \(follow these\)/);
    expect(seen.user).not.toMatch(/Team rules/);
    expect(seen.cacheTtl).toBe('1h');
  });
  it('without rulesText (older wiring) the rules stay with the knowledge, as before', async () => {
    let asked = null;
    ew.setDeps({ ai: { anyConfigured: () => true, bestJSON: async () => ({ json: { escalate: false, confidence: 0 } }) }, expert: { knowledgeFor: async (t, o) => { asked = o; return ''; } } });
    await ew._aiRead('hello');
    expect(asked.withRules).toBe(true);
  });
});
