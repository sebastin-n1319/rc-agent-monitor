import { describe, it, expect, beforeEach, afterEach } from 'vitest';
const ex = require('../../lib/expert.js');
const usage = require('../../lib/ai-usage.js');

describe('Batch 481: the second checker runs on the smaller model while it keeps agreeing', () => {
  const keep = { ...process.env };
  beforeEach(() => { delete process.env.EXPERT_CHECK_MODEL; delete process.env.EXPERT_CHECK_MINI; delete process.env.OPENAI_MODEL_VERIFY; usage._reset(); });
  afterEach(() => { process.env = { ...keep }; });
  it('is on by default with gpt-4.1-mini', () => { expect(ex._checkMini()).toBe('gpt-4.1-mini'); expect(ex._checkMiniOn()).toBe(true); });
  it('can be switched off, or pointed at the main model', () => {
    process.env.EXPERT_CHECK_MINI = 'off'; expect(ex._checkMini()).toBe(null);
    delete process.env.EXPERT_CHECK_MINI; process.env.EXPERT_CHECK_MODEL = 'gpt-4.1'; expect(ex._checkMini()).toBe(null);
  });
  it('goes back to the main model when sampled checks disagree', async () => {
    for (let i = 0; i < 10; i++) await usage.addShadow('expert-check-mini', 0.5);
    expect(ex._checkMiniOn()).toBe(false);
  });
  it('stays on while sampled checks agree', async () => {
    for (let i = 0; i < 10; i++) await usage.addShadow('expert-check-mini', 1);
    expect(ex._checkMiniOn()).toBe(true);
  });
});
