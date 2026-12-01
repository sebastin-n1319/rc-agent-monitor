'use strict';
/**
 * Batch 442: account manager requests (Sebastin's rule, after #434783). When a client on a T1 ticket asks for a call,
 * meeting, checkpoint, review or QBR, or to speak with their account manager (also a reply that only sends times on a
 * thread where a call was already discussed), the account manager (AM) is tagged inside the case note Expert already
 * writes, and alerted in the escalation Google Chat space, so T1 does not hold a request that belongs to the AM.
 *
 *  - Checked once per client message, on T1 team tickets only, when the case note is written (ticket-doc-note.touch,
 *    which runs on the Desk webhook and the T1 sweep). A cheap word check runs first; only a possible match is read by AI.
 *  - Not a match: asking T1 to call back about a support issue, a new prospect's sales or demo request, a cancellation
 *    (the escalation flow handles those), or the AM already writing on the ticket.
 *  - The AM is the CRM deal's Account Manager (the same source as the "CSM" in the case note): the deal linked on the
 *    ticket; when no linked deal names one and the account's deals have different AMs, all of them.
 *  - Names become real Desk mentions through desk-mention.js. No AM, or an AM who is not a Desk agent: the plain name
 *    stays and the fallback lead (Ronnie G) is tagged instead. Nobody is guessed.
 *  - Private notes and Chat only: never reassigns, never replies to the client.
 *  - Modes: dry (log what it would do, write nothing), on, off. Starts in dry. Chat posts only Mon to Fri 7 AM to 7 PM CT;
 *    outside those hours the post waits for 7 AM CT on the next working day.
 * Tables: am_req_state, am_req_log (one row per client message).
 */
let _db = null, D = {};
function setDB(db) { _db = db; }
function setDeps(d) { D = Object.assign({}, D, d || {}); if (d && d.deskRead) require('./desk-mention').setDeps({ deskRead: d.deskRead }); }
const run = (sql, p = []) => new Promise((res, rej) => _db.run(sql, p, function (e) { e ? rej(e) : res(this); }));
const get = (sql, p = []) => new Promise((res, rej) => _db.get(sql, p, (e, r) => e ? rej(e) : res(r)));
const all = (sql, p = []) => new Promise((res, rej) => _db.all(sql, p, (e, r) => e ? rej(e) : res(r || [])));
const M = require('./desk-mention');
const cut = (s, n) => String(s == null ? '' : s).slice(0, n);
const esc = M.esc;
const read = (p) => (D.deskRead || require('./desk-service').fetchRaw)(p);
const MODES = ['dry', 'on', 'off'];
const DEFAULT_FALLBACK = 'Ronnie G';
const strip = (h) => String(h || '').replace(/<blockquote[\s\S]*$/i, ' ').replace(/<br\s*\/?>|<\/(p|div|li)>/gi, '\n').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
// The client's own words: quoted earlier emails are cut off.
const ownPart = (t) => String(t || '').split(/\n?(?:-{3,}\s*original message|-{4} ?on .{5,80} wrote -{4}|\bOn (?:mon|tue|wed|thu|fri|sat|sun|\d).{0,120}wrote:|\nFrom: .{0,200}\n?Sent:|\nSent from my )/i)[0].replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

async function initSchema() {
  await run(`CREATE TABLE IF NOT EXISTS am_req_state (k TEXT PRIMARY KEY, v TEXT)`);
  await run(`CREATE TABLE IF NOT EXISTS am_req_log (id INTEGER PRIMARY KEY AUTOINCREMENT, ticket_id TEXT, number TEXT, thread_id TEXT,
    asked_at TEXT, account TEXT, ams TEXT, tagged TEXT, ask TEXT, times TEXT, why TEXT, confidence REAL, action TEXT, mode TEXT,
    owner TEXT, chat_state TEXT, chat_due TEXT, chat_error TEXT, at TEXT DEFAULT (datetime('now')), UNIQUE(ticket_id, thread_id))`);
  await run(`CREATE INDEX IF NOT EXISTS idx_am_req_log_at ON am_req_log(at)`);
}
async function getS(k) { if (!_db) return null; const r = await get(`SELECT v FROM am_req_state WHERE k = ?`, [k]).catch(() => null); return r ? r.v : null; }
async function setS(k, v) { await run(`INSERT INTO am_req_state (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`, [k, String(v)]); }
async function mode() { if (!_db) return 'off'; const v = await getS('mode'); return MODES.includes(v) ? v : 'dry'; }
async function setMode(m) { if (!MODES.includes(m)) throw Object.assign(new Error('Mode must be dry, on or off'), { status: 400 }); await setS('mode', m); return m; }
async function fallbackName() { return (await getS('fallback')) || DEFAULT_FALLBACK; }

// ── 1. is the client asking for the AM? ────────────────────────────────────
// A cheap word check first, so AI only reads messages that could be a request (and replies that only send times).
const ASK_RE = /\b(account manager|acct manager|my (rep|csm|representative)|our (rep|csm|representative)|checkpoint|check[- ]?in (call|meeting)|qbr|quarterly (business )?review|business review|(schedule|set up|setup|book|arrange|have|hop on|jump on|get on|find a time for|set a time for) (a |an )?(quick |short |brief |\d+[- ]?min(ute)?s? )?(call|meeting|zoom|teams|google meet|sync|checkpoint|review)|(call|meeting|talk|speak|connect) with (my|our|the) (account|csm|rep)|speak (with|to) (my|our|the|a) (account|csm|rep|manager)|find a time to (connect|meet|talk)|when are you available|are you available (for|on|at))\b/i;
const TIME_RE = /\b(\d{1,2}(:\d{2})?\s*(am|pm|a\.m\.|p\.m\.)|\d{1,2}\s*(-|to)\s*\d{1,2}\s*(am|pm)|(mst|cst|est|pst|mdt|cdt|edt|pdt|central|eastern|pacific|mountain)( time)?|(monday|tuesday|wednesday|thursday|friday)|tomorrow (morning|afternoon)|any ?time (after|before|between))\b/i;
const CALL_TALK_RE = /\b(call|meeting|checkpoint|zoom|teams|meet|connect|available|availability)\b/i;
function maybe(own, earlier) {
  if (ASK_RE.test(own)) return true;
  return TIME_RE.test(own) && CALL_TALK_RE.test(String(earlier || ''));
}
const SYS = `You read one message a client (a dental, orthodontic, optometry or chiropractic practice using Adit's software) sent to Adit's T1 support team, with a few earlier messages on the ticket for context. Decide one thing: is the client asking for time with their ACCOUNT MANAGER, so the request belongs to the account manager and not to support?

YES when the client asks to schedule or have a call, meeting, checkpoint, check-in, review, business review or QBR about their account or how things are going; or asks to speak with, hear from or be contacted by their account manager, CSM, "my rep" or a named account manager; or, on a thread where a call or meeting with the account manager was already being arranged, replies only with their availability (days, times, time zone).
NO when the client asks support to call them back about a support problem (texts, phones, forms, payments, a setting not working, "can we hop on a call to fix this"), a new prospect asks for sales or a demo, the client asks to cancel or end their contract or port out (that follows the escalation process), the message only mentions a meeting they have elsewhere, it is an email signature or a newsletter or marketing text, or the account manager is already the one writing on the thread.
If it is unclear, answer NO.

Also copy the times the client gave, exactly as written with their time zone ("" when none), and say in a few words what they asked for ("30 minute checkpoint", "call with their account manager").
Return JSON {"match": true|false, "ask": "", "times": "", "why": "", "confidence": 0.0}. confidence is how sure you are of your answer (0 to 1). No em or en dashes.`;
async function classify(own, earlier) {
  const ai = D.ai || require('./ai');
  if (!ai || !ai.bestJSON) return null;
  const user = `Earlier on the ticket (oldest first):\n${cut(earlier || '(nothing earlier)', 3000)}\n\nThe client's new message:\n${cut(own, 3000)}`;
  const r = await ai.bestJSON({ system: SYS, user, maxTokens: 300, feature: 'am-request', timeoutMs: 45000, temperature: 0 });
  const j = (r && r.json) || {};
  const clean = (s, n) => cut(String(s || '').replace(/\s*[—–]\s*/g, ', ').replace(/\s+/g, ' ').trim(), n);
  return { match: j.match === true, ask: clean(j.ask, 120), times: clean(j.times, 200), why: clean(j.why, 240), confidence: Math.max(0, Math.min(1, Number(j.confidence) || 0)) };
}
const MIN_CONF = 0.75;

// The client's newest message on the ticket, and the few before it (summaries) for context.
const NOTICE = /^(mailer-daemon|postmaster)|no-?reply|notification/i;
async function latestClient(ticketId) {
  const r = await read(`/tickets/${ticketId}/threads?limit=50`).catch(() => null);
  const list = ((r && r.data) || []).filter((x) => !/draft/i.test(String(x.status || ''))).sort((a, b) => (Date.parse(a.createdTime) || 0) - (Date.parse(b.createdTime) || 0));
  const ins = list.filter((x) => x.direction === 'in' && !NOTICE.test(String((x.author && (x.author.email || x.author.name)) || x.fromEmailAddress || '')));
  const last = ins[ins.length - 1];
  if (!last) return null;
  const full = await read(`/tickets/${ticketId}/threads/${last.id}`).catch(() => null);
  const own = ownPart(strip((full && full.content) || last.summary || ''));
  const before = list.filter((x) => (Date.parse(x.createdTime) || 0) < (Date.parse(last.createdTime) || 0)).slice(-6)
    .map((x) => `${x.direction === 'in' ? 'Client' : 'Adit (' + ((x.author && x.author.name) || 'agent') + ')'}: ${cut(String(x.summary || '').replace(/\s+/g, ' '), 400)}`).join('\n');
  return { id: String(last.id), at: last.createdTime || '', own: cut(own, 4000), earlier: before, threads: list };
}

// ── 2. who is the AM? ─────────────────────────────────────────────────────
function amNames(crm) {
  const P_ = require('./manager-guard').person;
  const F = (crm && crm.facts) || {}, H = (crm && crm.header) || {};
  const linked = P_(F.csm) || P_(H.csm);
  if (linked) return { names: [linked], how: 'the deal linked on the ticket' };
  const many = Array.from(new Set((F.managers || []).map((x) => P_(x)).filter(Boolean)));
  if (many.length) return { names: many, how: many.length > 1 ? 'every deal on the account (no deal is linked on the ticket and they have different account managers)' : 'the account\'s deal' };
  return { names: [], how: '' };
}
const first = (n) => M.key(n).split(' ')[0];
// "Mike Norris - Escalation Manager" in CRM may be "Mike Norris" in Desk: the full name first, then the part before " - "
async function agentOf(name) {
  const a = await M.agentFor(name).catch(() => null);
  if (a) return a;
  const short = String(name || '').split(/\s+[-–|]\s+/)[0].trim();
  return short && short !== String(name).trim() ? M.agentFor(short).catch(() => null) : null;
}
const asPerson = async (n, role) => { const a = await agentOf(n); return a ? { name: a.name, zuid: a.zuid, id: a.id, email: a.email, role } : { name: n, zuid: '', role, why: await M.whyNot(n).catch(() => 'not a Desk agent') }; };
/**
 * Batch 443 (Sebastin): who gets the request.
 *  1. An escalated client (an open escalation in CRM, or the ticket's escalation alert or tier tag): the escalation manager
 *     (the open escalation's owner in CRM).
 *  2. Otherwise the CSM: the account's CSM POD ("Molly's POD") checked against the deal's Account Manager. They agree:
 *     that person. The pod names a person the deal does not: the pod's owner (the one Desk agent with that first name)
 *     and the deal's account manager are both tagged, and the note says so. A pod that names nobody ("Pod B", a Tech OB
 *     pod number) leaves the deal's account manager.
 * Returns { people: [{ name, zuid, id, email, role, why }], how, note }.
 */
async function whoToTag(crm) {
  if (!crm || crm.blank) return { people: [], how: 'no confirmed account', note: 'The practice is not identified yet, so nobody on the account can be tagged.' };
  if (crm.ambiguous || crm.sharedEmail || (crm.practiceCheck && !crm.confirmed)) return { people: [], how: 'practice not confirmed', note: 'The practice is not confirmed yet, so nobody on the account is tagged until it is.' };
  const F = (crm && crm.facts) || {}, H = (crm && crm.header) || {}, A0 = (crm && crm.account) || {};
  const eo = F.escOwner || (H.escalationOwner && !H.escalationOwner.past && H.escalationOwner.owner) || '';
  const escalated = !!(eo || (crm && crm.escAlert) || /^\s*escalated\b|^\s*tier \d/i.test(String(F.escalation || H.escalation || '')));
  if (escalated) {
    if (eo) return { people: [await asPerson(eo, 'escalation manager')], how: 'the open escalation\'s owner in CRM', note: 'This client is escalated, so the escalation manager is tagged.' };
    return { people: [], how: 'escalated, no owner found in CRM', note: 'This client is escalated but CRM shows no escalation owner.' };
  }
  const w = amNames(crm);
  const pod = String(F.pod || A0.pod || '').trim();
  const pm = pod.match(/^([A-Za-z]+)['’]s\s+pod$/i);
  const people = [];
  for (const n of w.names) people.push(await asPerson(n, 'account manager'));
  if (!pm) return { people, how: w.how + (pod ? ' (CSM POD ' + pod + ')' : ''), note: '' };
  const podFirst = M.key(pm[1]);
  const agree = w.names.filter((n) => first(n) === podFirst);
  if (agree.length) return { people: people.filter((p) => first(p.name) === podFirst || agree.includes(p.name)), how: 'CSM POD ' + pod + ' and the deal\'s account manager', note: '' };
  const owner = await M.agentByFirst(podFirst).catch(() => null);
  if (!owner) return { people, how: w.how, note: people.length ? `CRM shows ${pod}, but no single Desk agent is named ${pm[1]}, so the deal's account manager is tagged.` : `CRM shows ${pod}, but no single Desk agent is named ${pm[1]}.` };
  const podP = { name: owner.name, zuid: owner.zuid, id: owner.id, email: owner.email, role: 'CSM POD' };
  if (!people.length) return { people: [podP], how: 'CSM POD ' + pod + ' (no account manager on the deal)', note: '' };
  return { people: [podP].concat(people), how: 'CSM POD ' + pod + ' and the deal\'s account manager differ', note: `CRM shows ${pod}, but the deal's account manager is ${w.names.join(', ')}, so both are tagged.` };
}
// Has the AM already written on the ticket (a reply or a note)? Then the AM is on it and nothing is needed.
async function amOnTicket(ticketId, threads, ams) {
  const ids = new Set(ams.map((a) => a.id).filter(Boolean)), keys = new Set(ams.map((a) => M.key(a.name)));
  const byAm = (n, id) => (id && ids.has(String(id))) || keys.has(M.key(n));
  if ((threads || []).some((x) => x.direction === 'out' && x.author && byAm(x.author.name, x.author.id))) return true;
  const cm = await read(`/tickets/${ticketId}/comments?limit=100`).catch(() => null);
  return ((cm && cm.data) || []).some((c) => byAm((c.commenter && c.commenter.name) || '', c.commenterId));
}

/**
 * What to do for this ticket's newest client message. null when the rule does not apply (off, not a match, already
 * handled); else { action: 'tag'|'skip', ams:[{name, zuid, why}], fallback, ask, times, ... }.
 */
async function decide(t, crm, { closed = false } = {}) {
  if (!_db || !t || closed) return null;
  const m = await mode();
  if (m === 'off') return null;
  const msg = await latestClient(t.id);
  if (!msg || !msg.own) return null;
  if (await get(`SELECT id FROM am_req_log WHERE ticket_id = ? AND thread_id = ?`, [String(t.id), msg.id]).catch(() => null)) return null; // once per client message
  if (!maybe(msg.own, msg.earlier)) return null;
  const c = await classify(msg.own, msg.earlier).catch(() => null);
  if (!c) return null; // AI did not answer: the next note write tries again
  if (!c.match || c.confidence < MIN_CONF) { // logged, so the same message is never read twice
    await record(t, msg, { action: c.match ? 'skip: not sure enough (' + c.confidence + ')' : 'not a request', mode: m, ask: c.ask, why: c.why, confidence: c.confidence });
    return null;
  }
  const who = await whoToTag(crm);
  const ams = who.people;
  const base = { ask: c.ask, times: c.times, why: c.why, confidence: c.confidence, how: who.how, note: who.note, mode: m, msg };
  if (ams.length && await amOnTicket(t.id, msg.threads, ams).catch(() => false)) return Object.assign(base, { action: 'skip', ams, skip: (ams[0] && ams[0].role === 'escalation manager' ? 'the escalation manager' : 'the account manager') + ' is already on the ticket' });
  let fallback = null;
  if (!ams.length || ams.some((a) => !a.zuid)) {
    const fn = await fallbackName();
    const f = await M.agentFor(fn).catch(() => null);
    fallback = f ? { name: f.name, zuid: f.zuid, id: f.id, email: f.email } : { name: fn, zuid: '' };
  }
  return Object.assign(base, { action: 'tag', ams, fallback, account: (crm && crm.account && crm.account.name) || (crm && crm.header && crm.header.account) || '' });
}

// ── 3. the note line ──────────────────────────────────────────────────────
function line(d) {
  if (!d || d.action !== 'tag') return '';
  const live = d.mode === 'on';
  const tag = (p) => live && p.zuid ? M.mention(p) : esc(p.name);
  const known = d.ams.filter((a) => a.zuid), unknown = d.ams.filter((a) => !a.zuid);
  let who = known.map(tag).join(', ');
  if (unknown.length) who = (who ? who + ', ' : '') + unknown.map((a) => esc(a.name)).join(', ') + ' (not a Desk agent, so ' + (d.fallback ? tag(d.fallback) : 'the team lead') + ' is tagged instead)';
  if (!d.ams.length) who = (/escalated/.test(d.how || '') ? 'no escalation owner is in CRM' : /confirm|identified/.test(d.how || '') ? 'nobody can be tagged yet' : 'no account manager is on the deal in CRM') + ', so ' + (d.fallback ? tag(d.fallback) : 'the team lead') + ' is tagged to find the right person';
  const many = d.note ? ' ' + esc(d.note) : known.length > 1 ? ' This account has more than one account manager, so all of them are tagged.' : '';
  const ask = d.ask ? (/^(a|an|the)\b/i.test(d.ask) ? d.ask : 'a ' + d.ask) : 'a call';
  return `<div><br>Account manager request: ${who}, the client is asking for ${esc(ask)}. Their availability: ${esc(d.times || 'not given')}.${many}<br>Please confirm with the client that the AM will reach out, and do not book the call yourself.</div>`;
}

// ── log ───────────────────────────────────────────────────────────────────
async function record(t, msg, o) {
  await run(`INSERT INTO am_req_log (ticket_id, number, thread_id, asked_at, account, ams, tagged, ask, times, why, confidence, action, mode, owner, chat_state, chat_due)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(ticket_id, thread_id) DO UPDATE SET action = excluded.action, tagged = excluded.tagged, chat_state = excluded.chat_state, chat_due = excluded.chat_due`,
  [String(t.id), String(t.ticketNumber || ''), (msg && msg.id) || '', (msg && msg.at) || '', cut(o.account || '', 120), JSON.stringify(o.ams || []), JSON.stringify(o.tagged || []),
    o.ask || '', o.times || '', o.why || '', o.confidence || null, o.action, o.mode || '', JSON.stringify(o.owner || null), o.chatState || null, o.chatDue || null]).catch(() => {});
}
/** After the note is saved: log it, and queue the Chat alert (live mode only). */
async function done(t, d, written) {
  const tagged = d.action !== 'tag' ? [] : [].concat(d.ams.filter((a) => a.zuid).map((a) => a.name), d.fallback && d.fallback.zuid ? [d.fallback.name + ' (fallback)'] : []);
  const owner = t.assignee ? { name: [t.assignee.firstName, t.assignee.lastName].filter(Boolean).join(' ') || t.assignee.name || '', email: String(t.assignee.emailId || t.assignee.email || '').toLowerCase() } : null;
  const live = d.mode === 'on' && d.action === 'tag' && written;
  const action = d.action === 'skip' ? 'skip: ' + d.skip : d.mode === 'dry' ? 'would tag' : written ? 'tagged' : 'note not saved';
  await record(t, d.msg, { action, mode: d.mode, ams: d.ams, tagged, ask: d.ask, times: d.times, why: d.why, confidence: d.confidence, account: d.account, owner,
    chatState: live ? 'pending' : null, chatDue: live ? new Date(nextOpen(Date.now())).toISOString() : null });
  if (live) await chatTick().catch(() => {});
}

// ── 4. Google Chat (the escalation space), working hours only ────────────────
const ctParts = (ms) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short', hour: 'numeric', hour12: false, minute: 'numeric' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value])); return { wd: p.weekday, h: Number(p.hour) % 24, m: Number(p.minute) }; };
function isOpen(ms) { const p = ctParts(ms); return !/Sat|Sun/.test(p.wd) && p.h >= 7 && p.h < 19; }
/** Now when Chat is open (Mon to Fri 7 AM to 7 PM CT), else 7 AM CT on the next working day. */
function nextOpen(ms) {
  if (isOpen(ms)) return ms;
  let t = ms - (ms % 60000);
  for (let i = 0; i < 60 * 24 * 4; i += 15) { t += 15 * 60000; if (isOpen(t)) return t - ctParts(t).m * 60000; }
  return ms;
}
async function chatTag(p) {
  if (!p) return '';
  let id = null;
  if (p.email && D.resolveChatId) { try { id = await D.resolveChatId(p.email); } catch (e) { id = null; } }
  return id ? `<users/${String(id).replace(/^users\//, '')}>` : '@' + String(p.name || 'someone').replace(/[<>*_~`]/g, '');
}
const chatSafe = (s, n) => cut(String(s || '').replace(/[<>*_~`]/g, '').replace(/\s+/g, ' ').trim(), n);
async function chatText(r) {
  const ams = JSON.parse(r.ams || '[]'), owner = JSON.parse(r.owner || 'null');
  const people = ams.filter((a) => a.zuid || a.email);
  if (!people.length || ams.some((a) => !a.zuid)) { const fn = await fallbackName(); const f = await M.agentFor(fn).catch(() => null); if (f) people.push(f); }
  const tags = [];
  for (const p of people) tags.push(await chatTag(p));
  if (owner && owner.email) tags.push(await chatTag(owner));
  const link = 'https://desk.zoho.com/agent/aditadvertising/support/tickets/details/' + r.ticket_id;
  return [tags.filter(Boolean).join(' '),
    `📅 *Account manager request on <${link}|#${chatSafe(r.number, 12)}>*${r.account ? ' (' + chatSafe(r.account, 80) + ')' : ''}`,
    `The client is asking for ${chatSafe(r.ask || 'a call', 120)}. Their availability: ${chatSafe(r.times || 'not given', 200)}.`,
    `${ams.some((a) => a.role === 'escalation manager') ? 'Escalation manager (escalated client)' : 'Account manager'}: ${ams.length ? ams.map((a) => chatSafe(a.name, 40) + (a.role === 'CSM POD' ? ' (CSM POD)' : '')).join(', ') : 'none found in CRM'}${owner && owner.name ? ' | T1 owner: ' + chatSafe(owner.name, 40) : ''}`,
    'Please reach out to the client. T1 will let them know you will be in touch.'].join('\n');
}
let _ticking = false;
async function chatTick() {
  if (!_db || _ticking) return { sent: 0 };
  if (!isOpen(Date.now())) return { sent: 0, closed: true };
  _ticking = true;
  try {
    const due = await all(`SELECT * FROM am_req_log WHERE chat_state = 'pending' AND (chat_due IS NULL OR chat_due <= ?) ORDER BY id LIMIT 10`, [new Date().toISOString()]);
    let sent = 0;
    for (const r of due) {
      const post = D.postChat || require('./escalation-watch').postToChat;
      const res = await post(await chatText(r)).catch((e) => ({ ok: false, error: e.message }));
      await run(`UPDATE am_req_log SET chat_state = ?, chat_error = ? WHERE id = ?`, [res && res.ok ? 'sent' : 'failed', res && res.ok ? null : cut((res && res.error) || 'failed', 200), r.id]);
      if (res && res.ok) sent++;
    }
    return { sent };
  } finally { _ticking = false; }
}

// ── 5. the Expert draft for the T1 agent ───────────────────────────────────
/** A line for Expert's draft prompt when the client's newest message was tagged to the AM (live mode only). */
async function draftHint(ticketId) {
  if (!_db || (await mode()) !== 'on') return '';
  const r = await get(`SELECT times, ask, ams FROM am_req_log WHERE ticket_id = ? AND action = 'tagged' AND at > datetime('now', '-12 hours') ORDER BY id DESC LIMIT 1`, [String(ticketId)]).catch(() => null);
  if (!r) return '';
  const escd = /"role":"escalation manager"/.test(String(r.ams || ''));
  const who = escd ? 'the person managing their account' : 'their account manager';
  return ` The client asked for ${r.ask || 'a call or meeting'} with their account manager, and ${escd ? 'the escalation manager handling this account' : 'the account manager'} has been tagged on the ticket. In the reply: acknowledge the request, confirm ${who} has been looped in and will reach out to them, and${r.times ? ' repeat the times they gave (' + r.times + ') so they know we saw them' : ' ask for a few times that suit them'}. Do not promise a specific time, do not book the call and do not offer a support callback for it.`;
}

// ── monitor page ──────────────────────────────────────────────────────────
async function report({ limit = 60 } = {}) {
  const rows = await all(`SELECT id, number, ticket_id, asked_at, account, ams, tagged, ask, times, why, confidence, action, mode, chat_state, chat_due, chat_error, at FROM am_req_log WHERE action != 'not a request' ORDER BY id DESC LIMIT ?`, [Math.max(1, Math.min(300, Number(limit) || 60))]);
  const counts = {}; for (const r of await all(`SELECT action, COUNT(*) AS n FROM am_req_log GROUP BY action`)) counts[r.action] = r.n;
  const dry = await get(`SELECT COUNT(*) AS n FROM am_req_log WHERE action = 'would tag'`).catch(() => ({ n: 0 }));
  return { mode: await mode(), fallback: await fallbackName(), counts, dryFlagged: (dry && dry.n) || 0, dryTarget: 20,
    rows: rows.map((r) => Object.assign(r, { ams: JSON.parse(r.ams || '[]').map((a) => ({ name: a.name, role: a.role || '', matched: !!a.zuid, why: a.why || '' })), tagged: JSON.parse(r.tagged || '[]') })) };
}
/** How many account managers (CRM deal Account Manager names) are Desk agents, and how many can be tagged in Chat. */
async function mapping(names) {
  const m = await M.mapping(names);
  const A = await M.agents();
  let chat = 0; const noChat = [];
  for (const n of m.mapped) {
    const a = A.byName.get(M.key(n));
    let id = null; if (a && a.email && D.resolveChatId) { try { id = await D.resolveChatId(a.email); } catch (e) { id = null; } }
    if (id) chat++; else noChat.push(n);
  }
  return Object.assign(m, { chat, noChat });
}

module.exports = { setDB, setDeps, initSchema, mode, setMode, fallbackName, setFallback: (n) => setS('fallback', cut(String(n || '').trim(), 80) || DEFAULT_FALLBACK),
  maybe, classify, latestClient, amNames, whoToTag, decide, line, done, record, chatTick, chatText, draftHint, report, mapping, isOpen, nextOpen, ownPart, _ASK_RE: ASK_RE };
