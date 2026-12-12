'use strict';
// Batch 411: notes written by Adit's own automations (not by the client or an agent)
const AUTO_RE = /^\s*(Escalation alert|Shared email check|Practice check|Internal forward|RingCentral automation|T1 auto-?assign|Auto-?assigned|Case update,|Adit Expert is writing|Expert draft ready|Adit Expert (did not|could not|stopped)|Taken over by|Same caller as)\b/i;
const AUTO_NOTE = (c) => AUTO_RE.test(String((c && c.content) || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ')) || /support ops/i.test(String((c && c.commenter && c.commenter.name) || ''));
// Batch 388 (#430014): RingCentral call, voicemail and fax notification tickets, and the caller's number on them.
const RC_SUBJECT = /^(new (call|voice ?mail|voice message|fax)|missed call|voice ?mail|new message) from\b/i;
function rcCallerOf(subject, notes) {
  const pick = (s) => { const m = String(s || '').match(/\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})\b(?![\s\S]*\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b)/); return m ? m[1] + m[2] + m[3] : ''; };
  const fromNote = (String(notes || '').match(/(?:from|Number)\s+\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})\b/) || []);
  return pick(subject) || (fromNote[1] ? fromNote[1] + fromNote[2] + fromNote[3] : '');
}
/**
 * Batch 189: Adit Expert reads a ticket. Give a ticket number and it pulls the ticket from Zoho Desk: the details,
 * every email, chat and call note on it in order (with internal comments), the history (status, owner and team
 * changes, transfers), and the client's earlier tickets. Expert then reviews how it has gone and how to handle or
 * answer it better. Phone numbers and email addresses are removed before anything reaches the AI.
 */
let desk = null, ai = null;
function setDesk(d) { desk = d; }
function setAI(a) { ai = a; }
// Batch 200: a lasting cache (SQLite in the app) so a ticket read again only fetches what is new: messages, notes,
// files and screenshots never change once written, so each is fetched and read by the AI once.
let cache = null;
function setCache(c) { cache = c; }
async function cached(key, ttlMs, fn) {
  if (cache) { try { const hit = await cache.get(key, ttlMs); if (hit != null) return hit; } catch (e) { /* fetch fresh */ } }
  const v = await fn();
  if (cache && v != null) cache.set(key, v).catch(() => {});
  return v;
}
// Batch 190: screenshots in the latest messages (pasted in the email or attached) are read by the AI.
const IMG_EXT = /\.(png|jpe?g|gif|webp)$/i;
function sniff(buf) {
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf[0] === 0x47 && buf[1] === 0x49) return 'image/gif';
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  return '';
}
function imagesIn(f) {
  const out = [];
  const html = String((f && f.content) || '');
  const re = /<img\b[^>]*>/gi; let m;
  while ((m = re.exec(html))) {
    const tag = m[0], src = (tag.match(/src="([^"]+)"/i) || [])[1] || '';
    const w = Number((tag.match(/width="(\d+)"/i) || [])[1] || 0), h = Number((tag.match(/height="(\d+)"/i) || [])[1] || 0);
    if (!/inlineImages|\/attachments\//.test(src)) continue; // skip outside links (logos, trackers)
    if ((w && w < 40) || (h && h < 20)) continue;          // icons
    out.push(src);
  }
  for (const a of (f && f.attachments) || []) if (IMG_EXT.test(a.name || '') && Number(a.size || 0) < 4 * 1024 * 1024 && a.href) out.push(a.href);
  return out;
}
async function readImages(threadsFull, context, info, max = 4) {
  if (!ai || !ai.describeImages || !desk || !desk.fetchBinary) { info.err = 'not wired'; return {}; }
  // newest messages first, client messages before agent ones and notes, up to max images
  const order = threadsFull.filter(Boolean).sort((a, b) => (a.direction === 'in' ? 0 : 1) - (b.direction === 'in' ? 0 : 1) || Date.parse(b.createdTime) - Date.parse(a.createdTime));
  const want = [];
  for (const f of order) for (const src of imagesIn(f)) if (want.length < max) want.push({ tid: f.id, src });
  info.found = want.length;
  if (!want.length) return {};
  const errs = [], known = [];
  if (cache) for (const w of want.slice()) { const d = await cache.get('img:' + w.src, 0).catch(() => null); if (d) { known.push({ tid: w.tid, d }); want.splice(want.indexOf(w), 1); } }
  const got = await pool(want, 2, async (w) => {
    try { const r = await desk.fetchBinary(w.src); const mime = sniff(r.buf) || r.mime;
      if (!/^image\/(png|jpeg|gif|webp)$/.test(mime)) { errs.push('type ' + (r.mime || '?') + ' ' + r.buf.length + 'b'); return null; }
      if (r.buf.length < 400) { errs.push('tiny ' + r.buf.length + 'b'); return null; }
      return { tid: w.tid, src: w.src, mime, b64: r.buf.toString('base64') };
    } catch (e) { errs.push(String(e.message || e).slice(0, 80)); return null; } });
  const imgs = got.filter(Boolean);
  info.fetched = imgs.length; info.cached = known.length; if (errs.length) info.err = errs.slice(0, 3).join('; ');
  const byThread = {};
  known.forEach((k) => { (byThread[k.tid] = byThread[k.tid] || []).push(k.d); });
  if (!imgs.length) return byThread;
  // read 4 at a time so each image gets a full description
  const groups = []; for (let i = 0; i < imgs.length; i += 4) groups.push(imgs.slice(i, i + 4));
  const said = [].concat(...(await pool(groups, 2, (g) => ai.describeImages({ images: g, context }).then(r => g.map((_, i) => r[i] || ''), (e) => { info.err = 'read: ' + e.message; return g.map(() => ''); }))));
  info.read = said.filter(Boolean).length; if (!info.read && !info.err) info.err = 'AI returned nothing';
  imgs.forEach((im, i) => { if (said[i]) { const d = scrub(cut(said[i], 600)); (byThread[im.tid] = byThread[im.tid] || []).push(d); if (cache) cache.set('img:' + im.src, d).catch(() => {}); } });
  return byThread;
}
// Batch 198: attached files are opened and read, not just named: PDFs (text, or read by the AI when scanned), Word,
// Excel, CSV and text files. Recordings and videos are only named.
const DOC_EXT = /\.(pdf|docx|xlsx|csv|txt|log|json|xml|html?|eml|md|rtf)$/i;
function docsIn(f) { return ((f && f.attachments) || []).filter(a => DOC_EXT.test(a.name || '') && a.href && Number(a.size || 0) < 12 * 1024 * 1024).map(a => ({ name: a.name, href: a.href, size: Number(a.size || 0) })); }
async function docText(buf, name, context) {
  const ext = String(name || '').toLowerCase().split('.').pop();
  if (ext === 'pdf') {
    let t = '';
    try { t = (await require('pdf-parse/lib/pdf-parse.js')(buf)).text || ''; } catch (e) { t = ''; }
    // a scanned PDF or a form has little text: the AI reads the pages
    if (t.replace(/\s+/g, '').length < 150 && ai && ai.readDocument && buf.length < 8 * 1024 * 1024) {
      const r = await ai.readDocument({ b64: buf.toString('base64'), name, context }).catch(() => '');
      if (r) return '(read by the AI) ' + r;
    }
    return t;
  }
  if (ext === 'docx') return (await require('mammoth').extractRawText({ buffer: buf })).value || '';
  if (ext === 'xlsx') {
    const sheets = await require('./xlsx-lite').readSheets(buf);
    return Object.keys(sheets).map(n => `Sheet ${n}:\n` + sheets[n].filter(r => r.some(Boolean)).slice(0, 80).map(r => r.join(' | ')).join('\n')).join('\n\n');
  }
  const t = buf.toString('utf8');
  return /^(html?|xml|eml|rtf)$/.test(ext) ? strip(t.replace(/\{\\[^{}]*\}|\\[a-z]+\d* ?/g, ' ')) : t;
}
async function readDocs(want, context, info, per) {
  info.docsFound = want.length;
  if (!want.length || !desk || !desk.fetchBinary) return [];
  const errs = [];
  const got = await pool(want, 2, async (w) => {
    try {
      const text = String(await cached('doc:' + w.href + ':' + w.size, 0, async () => { const r = await desk.fetchBinary(w.href, 12 * 1024 * 1024); return cut(String(await docText(r.buf, w.name, context) || ''), 12000); }) || '').replace(/[\u2014\u2013]/g, '-').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
      if (!text) { errs.push(w.name + ': empty'); return null; }
      return { tid: w.tid, name: w.name, text: scrub(cut(text, per)) };
    } catch (e) { errs.push(cut(w.name, 40) + ': ' + String(e.message || e).slice(0, 60)); return null; }
  });
  const docs = got.filter(Boolean); info.docsRead = docs.length; if (errs.length) info.docErr = errs.slice(0, 3).join('; ');
  return docs;
}
const strip = (h) => String(h || '').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>/gi, '\n').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/[\u2014\u2013]/g, '-').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
const scrub = (s) => String(s || '').replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]').replace(/\+?1?[\s.-]?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g, '[phone]');
// Batch 309 (#428880): an email signature is not the client's question. Yahoo, Gmail and Outlook mark the signature
// block; everything from it on (signature, then quoted history) is dropped, and a message that was only a signature
// says so, so the subject and attachments are read as the request. Plain-text signatures after "-- " go too.
const SIG_RE = /<(div|table|p|span)\b[^>]*(class|id)="[^"]*(signature|gmail_signature|Signature|x_[\w-]*signature)[^"]*"/i;
// Where the element that starts at `at` (an opening <tag ...>) closes; -1 when it never does.
function closeOf(html, at, tag) {
  const re = new RegExp('<(/?)' + tag + '\\b[^>]*>', 'gi'); re.lastIndex = at; let depth = 0, m;
  while ((m = re.exec(html))) { if (/\/>$/.test(m[0])) continue; depth += m[1] ? -1 : 1; if (depth === 0) return re.lastIndex; }
  return -1;
}
const GREETING = /^\s*(hi|hello|hey|dear|good (morning|afternoon|evening)|greetings|to whom it may concern)\b/i;
function bodyOf(f) {
  const html = String((f && f.content) || '');
  const m = SIG_RE.exec(html);
  let text = m ? strip(html.slice(0, m.index)) : (f.plainText || strip(html));
  text = text.split(/\n-- ?\n/)[0].trim();
  if (m && !text.replace(/\s+/g, '')) {
    // Batch 361 (#430002): some mail apps put the whole new message inside the signature block (the writer typed into
    // it), or put an empty signature block above the message. The text after the block, or a block that opens with a
    // greeting or asks for something, is the client's message, not a signature.
    const end = closeOf(html, m.index, m[1]);
    const after = end > 0 ? unquote('\n' + strip(html.slice(end))).trim() : '';
    if (after.replace(/\s+/g, '').length > 15) return { text: after, sigOnly: false };
    const inside = unquote('\n' + strip(html.slice(m.index, end > 0 ? end : html.length))).trim();
    const first = inside.split('\n')[0] || '';
    if (GREETING.test(inside) || (/\b(please|could you|can you|i need|we need)\b|\?/i.test(first) && !/\b(review|feedback|rate us|follow us|like us)\b/i.test(first))) return { text: inside, sigOnly: false };
    return { text: '[This message has no text of its own, only the sender\'s email signature (taglines in a signature, like review requests, are not the question). The request is in the subject and the attachments.]', sigOnly: true };
  }
  return { text, sigOnly: false };
}
// Quoted earlier emails repeat the whole thread: keep only the new part of each message.
const unquote = (t) => String(t).split(/\n(?:On .{5,80} wrote:|-{2,} ?Original Message|From: .+\nSent: |_{5,})/)[0];
const cut = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n) + '...' : s; };
const when = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' CT'; };

/** A ticket number in the question: "#416875", "ticket 416875", "ticket no 416875" or the number on its own. */
// Batch 357 (share r-sYlUfRlsvk): "our accnt # 20378" is an Adit account number, never a ticket number.
const ACCT_MENTION = /\b(?:acc(?:ou)?n?t|acc|a\/c)\.?\s*(?:no\.?|number|num|#)?\s*(?:is\s+)?[:#-]?\s*#?\s*(\d{5})(?!\d)/gi;
const noAcct = (q) => String(q || '').replace(ACCT_MENTION, ' ');
function acctNums(q) { return Array.from(new Set(Array.from(String(q || '').matchAll(ACCT_MENTION), (m) => m[1]))).slice(0, 3); }
function detect(q) {
  const s = noAcct(q);
  // "#498391", "ticket no 498391", "tkt 498391"
  let m = s.match(/(?:#\s?|(?:ticket|tkt|tk)\s*(?:no\.?|number|id|#)?\s*:?\s*#?)(\d{5,7})(?!\d)/i);
  // "498391 - how to handle this", "498391: client says..." (number leads the question)
  if (!m) m = s.trim().match(/^#?(\d{5,7})(?![\d\/.,])/);
  // "how to handle 498391" when the question talks about a ticket
  if (!m && /\b(ticket|tkt|handle|respond|reply)\b/i.test(s)) m = s.match(/(?<![\d\-\/.(+])\b(\d{6})\b(?![\d\-\/.)])/);
  return m ? m[1] : null;
}
/** Every ticket number in a text, in order (same patterns as detect). */
function detectAll(q) {
  const s = noAcct(q), out = [];
  const add = (n) => { if (n && !out.includes(n)) out.push(n); };
  const first = detect(s); if (first) add(first);
  const re = /(?:#\s?|(?:ticket|tkt|tk)s?\s*(?:no\.?|number|id|#)?\s*:?\s*#?)(\d{5,7})(?!\d)/gi; let m;
  while ((m = re.exec(s))) add(m[1]);
  if (out.length && /\b(ticket|tkt|tickets)\b/i.test(s)) { const re2 = /(?<![\d\-\/.(+])\b(\d{6})\b(?![\d\-\/.)])/g; while ((m = re2.exec(s))) add(m[1]); }
  return out;
}
async function pool(items, n, fn) { const out = []; let i = 0; await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k]); } catch (e) { out[k] = null; } } })); return out; }

const _memo = new Map();
async function load(number, opts = {}) {
  const mk = number + (opts.light ? ':l' : '') + (opts.deep ? ':d' : '');
  const hitm = _memo.get(mk); if (hitm && Date.now() - hitm.at < 3 * 60000) return hitm.v;
  const v = await loadFresh(number, opts);
  _memo.set(mk, { at: Date.now(), v }); if (_memo.size > 60) _memo.delete(_memo.keys().next().value);
  return v;
}
// Batch 455: the ticket's ID comes from Aria (no Desk search), and a ticket read again within 30 minutes is rebuilt only
// when Desk shows it changed (its modified time), so an unchanged ticket costs one Desk call instead of six or more.
const _gate = new Map();
async function loadFresh(number, opts) {
  if (!desk || !desk.isConfigured()) throw new Error('Zoho Desk is not set up');
  let hit = null;
  const ar = await require('./aria-data').ticketIdByNumber(number).catch(() => null);
  if (ar && ar.id) hit = { id: ar.id, ticketNumber: String(number), subject: ar.subject };
  else { const s = await desk.fetchRaw(`/tickets/search?ticketNumber=${encodeURIComponent(number)}&limit=1`); hit = (s && s.data && s.data[0]) || null; }
  if (!hit) { const e = new Error(`Ticket #${number} was not found in Zoho Desk`); e.status = 404; throw e; }
  const id = hit.id;
  const t = await desk.fetchRaw(`/tickets/${id}?include=contacts,assignee,team`).catch(() => hit);
  if (ar && (!t || String(t.ticketNumber || '') !== String(number).replace(/\D/g, ''))) {
    // Aria's ID did not lead to this ticket number: search Desk as before
    const s = await desk.fetchRaw(`/tickets/search?ticketNumber=${encodeURIComponent(number)}&limit=1`).catch(() => null);
    const h2 = (s && s.data && s.data[0]) || null;
    if (!h2) { const e = new Error(`Ticket #${number} was not found in Zoho Desk`); e.status = 404; throw e; }
    return build(number, opts, h2, await desk.fetchRaw(`/tickets/${h2.id}?include=contacts,assignee,team`).catch(() => h2));
  }
  const gk = id + (opts.light ? ':l' : '') + (opts.deep ? ':d' : ''), mod = t && t.modifiedTime ? [t.modifiedTime, t.threadCount, t.commentCount, t.attachmentCount, t.status, t.assigneeId].join('|') : '';
  const g = _gate.get(gk);
  if (g && mod && g.mod === mod && Date.now() - g.at < 30 * 60000) return g.v;
  const v = await build(number, opts, hit, t);
  if (mod) { _gate.set(gk, { mod, at: Date.now(), v }); if (_gate.size > 80) _gate.delete(_gate.keys().next().value); }
  return v;
}
// Audit fix: the Desk History call returns at most 99 events, so a long ticket was cut off. Read up to three pages (297 events).
async function historyAll(id) {
  const first = await desk.fetchRaw(`/tickets/${id}/History?limit=99`);
  const rows = (r) => (r && r.data && (r.data.data || r.data)) || [];
  let all = rows(first).slice();
  for (let from = 100; all.length >= from - 1 && from <= 200; from += 99) {
    const more = await desk.fetchRaw(`/tickets/${id}/History?limit=99&from=${from}`).catch(() => null);
    const m = rows(more);
    if (!m.length) break;
    all = all.concat(m);
  }
  return { data: { data: all } };
}
async function build(number, opts, hit, t) {
  const id = hit.id;
  const deep = !!opts.deep && !opts.light;
  // Audit fix: a failed Desk read used to look exactly like an empty ticket, so the Expert could answer as if the
  // ticket had no messages. A failure still falls back to an empty list, but is now logged and returned as readGaps.
  const readGaps = [];
  const gapped = (name, p) => p.catch((e) => { readGaps.push(name); console.warn(`Expert ticket #${number}: could not read ${name}: ${String((e && e.message) || e).slice(0, 120)}`); return { data: [] }; });
  const [threadsR, commentsR, hist, tAtt] = await Promise.all([
    gapped('messages', desk.fetchRaw(`/tickets/${id}/threads?limit=100`)),
    gapped('notes', desk.fetchRaw(`/tickets/${id}/comments?limit=100`)),
    gapped('history', historyAll(id)),
    opts.light ? null : desk.fetchRaw(`/tickets/${id}/attachments?limit=50`).catch(() => null),
  ]);
  const threads = (threadsR && threadsR.data) || [];
  // Full text of the latest messages (the list only has a short summary)
  // Batch 198: a deep read (the open ticket review) opens every message, a normal read the latest 8 and any with files
  const byNew = threads.slice().sort((a, b) => Date.parse(b.createdTime) - Date.parse(a.createdTime));
  const recent = deep ? byNew.slice(0, 40) : byNew.filter((th, i) => i < 8 || (i < 20 && Number(th.attachmentCount || 0) > 0)).slice(0, 12);
  const slim = (f) => f && f.id ? { id: f.id, createdTime: f.createdTime, direction: f.direction, plainText: f.plainText || '', content: cut(f.content || '', 80000), attachments: (f.attachments || []).map(a => ({ name: a.name, size: a.size, href: a.href })) } : null;
  const full = await pool(recent, 3, (th) => cached('th:' + th.id, 0, () => desk.fetchRaw(`/tickets/${id}/threads/${th.id}`).then(slim)));
  // Batch 198: private notes can carry screenshots and files too. Each note becomes a "source" read like a message.
  const rawNotes = ((commentsR && commentsR.data) || []).slice().sort((a, b) => Date.parse(b.commentedTime) - Date.parse(a.commentedTime));
  const noteSrc = opts.light ? [] : (await pool(rawNotes.slice(0, deep ? 30 : 12), 3, async (c) => {
    let atts = c.attachments;
    if (atts === undefined && deep) { atts = await cached('cm:' + c.id + ':' + (c.modifiedTime || ''), 0, () => desk.fetchRaw(`/tickets/${id}/comments/${c.id}`).then(d => ((d && d.attachments) || []).map(a => ({ name: a.name, size: a.size, href: a.href }))).catch(() => null)) || []; }
    return { id: 'c' + c.id, direction: 'note', createdTime: c.commentedTime, content: c.content || '', attachments: atts || [] };
  })).filter(Boolean);
  const fullById = {}; full.forEach(f => { if (f && f.id) fullById[f.id] = f; });
  const imageInfo = { found: 0, fetched: 0, read: 0 };
  // Files: those in the messages (newest first) and those added to the ticket itself, each read once
  const docWant = [], seenDoc = new Set();
  const addDoc = (d, tid) => { const k = (d.name || '') + ':' + (d.size || ''); if (seenDoc.has(k)) return; seenDoc.add(k); docWant.push(Object.assign({ tid }, d)); };
  if (!opts.light) {
    for (const f of full.filter(Boolean).concat(noteSrc).sort((a, b) => Date.parse(b.createdTime) - Date.parse(a.createdTime))) for (const d of docsIn(f)) addDoc(d, f.id);
    for (const a of ((tAtt && tAtt.data) || [])) if (DOC_EXT.test(a.name || '') && a.href && Number(a.size || 0) < 12 * 1024 * 1024) addDoc({ name: a.name, href: a.href, size: Number(a.size || 0) }, null);
  }
  const ctxLine = cut(hit.subject || '', 160);
  let shots = {}, docs = [];
  if (!opts.light) {
    const [s1, d1] = await Promise.all([
      readImages(full.filter(Boolean).concat(noteSrc), ctxLine, imageInfo, deep ? 12 : 6).catch((e) => { imageInfo.err = String(e.message || e).slice(0, 120); return {}; }),
      readDocs(docWant.slice(0, deep ? 8 : 3), ctxLine, imageInfo, deep ? 6000 : 2500).catch(() => []),
    ]);
    shots = s1; docs = d1;
  }
  const docsBy = {}; docs.forEach(d => { if (d.tid) (docsBy[d.tid] = docsBy[d.tid] || []).push(d); });
  const otherAtt = ((tAtt && tAtt.data) || []).filter(a => !seenDoc.has((a.name || '') + ':' + Number(a.size || 0)) && !IMG_EXT.test(a.name || '')).map(a => cut(a.name, 80)).slice(0, 10);
  if (imageInfo.found || imageInfo.docsFound) console.log(`Expert ticket #${number} screenshots: ${JSON.stringify(imageInfo)}`);
  let shotN = 0;
  const msgs = threads.map(th => { const f = fullById[th.id]; const text = f ? bodyOf(f).text : (th.summary || '');
    const pics = (shots[th.id] || []).map(d => `\n[Screenshot ${++shotN} in this message: ${d}]`).join('');
    // Batch 197: other attachments (PDFs, recordings, documents) are named so the AI knows they were sent.
    const files = f ? (f.attachments || []).filter(a => !IMG_EXT.test(a.name || '')).map(a => a.name).slice(0, 8) : [];
    const read = (docsBy[th.id] || []).map(d => `\n[Attached file "${d.name}", its content:\n${d.text}\n(end of file)]`).join('');
    const unread = files.filter(n => !(docsBy[th.id] || []).some(d => d.name === n));
    const att = read + (unread.length ? `\n[Also attached: ${unread.join(', ')}]` : '');
    return { at: th.createdTime, dir: th.direction === 'in' ? 'Client' : 'Agent', who: th.direction === 'in' ? 'Client' : ((th.author && th.author.name) || 'Agent'), channel: th.channel || '', text: cut(scrub(unquote(text)), f ? (deep ? 4000 : 1400) : 300) + pics + att, base: cut(scrub(unquote(text)), 280), pics }; })
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const noteAtt = {}; noteSrc.forEach(n => { noteAtt[n.id] = n.attachments || []; });
  const comments = ((commentsR && commentsR.data) || []).map(c => { const k = 'c' + c.id;
    const pics = (shots[k] || []).map(d => `\n[Screenshot ${++shotN} in this note: ${d}]`).join('');
    const read = (docsBy[k] || []).map(d => `\n[File "${d.name}" attached to the note, its content:\n${d.text}\n(end of file)]`).join('');
    const other = (noteAtt[k] || c.attachments || []).map(a => a.name).filter(n => !IMG_EXT.test(n || '') && !(docsBy[k] || []).some(d => d.name === n)).slice(0, 6);
    // Batch 411 (#432551): notes our automations write (escalation alert, practice and shared email checks, internal forward,
    // RingCentral and auto-assign notes, Expert's own case notes) are labelled, so they are never read as the client's words
    if (AUTO_NOTE(c)) return { at: c.commentedTime, who: 'Adit automation note (internal; not the client, not an agent)', text: cut(scrub(strip(c.content)), 600), short: cut(scrub(strip(c.content)), 200), auto: true };
    return { at: c.commentedTime, who: (c.commenter && c.commenter.name) || 'Agent', text: cut(scrub(strip(c.content)), deep ? 2500 : 900) + pics + read + (other.length ? `\n[Also attached to the note: ${other.join(', ')}]` : ''), short: cut(scrub(strip(c.content)), 280) + (pics ? ' [screenshot]' : '') }; }).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const hdata = (hist && hist.data && (hist.data.data || hist.data)) || [];
  const events = [];
  for (const ev of (Array.isArray(hdata) ? hdata : [])) {
    const who = (ev.actor && ev.actor.name) || '';
    if (ev.eventName === 'TicketCreated') events.push({ at: ev.eventTime, text: `Created${who ? ' by ' + who : ''}` });
    for (const p of ev.eventInfo || []) {
      const v = p.propertyValue;
      if (['Status', 'Case Owner', 'Team', 'Classification', 'Department', 'Priority'].includes(p.propertyName) && v && typeof v === 'object' && 'updatedValue' in v) {
        const nm = (x) => x && typeof x === 'object' ? (x.name || '') : (x == null ? 'none' : String(x));
        events.push({ at: ev.eventTime, text: `${p.propertyName}: ${nm(v.previousValue)} > ${nm(v.updatedValue)}${who ? ' (by ' + who + ')' : ''}` });
      }
    }
    if (/^Call/.test(ev.eventName || '')) { const sub = (ev.eventInfo || []).find(p => p.propertyName === 'Subject'); const st = (ev.eventInfo || []).find(p => p.propertyName === 'Status'); if (sub && st && st.propertyValue === 'Completed') events.push({ at: ev.eventTime, text: `${sub.propertyValue}${who ? ' (' + who + ')' : ''}` }); }
  }
  events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  // The client's other tickets: by contact, then by account
  // Batch 191: the contact's AND the account's tickets (other people at the same office raise tickets too)
  let prior = [], allPrior = [];
  const cid = t.contactId || (t.contact && t.contact.id), aid = t.accountId || (t.contact && t.contact.account && t.contact.account.id);
  if (!opts.light) {
    // Batch 276: the whole recent history (up to 100 each), so an earlier ticket on the same topic is found even when it is months old.
    const lists = await Promise.all([cid && `/contacts/${cid}/tickets?limit=50&sortBy=-createdTime`, aid && `/accounts/${aid}/tickets?limit=100&sortBy=-createdTime`].filter(Boolean)
      .map(pth => desk.fetchRaw(pth).then(r => (r && r.data) || []).catch(() => [])));
    const byNum = new Map();
    for (const x of [].concat(...lists)) if (String(x.ticketNumber) !== String(number) && !byNum.has(String(x.ticketNumber))) byNum.set(String(x.ticketNumber), x);
    allPrior = [...byNum.values()].sort((a, b) => Date.parse(b.createdTime) - Date.parse(a.createdTime))
      .map(x => ({ id: x.id, number: String(x.ticketNumber), subject: cut(x.subject, 140), status: x.status, statusType: x.statusType, owner: x.assignee ? [x.assignee.firstName, x.assignee.lastName].filter(Boolean).join(' ') : '', channel: x.channel, created: x.createdTime, closed: x.closedTime || null }));
    prior = allPrior.slice(0, 15);
  }
  // What was found on the most recent earlier tickets (last 120 days): internal notes and the last messages
  const since = Date.now() - 120 * 864e5;
  const recentPrior = prior.filter(x => Date.parse(x.created) >= since).slice(0, deep ? 6 : 4);
  // Batch 276 (#427211): earlier tickets on the same topic, any date, by the words they share with this ticket's subject and
  // description. They are read like the recent ones and listed, because the cause is often a change made months before.
  const TOPIC_STOP = /^(the|and|for|with|that|this|from|have|your|you|our|are|was|were|not|but|can|will|please|thank|thanks|hello|regards|team|adit|support|ticket|issue|help|need|want|also|just|they|them|their|there|what|when|which|would|could|should|about|into|been|being|patient|patients|office|client|dear|hi)$/;
  const topicWords = (txt) => new Set(String(txt || '').toLowerCase().replace(/<[^>]+>/g, ' ').split(/[^a-z]+/).filter(w => w.length >= 4 && !TOPIC_STOP.test(w)).map(w => w.replace(/(ies|es|s)$/, (m) => m === 'ies' ? 'y' : '')));
  const mine = topicWords((t.subject || '') + ' ' + String(t.description || '').slice(0, 1500));
  const recentIds = new Set(recentPrior.map(x => x.id));
  const topical = deep && mine.size ? allPrior.filter(x => !recentIds.has(x.id)).map(x => { const w = topicWords(x.subject); let n = 0; w.forEach(v => { if (mine.has(v)) n++; }); return { x, n }; })
    .filter(o => o.n >= 1).sort((a, b) => b.n - a.n || Date.parse(b.x.created) - Date.parse(a.x.created)).slice(0, 3).map(o => o.x) : [];
  topical.forEach(x => { if (!prior.some(p => p.id === x.id)) prior.push(x); });
  recentPrior.push(...topical);
  const priorNotes = (await pool(recentPrior, 2, (x) => cached('prior:' + x.id + ':' + (x.closed || x.status || ''), 12 * 3600e3, async () => {
    const [cm, th] = await Promise.all([desk.fetchRaw(`/tickets/${x.id}/comments?limit=10`).catch(() => ({ data: [] })), desk.fetchRaw(`/tickets/${x.id}/threads?limit=6`).catch(() => ({ data: [] }))]);
    const notes = ((cm && cm.data) || []).sort((a, b) => Date.parse(a.commentedTime) - Date.parse(b.commentedTime)).map(c => `${(c.commenter && c.commenter.name) || 'Agent'}: ${cut(scrub(strip(c.content)), 500)}`);
    const msgs = ((th && th.data) || []).sort((a, b) => Date.parse(a.createdTime) - Date.parse(b.createdTime)).slice(-3).map(m => `${m.direction === 'in' ? 'Client' : 'Agent'}: ${cut(scrub(m.summary || ''), 220)}`);
    return { number: x.number, text: `#${x.number} ${when(x.created)} "${x.subject}" (${x.status}${x.channel ? ', ' + x.channel : ''})${notes.length ? '\n  Internal notes:\n  - ' + notes.join('\n  - ') : ''}${msgs.length ? '\n  Last messages:\n  - ' + msgs.join('\n  - ') : ''}` };
  }))).filter(Boolean);
  prior = prior.map(({ id, ...rest }) => rest);
  const cf = t.cf || {}, custom = t.customFields || {};
  const meta = { id, number: String(t.ticketNumber || number), subject: t.subject || hit.subject, status: t.status, statusType: t.statusType, channel: t.channel, priority: t.priority, classification: t.classification,
    contactFirst: (t.contact && t.contact.firstName) || '',
    owner: t.assignee ? [t.assignee.firstName, t.assignee.lastName].filter(Boolean).join(' ') : '', team: (t.team && t.team.name) || '', account: (t.contact && t.contact.account && t.contact.account.accountName) || '',
    created: t.createdTime, closed: t.closedTime, dueDate: t.dueDate, reopened: custom['Reopen Count'] || null, module: custom['Adit App Module'] || cf.cf_adit_app_module || '', ehr: custom['EHR/PMS'] || '',
    csm: custom['CSM/Account Manager'] || '', dealStage: custom['Deal Stage'] || '', risk: custom['Risk Category - Account'] || '', webUrl: t.webUrl || hit.webUrl || '',
    // Batch 197: the Desk fields the open ticket review reads (Asana task, follow-ups, escalation, summaries)
    fields: { asana: custom['Asana Task Link'] || cf.cf_asana_task_link || '', asanaOwner: custom['Asana Task Owner'] || '', asanaDue: custom['Asana Task Due Date'] || '',
      pendingCustomer: custom['Pending Customer Field'] || '', followUp: custom['Follow-up Status'] || '', escalation: custom['Escalations Status'] || '',
      previousStatus: custom['Previous Status'] || '', lastReply: custom['Last Reply sent on'] || '', ticketType: custom['Ticket Type'] || '',
      category: [custom['CS Category'], custom['Sub Category']].filter(Boolean).join(' > '), issueSummary: cut(scrub(custom['Issue Summary'] || ''), 600), aiSummary: cut(scrub(custom['Brief AI Summary'] || ''), 600) } };
  // Batch 199: Asana links pasted anywhere (private notes, messages, description), not only in the Asana field.
  // Links sit in the HTML (href), which the plain text drops, so they are read from the raw content.
  const rawAll = [t.description || ''].concat(full.filter(Boolean).map(f => f.content || ''), ((commentsR && commentsR.data) || []).map(c => c.content || '')).join(' ');
  const asanaLinks = Array.from(new Set([meta.fields.asana].concat(rawAll.replace(/&amp;/g, '&').match(/https?:\/\/app\.asana\.com\/[^\s"'<>)\]]+/g) || []).filter(Boolean).map(u => u.replace(/[.,;]+$/, '')))).slice(0, 5);
  meta.asanaLinks = asanaLinks;
  // Batch 322: the ticket's contact is an Adit colleague who forwarded a client's email: say so, and who the client is.
  // Batch 323: the same caller's other open tickets (the missed call and its voicemail, or the same subject) are named
  // up front, so the answer suggests merging them and builds on what was already done there.
  const ph = (x) => { const m = String(x || '').match(/\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/); return m ? m[0].replace(/\D/g, '').slice(-10) : ''; };
  const ns = (x) => String(x || '').toLowerCase().replace(/^((re|fwd?|fw)\s*:\s*)+/, '').trim();
  const sibs = allPrior.filter(x => !/closed/i.test(String(x.statusType || x.status || '')) && Math.abs(Date.parse(x.created) - Date.parse(t.createdTime || '')) < 3 * 864e5 && ((ph(t.subject) && ph(x.subject) === ph(t.subject)) || ns(x.subject) === ns(t.subject)));
  const sibLine = sibs.length ? 'SAME CALLER, STILL OPEN: ' + sibs.map(x => `#${x.number} "${x.subject}" (${x.status}${x.owner ? ', owner ' + x.owner : ''}, opened ${when(x.created)})`).join('; ') + '. These look like the same request as this ticket: suggest merging them into the oldest one and replying once, and build on anything already done there (a callback attempt, a reply).' : '';
  let fwdLine = '';
  if (/@adit\.com/i.test(String(t.email || ''))) {
    try {
      const lastIn = full.filter(Boolean).filter(f => f.direction === 'in').sort((a, b) => Date.parse(b.createdTime) - Date.parse(a.createdTime))[0];
      const f = lastIn ? require('./expert-desk-draft').parseForward(lastIn.content || lastIn.plainText || '', t.subject) : null;
      if (f) fwdLine = `This ticket was forwarded internally by an Adit colleague (${(t.contact && (t.contact.lastName || t.contact.firstName)) || 'Adit staff'}) on behalf of the client ${f.name || 'in the forwarded email'}. The client wrote the forwarded message. Any reply goes to the client, not the colleague; keep the colleague posted internally.`;
    } catch (e) { /* not a forward */ }
  }
  // Batch 318: the clues that can tie a ticket to a CRM account when Desk has none linked (kept server side, never shown):
  // emails and phone numbers anywhere in the ticket, names in the subject, and Adit account numbers.
  {
    const own = /@adit\.com$|@(mail\.)?zohodesk\.com$|ringcentral\.com$|noreply|no-reply/i;
    const plainAll = [t.subject || '', rawAll.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#64;/g, (m) => m === '&#64;' ? '@' : ' ')].concat(threads.map(th => [th.fromEmailAddress, th.to, th.cc].join(' '))).join(' ');
    const emails = Array.from(new Set([t.email, t.contact && t.contact.email].concat(plainAll.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) || []).filter(Boolean).map(e => String(e).toLowerCase().replace(/[.,;]+$/, '')).filter(e => !own.test(e)))).slice(0, 8);
    const phones = Array.from(new Set([t.phone, t.contact && (t.contact.phone || t.contact.mobile)].concat(plainAll.match(/\+?1?[\s.-]?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g) || []).filter(Boolean).map(x => String(x).replace(/\D/g, '').slice(-10)).filter(x => x.length === 10))).slice(0, 5);
    const names = Array.from(new Set((String(t.subject || '').match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z'-]+){1,2}\b/g) || []).filter(n => !/^(New Call|Adit|Re|Fwd|Patient|Dear|Hello|Thank)/.test(n)))).slice(0, 3);
    // Batch 332: account numbers the client gave (subject, description, messages, chat transcript) are kept apart from the
    // ones in private notes, which carry who wrote them (an agent's documented account is a confirmation; the tool's own
    // notes are not evidence).
    // Batch 357 (#428747): voicemails say "my account number is 87700", so an optional "is" is allowed.
    const ACCT = /\b(?:acct|account)\s*(?:no\.?|number|#)?\s*(?:is\s+)?[:#-]?\s*(\d{5})\b/gi;
    const convPlain = [t.subject || '', [t.description || ''].concat(full.filter(Boolean).map(f => f.content || '')).join(' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ')].join(' ');
    const accts = Array.from(new Set((convPlain.match(ACCT) || []).map(x => x.replace(/\D/g, '').slice(-5)))).slice(0, 3);
    const noteAccts = [];
    for (const c of ((commentsR && commentsR.data) || [])) {
      const txt = String(c.content || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ');
      // Batch 357 (#429462): a number written in the note's "Account Number:" field is the agent's answer; one in the prose may be any account
      for (const m of txt.match(ACCT) || []) noteAccts.push({ n: m.replace(/\D/g, '').slice(-5), by: String(c.commenterId || ''), name: (c.commenter && c.commenter.name) || '', at: c.commentedTime || '', field: /^account\s*number\s*:/i.test(m) });
    }
    const escAlert = (((commentsR && commentsR.data) || []).map(c => String(c.content || '').replace(/<[^>]+>/g, ' ')).join(' ').match(/open Tier (\d) escalation(?: \((ESC-\d+)\))?/i) || []);
    // Batch 411 (#432551): the T1 helper's "Shared email check" or "Practice check" note means the sender's email is on more
    // than one practice (or the practice is unclear): the practice must be confirmed before any account's escalation counts
    const chkNote = ((commentsR && commentsR.data) || []).map(c => String(c.content || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ')).find(x => /^\s*(Shared email check|Practice check)\b/i.test(x));
    const practiceCheck = chkNote ? { shared: /^\s*Shared email check/i.test(chkNote) || /more than one practice/i.test(chkNote), practices: ((chkNote.match(/more than one practice[^(]*\(([^)]+)\)/i) || [])[1] || '').split(/\s*,\s*/).filter(Boolean).slice(0, 4) } : null;
    Object.defineProperty(meta, "idents", { value: { emails, phones, names, accts, noteAccts, escAlert: escAlert[1] ? { tier: escAlert[1], id: escAlert[2] || '' } : null, practiceCheck,
      // Batch 357 (#428732): a RingCentral notification's Desk contact is RingCentral itself, never the caller
      system: /@ringcentral\.com$/i.test(String(t.email || (t.contact && t.contact.email) || '')),
      // Batch 388 (#430014): a RingCentral call or voicemail ticket stays one even after an agent changes its contact; the
      // caller is known only by the number in the subject (or the RingCentral automation note), never by the Desk account.
      rc: RC_SUBJECT.test(String(t.subject || '')) || /@ringcentral\.com$/i.test(String(t.email || (t.contact && t.contact.email) || '')),
      rcCaller: rcCallerOf(t.subject, ((commentsR && commentsR.data) || []).map((c) => String(c.content || '').replace(/<[^>]+>/g, ' ')).join(' ')),
      linked: !!(t.accountId || (t.contact && t.contact.account && t.contact.account.id)) }, enumerable: false });
  }
  const F = meta.fields, fieldLine = [F.asana && 'Asana task ' + F.asana + (F.asanaOwner ? ' (owner ' + F.asanaOwner + ')' : '') + (F.asanaDue ? ' due ' + F.asanaDue : ''), F.pendingCustomer && 'Pending customer: ' + F.pendingCustomer,
    F.followUp && 'Follow-up status: ' + F.followUp, F.escalation && 'Escalation status: ' + F.escalation, F.previousStatus && 'Previous status: ' + F.previousStatus, F.lastReply && 'Last reply sent on ' + F.lastReply,
    F.ticketType && 'Ticket type: ' + F.ticketType, F.category && 'CS category: ' + F.category, F.issueSummary && 'Issue summary: ' + F.issueSummary, F.aiSummary && 'Brief AI summary: ' + F.aiSummary].filter(Boolean);
  const lastClient = msgs.filter(m => m.dir === 'Client').slice(-1)[0];
  const desc = cut(scrub(strip(t.description || '')), deep ? 5000 : 1500);
  const text = [
    `Ticket #${meta.number}: ${meta.subject}`,
    `Status ${meta.status}${meta.statusType ? ' (' + meta.statusType + ')' : ''}, channel ${meta.channel || '?'}, priority ${meta.priority || '?'}, classification ${meta.classification || '?'}, owner ${meta.owner || 'unassigned'}${meta.team ? ', team ' + meta.team : ''}.`,
    meta.contactFirst && !fwdLine ? `Client contact first name: ${meta.contactFirst}.` : '',
    fwdLine,
    sibLine,
    `Opened ${when(meta.created)}${meta.closed ? ', closed ' + when(meta.closed) : ''}${meta.reopened ? ', reopened ' + meta.reopened + ' time(s)' : ''}. Account: ${meta.account || '?'}${meta.module ? ', module ' + meta.module : ''}${meta.ehr ? ', EHR ' + meta.ehr : ''}${meta.dealStage ? ', deal stage (Desk copy) ' + meta.dealStage : ''}${meta.csm ? ', CSM (Desk copy) ' + meta.csm : ''}${meta.risk ? ', account risk ' + meta.risk : ''}.`,
    fieldLine.length ? 'Desk fields:\n- ' + fieldLine.join('\n- ') : '',
    asanaLinks.length ? 'Asana links on the ticket: ' + asanaLinks.join(' , ') : '',
    desc ? 'Description:\n' + desc : '',
    msgs.length ? 'Messages (oldest first):\n' + msgs.map(m => `- ${when(m.at)} ${m.who}${m.channel ? ' (' + m.channel + ')' : ''}: ${m.text}`).join('\n') : 'No messages on the ticket yet.',
    comments.length ? 'Internal comments:\n' + comments.map(c => `- ${when(c.at)} ${c.who}: ${c.text}`).join('\n') : '',
    docs.filter(d => !d.tid).length ? 'Files added to the ticket:\n' + docs.filter(d => !d.tid).map(d => `[File "${d.name}", its content:\n${d.text}\n(end of file)]`).join('\n') : '',
    otherAtt.length ? 'Other files on the ticket (not readable as text): ' + otherAtt.join(', ') : '',
    events.length ? 'History:\n' + events.slice(deep ? -80 : -40).map(e => `- ${when(e.at)} ${e.text}`).join('\n') : '',
    prior.length ? "The client's earlier tickets, from this contact and anyone else at the account (newest first):\n" + prior.map(p => `- #${p.number} ${when(p.created)} ${p.subject} (${p.status}${p.channel ? ', ' + p.channel : ''})`).join('\n') : (opts.light ? '' : 'No earlier tickets from this client.'),
    priorNotes.length ? 'What was found on the recent earlier tickets and on earlier tickets about the same topic, any date (read these: an earlier ticket may already explain the cause):\n' + priorNotes.map(n => n.text).join('\n') : '',
  ].filter(Boolean).join('\n\n');
  return { meta, prior, readGaps, msgCount: msgs.length, commentCount: comments.length, images: shotN, docs: docs.map(d => d.name), imageInfo, lastClient: lastClient ? lastClient.text : desc, text: cut(text, deep ? 70000 : 24000),
    timeline: msgs.map(m => ({ at: m.at, kind: m.dir === 'Client' ? 'client' : 'agent', who: m.who, channel: m.channel, text: m.base + m.pics }))
      .concat(comments.map(c => ({ at: c.at, kind: 'comment', who: c.who, text: c.short }))).concat(events.map(e => ({ at: e.at, kind: 'event', text: e.text })))
      .sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-60) };
}
// Batch 412: a Desk ticket link (help.adit.com/agent/.../tickets/details/<id>, or a desk.zoho.com #Cases/dv/<id> link) carries
// Desk's long internal id, not the ticket number, so Expert answered "not checked against a client". The link is read and
// written as "ticket #<number>" before anything else, so the ticket is loaded like a typed number.
const DESK_LINK = /https?:\/\/[^\s]*?(?:\/tickets\/details\/|#Cases\/dv\/|\/tickets\/)(\d{12,20})\b[^\s]*/gi;
async function linkTickets(text) {
  const s = String(text || ''); const ids = [...new Set([...s.matchAll(DESK_LINK)].map((m) => m[1]))].slice(0, 4);
  if (!ids.length || !desk || !desk.isConfigured()) return s;
  let out = s;
  for (const id of ids) {
    try {
      const t = await desk.fetchRaw(`/tickets/${id}`);
      if (t && t.ticketNumber) out = out.replace(new RegExp('https?:\\/\\/[^\\s]*?' + id + '[^\\s]*', 'g'), `ticket #${t.ticketNumber}`);
    } catch (e) { /* leave the link as it is */ }
  }
  return out;
}
module.exports = { _historyAll: historyAll, linkTickets, _rcCallerOf: rcCallerOf, RC_SUBJECT, acctNums, _bodyOf: bodyOf, setDesk, setAI, setCache, detect, detectAll, load, docText, _imagesIn: imagesIn, _strip: strip, _unquote: unquote };
