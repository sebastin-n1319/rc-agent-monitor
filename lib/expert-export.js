// Read-only knowledge export for Ask Adit 2.0. Off unless EXPERT_EXPORT_KEY is set.
// GET /api/expert/export?kind=learned|reviews|notes|calls&offset=0&limit=200  with  Authorization: Bearer <EXPERT_EXPORT_KEY>
// Which kinds may leave the app is set by EXPERT_EXPORT_KINDS (default "learned,reviews"). Team rules ("notes") and call
// transcripts ("calls") are off unless someone adds them on purpose. Every text is masked before it is sent.
const crypto = require('crypto');
const expert = require('./expert');

const MAX_LIMIT = 500;
function mask(s) {
  return String(s == null ? '' : s)
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
    .replace(/\+?\d[\d\s().-]{8,}\d/g, '[number]')
    .replace(/\b(password|passcode|passwd|pwd|api[_ -]?key|token|secret)\b\s*[:=]\s*\S+/gi, '$1: [removed]');
}
function enabled() { return !!process.env.EXPERT_EXPORT_KEY; }
function keyOk(header) {
  const got = String(header || '').replace(/^Bearer\s+/i, '');
  const want = String(process.env.EXPERT_EXPORT_KEY || '');
  if (!want || got.length !== want.length) return false;
  return crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want));
}
function allowedKinds() { return String(process.env.EXPERT_EXPORT_KINDS || 'learned,reviews').split(',').map((s) => s.trim()).filter(Boolean); }
const SOURCES = {
  learned: () => expert._learnedChunks(),
  reviews: () => expert._reviewChunks(),
  notes: () => expert._noteChunks(),
  calls: () => expert._callChunks(),
};

async function page(kind, offset, limit) {
  if (!SOURCES[kind]) { const e = new Error('Unknown kind'); e.status = 400; throw e; }
  if (!allowedKinds().includes(kind)) { const e = new Error('This kind is not enabled for export'); e.status = 403; throw e; }
  const all = await SOURCES[kind]();
  const items = all.slice(offset, offset + limit).map((c) => ({ id: String(c.id), kind, title: mask(c.title), module: c.module || '', at: c.at || null, text: mask(c.text) }));
  return { kind, total: all.length, offset, limit, items };
}
module.exports = { enabled, keyOk, page, mask, MAX_LIMIT, allowedKinds };
