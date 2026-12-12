// Audit fix: the RingCentral webhook (POST /api/rc-webhook) accepted any caller, and its body changes live agent status.
// RingCentral can send a fixed secret back on every notification (the subscription's verificationToken, header
// Verification-Token). This checks it. It is OFF until RC_WEBHOOK_TOKEN is set, and it only blocks when
// RC_WEBHOOK_ENFORCE=1, so turning it on cannot cut off live updates by surprise: first watch the mismatch count, then enforce.
const crypto = require('crypto');

function token() { const t = String(process.env.RC_WEBHOOK_TOKEN || '').trim(); return t.length >= 24 ? t : ''; }
function enforcing() { return process.env.RC_WEBHOOK_ENFORCE === '1'; }
function same(a, b) {
  const x = crypto.createHash('sha256').update(String(a || '')).digest(), y = crypto.createHash('sha256').update(String(b || '')).digest();
  return crypto.timingSafeEqual(x, y);
}
const stats = { ok: 0, bad: 0, last: 0 };

// 'allow' (let the notification through) or 'reject' (answer 401). The token itself is never logged.
function check(req) {
  const want = token();
  if (!want) return 'allow';
  if (same(req.get('Verification-Token'), want)) { stats.ok++; return 'allow'; }
  stats.bad++; stats.last = Date.now();
  return enforcing() ? 'reject' : 'allow';
}
function status() { return { configured: !!token(), enforcing: !!token() && enforcing(), accepted: stats.ok, mismatched: stats.bad, lastMismatchAt: stats.last ? new Date(stats.last).toISOString() : null }; }
// What to add to the subscription so RingCentral sends the token back.
function deliveryExtra() { const t = token(); return t ? { verificationToken: t } : {}; }

module.exports = { check, status, deliveryExtra, _stats: stats };
