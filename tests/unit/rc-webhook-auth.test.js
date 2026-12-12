import { describe, it, expect, beforeEach } from 'vitest';
const A = require('../../lib/rc-webhook-auth');
const req = (t) => ({ get: (h) => (h.toLowerCase() === 'verification-token' ? t : undefined) });
const TOKEN = 'a'.repeat(32);

describe('rc webhook verification (audit fix)', () => {
  beforeEach(() => { delete process.env.RC_WEBHOOK_TOKEN; delete process.env.RC_WEBHOOK_ENFORCE; A._stats.ok = 0; A._stats.bad = 0; A._stats.last = 0; });

  it('lets everything through when no token is configured (old behaviour)', () => {
    expect(A.check(req(undefined))).toBe('allow');
    expect(A.status().configured).toBe(false);
    expect(A.deliveryExtra()).toEqual({});
  });
  it('ignores a token shorter than 24 characters', () => {
    process.env.RC_WEBHOOK_TOKEN = 'short';
    expect(A.status().configured).toBe(false);
  });
  it('counts mismatches but still allows them until enforcing is on', () => {
    process.env.RC_WEBHOOK_TOKEN = TOKEN;
    expect(A.check(req(TOKEN))).toBe('allow');
    expect(A.check(req('wrong'))).toBe('allow');
    expect(A.status()).toMatchObject({ configured: true, enforcing: false, accepted: 1, mismatched: 1 });
    expect(A.deliveryExtra()).toEqual({ verificationToken: TOKEN });
  });
  it('rejects a wrong or missing token when RC_WEBHOOK_ENFORCE=1, accepts the right one', () => {
    process.env.RC_WEBHOOK_TOKEN = TOKEN; process.env.RC_WEBHOOK_ENFORCE = '1';
    expect(A.check(req(undefined))).toBe('reject');
    expect(A.check(req('b'.repeat(32)))).toBe('reject');
    expect(A.check(req(TOKEN))).toBe('allow');
  });
  it('never puts the token in its status', () => {
    process.env.RC_WEBHOOK_TOKEN = TOKEN;
    expect(JSON.stringify(A.status())).not.toContain(TOKEN);
  });
});
