import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
const ai = require('../../lib/ai');
const usage = require('../../lib/ai-usage');

let calls = 0, realFetch;
const reply = (txt) => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: txt } }], usage: { prompt_tokens: 10, completion_tokens: 5 } }) });
const msgs = (u) => [{ role: 'system', content: 'sys' }, { role: 'user', content: u }];

describe('identical AI call sharing (cost cut)', () => {
  beforeEach(() => {
    process.env.OPENAI_API_KEY = 'test'; delete process.env.AI_DEDUPE_MIN; ai._dedupeReset(); calls = 0; realFetch = global.fetch;
    global.fetch = vi.fn(async () => { calls++; await new Promise((r) => setTimeout(r, 5)); return reply('{"n":' + calls + '}'); });
  });
  afterEach(() => { global.fetch = realFetch; delete process.env.AI_DEDUPE_MIN; });

  it('pays once for the same temperature-0 question asked twice', async () => {
    const a = await ai.chatJSON({ feature: 'analyze', messages: msgs('q1'), temperature: 0 });
    const b = await ai.chatJSON({ feature: 'analyze', messages: msgs('q1'), temperature: 0 });
    expect(calls).toBe(1); expect(b.json).toEqual(a.json);
    expect(ai.dedupeStats()).toMatchObject({ hits: 1, calls: 1 });
  });
  it('shares a request that is still running', async () => {
    const [a, b] = await Promise.all([ai.chatJSON({ feature: 'analyze', messages: msgs('q2'), temperature: 0 }), ai.chatJSON({ feature: 'analyze', messages: msgs('q2'), temperature: 0 })]);
    expect(calls).toBe(1); expect(a.json).toEqual(b.json); expect(ai.dedupeStats().shared).toBe(1);
  });
  it('does not share different questions, or calls that ask for variety', async () => {
    await ai.chatJSON({ feature: 'analyze', messages: msgs('q3'), temperature: 0 });
    await ai.chatJSON({ feature: 'analyze', messages: msgs('q4'), temperature: 0 });
    await ai.chatJSON({ feature: 'analyze', messages: msgs('q5') });
    await ai.chatJSON({ feature: 'analyze', messages: msgs('q5') });
    await ai.chatJSON({ feature: 'analyze', messages: msgs('q6'), temperature: 0.4 });
    await ai.chatJSON({ feature: 'analyze', messages: msgs('q6'), temperature: 0.4 });
    expect(calls).toBe(6);
  });
  it('hands each caller its own copy', async () => {
    const a = await ai.chatJSON({ feature: 'analyze', messages: msgs('q7'), temperature: 0 }); a.json.n = 999;
    const b = await ai.chatJSON({ feature: 'analyze', messages: msgs('q7'), temperature: 0 });
    expect(b.json.n).not.toBe(999);
  });
  it('is off when AI_DEDUPE_MIN is 0', async () => {
    process.env.AI_DEDUPE_MIN = '0';
    await ai.chatJSON({ feature: 'analyze', messages: msgs('q8'), temperature: 0 });
    await ai.chatJSON({ feature: 'analyze', messages: msgs('q8'), temperature: 0 });
    expect(calls).toBe(2); expect(ai.dedupeStats().enabled).toBe(false);
  });
  it('never serves a before-and-after meter test from the cache', async () => {
    await ai.chatJSON({ feature: 'analyze', messages: msgs('q9'), temperature: 0 });
    await usage.meter(async () => { await ai.chatJSON({ feature: 'analyze', messages: msgs('q9'), temperature: 0 }); });
    expect(calls).toBe(2);
  });
  it('does not keep a failed answer', async () => {
    global.fetch = vi.fn(async () => { calls++; return { ok: false, status: 400, json: async () => ({ error: { code: 'bad' } }) }; });
    await expect(ai.chatJSON({ feature: 'analyze', messages: msgs('q10'), temperature: 0 })).rejects.toThrow();
    const before = calls;
    await expect(ai.chatJSON({ feature: 'analyze', messages: msgs('q10'), temperature: 0 })).rejects.toThrow();
    expect(calls).toBeGreaterThan(before);
  });
});
