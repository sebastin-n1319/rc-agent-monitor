'use strict';
/**
 * Client lookup for agents on a live call.
 *  search(q)              ticket number, deal, account, phone or email -> matching accounts / deals
 *  profile(acc, deal)     the review-tile facts plus contacts, other deals, and the full deal history
 *  topic(acc, deal, text) what the client is calling about: matching earlier tickets, conversations, issues
 *  guide(acc, deal, text) what to check, what to say, what the agent can do, when to escalate (AI, with a rules fallback)
 * Source is AditKB through lib/deal-context.js, so every read is queued, cached and fails soft.
 */
const dealCtx = require('./deal-context');
const H = () => dealCtx._h;
let _deps = {};
function setDeps(d) { _deps = d || {}; }
const clean = (s, n = 300) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const esc = (s) => String(s).replace(/[%_\\:]/g, ' ').trim();
const safe = (p) => p.catch(() => []);

async function search(q) {
  q = clean(q, 80);
  if (q.length < 2) return { results: [] };
  const { kb } = H();
  const digits = q.replace(/\D/g, '');
  const phoneLike = /^[\d\s()+.\-]+$/.test(q) && digits.length >= 7;
  const out = new Map();
  const add = (r) => { const k = (r.ticketId || '') + '|' + (r.accountId || '') + '|' + (r.dealId || ''); if ((r.accountId || r.dealId || r.ticketId) && !out.has(k)) out.set(k, r); };

  // Batch 216: the Adit account number (CRM Acct Number, 5 digits, shown under the profile icon in Adit).
  const acct = /^acct:\s*(\d{3,7})$/i.exec(q);
  if (acct || /^\d{5}$/.test(q)) {
    const n = acct ? acct[1] : q;
    const rows = await safe(kb('crm_accounts', { select: 'id,account_name,billing_city,billing_state,j_acct_number', filters: [`j_acct_number:eq:${n}`, 'deleted:eq:false'], limit: 3 }));
    for (const a of rows) add({ accountId: a.id, account: clean(a.account_name, 120), matchedOn: 'Account #' + n + ([a.billing_city, a.billing_state].filter(Boolean).length ? ', ' + [a.billing_city, a.billing_state].filter(Boolean).join(', ') : '') });
    if (acct) return { results: [...out.values()] };
  }
  // Ticket number or ticket id.
  if (/^#?\d{4,20}$/.test(q)) {
    const n = q.replace('#', '');
    const rows = await safe(kb('desk_tickets', { select: 'id,ticket_number,subject,contact_account_name,aria_account_id,aria_deal_id,cf_deal_stage', filters: [`ticket_number:eq:${n}`], limit: 3 }));
    const rows2 = rows.length ? rows : await safe(kb('desk_tickets', { select: 'id,ticket_number,subject,contact_account_name,aria_account_id,aria_deal_id,cf_deal_stage', filters: [`id:eq:${n}`], limit: 1 }));
    for (const t of rows2) add({ ticketId: String(t.id), ticketNumber: String(t.ticket_number), accountId: t.aria_account_id, dealId: t.aria_deal_id, account: clean(t.contact_account_name, 120), deal: '', stage: clean(t.cf_deal_stage, 40), matchedOn: 'Ticket #' + t.ticket_number + ' (' + clean(t.subject, 70) + ')' });
  }
  if (q.includes('@')) {
    const e = esc(q.replace(/[%]/g, ''));
    const rows = await safe(kb('crm_contacts', { select: 'id,account_id,account_name,full_name,email,phone,mobile', filters: [`email:ilike:%${e}%`, 'deleted:eq:false'], limit: 8 }));
    for (const c of rows) add({ accountId: c.account_id, account: clean(c.account_name, 120), matchedOn: clean(c.full_name, 60) + ', ' + clean(c.email, 80) });
  } else if (phoneLike) {
    const d = digits.slice(-10);
    const pat = d.length >= 10 ? `%${d.slice(0, 3)}%${d.slice(3, 6)}%${d.slice(6)}%` : `%${d.split('').join('%')}%`;
    const [a, b, c] = await Promise.all([
      safe(kb('crm_contacts', { select: 'id,account_id,account_name,full_name,phone,mobile', filters: [`phone:ilike:${pat}`, 'deleted:eq:false'], limit: 6 })),
      safe(kb('crm_contacts', { select: 'id,account_id,account_name,full_name,phone,mobile', filters: [`mobile:ilike:${pat}`, 'deleted:eq:false'], limit: 6 })),
      safe(kb('crm_accounts', { select: 'id,account_name,phone', filters: [`phone:ilike:${pat}`, 'deleted:eq:false'], limit: 6 })),
    ]);
    for (const x of a.concat(b)) add({ accountId: x.account_id, account: clean(x.account_name, 120), matchedOn: clean(x.full_name, 60) + ', ' + clean(x.phone || x.mobile, 30) });
    for (const x of c) add({ accountId: x.id, account: clean(x.account_name, 120), matchedOn: 'Office line ' + clean(x.phone, 30) });
  } else {
    const t = esc(q);
    const [accs, deals] = await Promise.all([
      safe(kb('crm_accounts', { select: 'id,account_name,billing_city,billing_state', filters: [`account_name:ilike:%${t}%`, 'deleted:eq:false'], limit: 8 })),
      safe(kb('crm_deals', { select: 'id,deal_name,stage,account_id,account_name', filters: [`deal_name:ilike:%${t}%`], limit: 8 })),
    ]);
    for (const d of deals) add({ accountId: d.account_id, dealId: d.id, account: clean(d.account_name, 120), deal: clean(d.deal_name, 140), stage: clean(d.stage, 40), matchedOn: 'Deal' });
    for (const a of accs) add({ accountId: a.id, account: clean(a.account_name, 120), matchedOn: [a.billing_city, a.billing_state].filter(Boolean).join(', ') || 'Account' });
    if (!out.size) {
      const rows = await safe(kb('crm_contacts', { select: 'id,account_id,account_name,full_name,email', filters: [`full_name:ilike:%${t}%`, 'deleted:eq:false'], limit: 8 }));
      for (const c of rows) add({ accountId: c.account_id, account: clean(c.account_name, 120), matchedOn: clean(c.full_name, 60) + (c.email ? ', ' + clean(c.email, 60) : '') });
    }
  }
  return { results: [...out.values()].slice(0, 12) };
}

async function anchorTicket(accountId, dealId) {
  const { kb, ticketRow } = H();
  const f = dealId ? `aria_deal_id:eq:${dealId}` : `aria_account_id:eq:${accountId}`;
  const rows = await safe(kb('desk_tickets', { select: 'id', filters: [f], order_by: 'created_time', desc: true, limit: 1 }));
  return rows[0] ? ticketRow(rows[0].id) : null;
}

async function profile(accountId, dealId, localAll) {
  const H_ = H(); const { kb, clean: c } = H_;
  if (!accountId && !dealId) return { available: false, note: 'Nothing to look up.' };
  let deal = null;
  if (dealId) deal = await H_.dealName(dealId);
  if (!accountId && deal && deal.account_id) accountId = deal.account_id;
  const [accRows, contacts, deals] = await Promise.all([
    accountId ? safe(kb('crm_accounts', { select: 'id,account_name,phone,website,billing_city,billing_state,owner_name,j_account_manager,j_current_contract_expiry,j_number_of_locations,j_acct_number', filters: [`id:eq:${accountId}`], limit: 1 })) : [],
    accountId ? safe(kb('crm_contacts', { select: 'id,full_name,email,phone,mobile,title,j_role', filters: [`account_id:eq:${accountId}`, 'deleted:eq:false'], limit: 12 })) : [],
    accountId ? safe(kb('crm_deals', { select: 'id,deal_name,stage,j_account_manager_name', filters: [`account_id:eq:${accountId}`], limit: 12 })) : [],
  ]);
  // a key that cannot read the manager column still gets the deal list
  if (accountId && !deals.length) deals.push(...await safe(kb('crm_deals', { select: 'id,deal_name,stage', filters: [`account_id:eq:${accountId}`], limit: 12 })));
  const acc = accRows[0] || null;
  if (!acc && !deal) {
    // columns the key cannot read: retry with the narrow list
    const a2 = accountId ? await safe(kb('crm_accounts', { select: 'id,account_name,phone,j_acct_number', filters: [`id:eq:${accountId}`], limit: 1 })) : [];
    if (!a2[0]) return { available: false, note: 'This client is not in AditKB.' };
    accRows[0] = a2[0];
  }
  const a = accRows[0] || acc || {};
  // Batch 443: the account's CSM POD ("Molly's POD"), read on its own so a key without that column loses nothing else
  const podRow = accountId ? (await safe(kb('crm_accounts', { select: 'id,j_csm_pod1', filters: [`id:eq:${accountId}`], limit: 1 })))[0] : null;
  const anchor = await anchorTicket(accountId, dealId);
  let detail = null;
  if (anchor) detail = await dealCtx.detail(anchor.id, localAll);
  const esc = await H_.escalationStatus({ aria_deal_id: dealId || (anchor && anchor.aria_deal_id) || null, aria_account_id: accountId });
  const quick = (detail && detail.quick) ? detail.quick : null;
  // Batch 397 (#431198): the account manager is the Account Manager of the deal the ticket is about. The account record's
  // field often holds a team placeholder ("Technical Support"), which is never a person. When the deal is not known, the
  // managers of the account's live deals are used only if they are all the same person.
  const G = require('./manager-guard');
  const live = deals.filter((x) => !/closed|lost|churn|cancel/i.test(String(x.stage || '')));
  const managers = live.map((x) => ({ deal: c(x.deal_name, 120), stage: c(x.stage, 40), csm: G.person(x.j_account_manager_name) })).filter((x) => x.deal);
  const ofDeal = dealId ? G.person((deals.find((x) => String(x.id) === String(dealId)) || {}).j_account_manager_name) : '';
  const distinct = [...new Set(managers.map((x) => x.csm).filter(Boolean))];
  const header = {
    account: c(a.account_name || (quick && quick.account) || (deal && deal.account_name), 120),
    deal: c((deal && deal.deal_name) || (quick && quick.deal), 140),
    stage: c((deal && deal.stage) || (quick && quick.stage), 60),
    csm: ofDeal || G.person(quick && quick.csm) || (distinct.length === 1 ? distinct[0] : '') || G.person(a.j_account_manager) || null,
    ob: (quick && quick.ob) || null,
    escalation: (quick && quick.escalation) || H_.escLabel(anchor, esc),
    escalationOwner: (quick && quick.escalationOwner) || H_.escOwner(esc),
  };
  return {
    available: true, accountId, dealId: dealId || (anchor && anchor.aria_deal_id) || null,
    header,
    managers: managers.slice(0, 8),
    account: { name: header.account, phone: c(a.phone, 30), website: c(a.website, 80), city: [a.billing_city, a.billing_state].filter(Boolean).join(', '), owner: c(a.owner_name, 60), ehr: c(a.j_ehr_pms, 60), risk: c(a.j_account_risk, 40), contractEnd: a.j_current_contract_expiry || null, pod: c(podRow && podRow.j_csm_pod1, 60), locations: c(a.j_number_of_locations, 10), number: a.j_acct_number != null ? String(a.j_acct_number).replace(/\.0+$/, '') : '' },
    contacts: contacts.map(x => ({ name: c(x.full_name, 60), email: c(x.email, 80), phone: c(x.phone || x.mobile, 30), title: c(x.title || x.j_role, 50) })).filter(x => x.name || x.email || x.phone),
    deals: deals.map(x => ({ id: x.id, name: c(x.deal_name, 120), stage: c(x.stage, 40) })),
    detail: detail && detail.available ? detail : null,
    detailNote: detail && !detail.available ? detail.note : (!anchor ? 'There are no support tickets for this client yet.' : null),
  };
}

// ── topic search ──────────────────────────────────────────────────────────
const STOP = new Set('client calling call now about with have from that this they their there been just does doesnt cant cannot wont when what which while would could should issue problem problems please help need needs want wants again still also very into onto over under after before than then them these those some any are was were has had not the and for you our out'.split(' '));
function topicTerms(text) {
  const { THEMES } = H();
  const themes = THEMES.filter(t => t.re.test(text));
  const tokens = [...new Set(String(text || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 3 && !STOP.has(w)))].slice(0, 8);
  return { themes, tokens };
}
const strip = (s) => String(s || '').replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
function threadText(r) {
  let t = r.summary || r.content || '';
  if (/^\s*[{[]/.test(t)) { try { const j = JSON.parse(t); t = j.text || j.summary || j.body || ''; } catch (e) { t = ''; } }
  return clean(strip(t), 320);
}

async function topic(accountId, dealId, text, localAll) {
  const H_ = H(); const { kb } = H_;
  text = clean(text, 300);
  const { themes, tokens } = topicTerms(text);
  const anchor = await anchorTicket(accountId, dealId);
  const tix = anchor ? await H_.dealTickets(anchor) : [];
  const hit = (subj) => themes.some(t => t.re.test(subj)) || tokens.some(w => subj.toLowerCase().includes(w));
  const matched = tix.filter(r => hit(String(r.subject || ''))).slice(0, 12);
  const tickets = matched.map(r => ({ number: r.ticket_number, subject: clean(r.subject, 140), status: clean(r.status, 40), state: H_.bucket(r.status || ''), channel: clean(r.channel, 20), created: r.created_time, agent: clean(r.assignee_name, 60), url: /^https:\/\//.test(r.web_url || '') ? r.web_url : null }));
  // Conversations: the latest messages of up to four matching tickets, newest ticket first.
  const convos = [];
  for (const r of matched.slice(0, 4)) {
    const rows = await safe(kb('desk_ticket_threads', { select: 'direction,author_name,channel,summary,content,created_time', filters: [`ticket_id:eq:${r.id}`], order_by: 'created_time', desc: true, limit: 6 }));
    const msgs = rows.map(m => ({ who: m.channel === 'TELEPHONY' ? 'Call' : (/in/i.test(m.direction || '') ? 'Client' : 'Adit'), name: clean(m.author_name, 50), at: m.created_time, text: threadText(m) })).filter(m => m.text).reverse();
    if (msgs.length) convos.push({ number: r.ticket_number, subject: clean(r.subject, 100), messages: msgs.slice(-4) });
  }
  // Issues from the written analysis (or derived from subjects) that touch this topic.
  let issues = [];
  const a = await H_.analysisFor(accountId, null);
  const an = H_.shapeAnalysis(a, []);
  const allIssues = (an && an.available ? an.issues : []).concat(H_.deriveFromTickets(tix.map(r => ({ subject: r.subject, state: H_.bucket(r.status || ''), created: r.created_time }))).issues);
  issues = allIssues.filter(i => hit(i.problem + ' ' + (i.product || ''))).slice(0, 6);
  const findings = (an && an.available ? an.findings || [] : []).filter(f => hit(f.claim + ' ' + (f.product || ''))).slice(0, 3);
  return { text, themes: themes.map(t => t.name), tokens, tickets, convos, issues, findings, suggestions: THEME_TIPS_FOR(themes) };
}

// ── what to say and do ────────────────────────────────────────────────────
const TIPS = {
  phones: { check: ['Is the phone line registered and showing online in Adit?', 'Does it happen on every call or only some (inbound, outbound, one device)?', 'Any change recently: new router, new headset, new extension?'], say: ['I can see your phone history with us, let me check what is happening on the line right now.'], can: ['Run a test call while the client waits.', 'Check call routing and extensions in the account.'], esc: 'Calls drop on every device or the line shows offline: move it to Tech support with the call time.' },
  ehr: { check: ['Last sync time in the Adit app.', 'Is the Adit server or bridge machine on and online?', 'Any EHR update or password change at the practice?'], say: ['I can see when your system last synced with Adit. Let me check the server with you.'], can: ['Ask them to confirm the server machine is on.', 'Check for a recent EHR update.'], esc: 'Last sync older than a day, or the third report on this deal: Tech support.' },
  sched: { check: ['Are the online booking rules and hours set as the client expects?', 'Which appointment type is failing or double booking?'], say: ['Let me look at your online scheduling settings while we talk.'], can: ['Review appointment types and operatory availability.'], esc: 'Double bookings with correct settings point to a sync issue: Tech support.' },
  remind: { check: ['Is the reminder template turned on and scheduled?', 'Did the patient reply STOP (opted out)?', 'Is the practice number approved for texting?'], say: ['I will check whether those reminders went out and what the patient saw.'], can: ['Look up the message log for the patient.'], esc: 'Messages show sent but not delivered for many patients: Tech support.' },
  email: { check: ['Campaign status and send time.', 'Is the sender domain verified?'], say: ['I will check that campaign with you now.'], can: ['Review the campaign status and recipient list.'], esc: 'Domain or deliverability problems: Tech support.' },
  pay: { check: ['Which charge or invoice, and the date?', 'Is it a card terminal or online payment?'], say: ['I can look at the payment with you, but billing changes go through the billing team.'], can: ['Explain the charge and share the invoice details you can see.'], esc: 'Refunds, disputes or billing changes: billing team.' },
  login: { check: ['Is the user locked out or is the password wrong?', 'Which email do they log in with?'], say: ['I can help you get back in. Which email do you sign in with?'], can: ['Send a password reset to the email on file.'], esc: 'Repeated reset failures: Tech support.' },
  reviews: { check: ['Which review site and when was the request sent?'], say: ['Let me look at how review requests are set up for your office.'], can: ['Check review request settings.'], esc: 'Missing reviews on Google: Customer Success.' },
  forms: { check: ['Which form and which step fails?'], say: ['Let me open that form and test it with you.'], can: ['Preview the form and send a test.'], esc: 'Form not saving into the EHR: Tech support.' },
};
function THEME_TIPS_FOR(themes) { return themes.map(t => ({ key: t.key, name: t.name, check: (TIPS[t.key] || {}).check || [], say: (TIPS[t.key] || {}).say || [], can: (TIPS[t.key] || {}).can || [], escalate: (TIPS[t.key] || {}).esc || '' })).filter(x => x.check.length); }

const GUIDE_SYS = `You help an Adit T1 support agent who is on a live call with a client. Use only the facts given. Return JSON: {"opener": one sentence the agent can say right now, "check": up to 4 short things to verify on the account or with the client, "say": up to 3 short phrases the agent can say, "can": up to 4 things the agent can do now in the tools, "escalate": one sentence on when to escalate and to whom, "heads_up": one sentence about earlier history that matters (repeat issues, open tickets, escalation), or ""}.
Plain, short, calm. Do not promise fixes or timelines. If the account is escalated, say so in heads_up and tell the agent to keep the owner informed. Never invent facts or numbers. No em dashes.`;
async function guide(accountId, dealId, text, localAll) {
  const t = await topic(accountId, dealId, text, localAll);
  const p = await profile(accountId, dealId, localAll);
  const ai = _deps.ai;
  const facts = [
    `Client: ${p.header ? p.header.account : ''}${p.header && p.header.deal ? ' / ' + p.header.deal : ''}, stage ${p.header ? p.header.stage : ''}`,
    `Escalation: ${p.header ? p.header.escalation : ''}${p.header && p.header.escalationOwner ? ', owner ' + p.header.escalationOwner.owner : ''}`,
    `Client says: ${t.text}`,
    `Earlier tickets on this topic:\n${t.tickets.slice(0, 6).map(x => `- #${x.number} ${x.subject} (${x.state}, ${String(x.created || '').slice(0, 10)})`).join('\n') || '(none)'}`,
    `Recent conversation:\n${t.convos.slice(0, 2).map(c => c.messages.map(m => `${m.who}: ${m.text}`).join('\n')).join('\n---\n') || '(none)'}`,
    `Known issues:\n${t.issues.map(i => `- ${i.problem}`).join('\n') || '(none)'}`,
  ].join('\n\n');
  let j = null;
  if (ai && ai.anyConfigured && ai.anyConfigured()) {
    const brief = accountId ? await require('./aria-lens').accountBrief(accountId).catch(() => null) : null;
    try { const x = await ai.bestJSON({ system: require('./aria-lens').withLens(GUIDE_SYS), user: (brief ? brief + '\n\n' : '') + facts.slice(0, 9000), maxTokens: 700, feature: 'analyze', timeoutMs: 40000 }); j = x && x.json; } catch (e) { j = null; }
  }
  const arr = (v, n) => (Array.isArray(v) ? v : []).map(x => clean(x, 220)).filter(Boolean).slice(0, n);
  if (j) return { ai: true, opener: clean(j.opener, 260), check: arr(j.check, 4), say: arr(j.say, 3), can: arr(j.can, 4), escalate: clean(j.escalate, 260), headsUp: clean(j.heads_up, 260) };
  const tip = t.suggestions[0];
  return { ai: false, opener: tip ? tip.say[0] : 'Let me look at your account while we talk.', check: tip ? tip.check : [], say: tip ? tip.say : [], can: tip ? tip.can : [], escalate: tip ? tip.escalate : '', headsUp: t.tickets.filter(x => x.state !== 'closed').length ? 'There are ' + t.tickets.filter(x => x.state !== 'closed').length + ' open ticket(s) on this topic already.' : '' };
}

// ── a ticket: read it and suggest the best next step (email or call) ──────────
const TICKET_SYS = `You help an Adit T1 support agent decide what to do next on one Zoho Desk ticket. Read the ticket, the conversation, the similar solved cases and the recent process or product updates, and return JSON:
{"summary": 2 plain sentences: what the client wants and where the ticket stands,
 "waiting_on": "us" or "client" or "nobody",
 "urgency": "low" or "normal" or "high",
 "email": {"subject": "", "body": a ready to send reply written in the agent's voice, greeting the client by first name when known, short paragraphs, ends with "Thanks," and no signature name} or null,
 "call": {"opener": one sentence to start the call, "talk_points": up to 4 short points to cover, "ask": up to 3 questions to ask the client, "avoid": up to 2 things not to say or promise} or null,
 "checks": up to 4 things to verify in the tools before replying,
 "can_do": up to 4 actions the agent can take now,
 "escalate": one sentence on when to escalate and to whom, or "",
 "heads_up": one sentence on history that matters (escalation, repeated issue, long wait), or "",
 "used_cases": the case numbers (digits only) of the similar solved cases that shaped the answer, or []}
Which of email and call to fill is given in the request: fill only what is asked for and use null for the other.
Lean on the similar solved cases: reuse what worked and what was said there when it fits this ticket, and say so in "can_do" or the email. A case that does not fit is ignored. Process and product updates override older cases.
T1 never moves a ticket to another team itself: it sets the status Pending Review - T1 and a reviewer moves it.
Use only facts given. Never invent names, numbers, prices, dates or links, and never promise a fix or a timeline. If the answer is not in the facts, say you are checking and will come back, or ask one clear question. Plain, warm, short. No em dashes.`;
const TKT_STOP = new Set('re fwd fw the and for with from that this your you our not are was were has have action required please help need needs call ticket issue question regarding about adit client'.split(' '));
function ticketTerms(subject, lastText) {
  const words = (str) => String(str || '').toLowerCase().replace(/#\d+/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 3 && !TKT_STOP.has(w));
  const seen = new Set(), out = [];
  for (const w of words(subject).concat(words(lastText).slice(0, 25))) if (!seen.has(w)) { seen.add(w); out.push(w); }
  return out.sort((x, y) => y.length - x.length).slice(0, 4);
}
// Earlier solved tickets and escalation cases from AditKB's case index (title, module and what finally fixed it).
async function similarCases(subject, lastText, ownNumber) {
  const { kb } = H(); const terms = ticketTerms(subject, lastText);
  if (!terms.length) return [];
  const sel = 'ref,kind,module,bucket,title,resolution,closed';
  const base = ['kind:eq:ticket', 'resolution:like:_%'];
  const got = new Map();
  const tryQ = async (ts) => {
    const rows = await safe(kb('case_index', { select: sel, filters: base.concat(ts.map(t => `title:ilike:%${esc(t)}%`)), order_by: 'closed', desc: true, limit: 6 }));
    for (const r of rows) if (!got.has(r.ref) && !String(r.title || '').includes('#' + ownNumber)) got.set(r.ref, r);
  };
  await tryQ(terms.slice(0, 2));
  if (got.size < 3 && terms.length > 1) await tryQ(terms.slice(0, 1));
  if (got.size < 3 && terms.length > 2) await tryQ(terms.slice(1, 2));
  return [...got.values()].slice(0, 5).map(r => { const m = String(r.title || '').match(/#(\d+)/); return { number: m ? m[1] : '', title: clean(String(r.title || '').replace(/^#\d+\s*[\u2014-]\s*/, ''), 140), module: clean(String(r.module || '').replace(/_/g, ' '), 30), resolution: clean(stripH(r.resolution), 700), closed: r.closed ? String(r.closed).slice(0, 10) : '' }; }).filter(c => c.resolution);
}
async function relevantUpdates(terms) {
  try {
    const pu = require('./product-updates');
    const r = await pu.recent();
    return (r.items || []).filter(u => terms.some(t => (u.title + ' ' + u.summary).toLowerCase().includes(t))).slice(0, 3).map(u => ({ title: clean(u.title, 120), summary: clean(u.summary, 320), impact: clean(u.impact, 220), at: String(u.postedAt || '').slice(0, 10) }));
  } catch (e) { return []; }
}
// Email and web tickets are answered by email; phone tickets by call. The call guide for an email ticket is only given on request.
const modeOf = (channel) => /e-?mail|web|form|portal/i.test(channel || '') ? 'email' : /phone|telephony|call|voice/i.test(channel || '') ? 'call' : 'either';
const stripH = (s) => String(s || '').replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
async function ticketAdvice(ticketRef, opts = {}) {
  const H_ = H(); const { kb } = H_;
  if (!_deps.ticketContext) throw Object.assign(new Error('Ticket reading is not set up'), { status: 503 });
  let id = String(ticketRef || '').replace(/[^0-9]/g, '');
  if (!id) throw Object.assign(new Error('No ticket given'), { status: 400 });
  let ctx = await _deps.ticketContext(id).catch(() => null);
  if (!ctx || !ctx.ticket) {   // a ticket number was given instead of the long id
    const r = await safe(kb('desk_tickets', { select: 'id', filters: [`ticket_number:eq:${id}`], limit: 1 }));
    if (r[0]) { id = String(r[0].id); ctx = await _deps.ticketContext(id).catch(() => null); }
  }
  if (!ctx || !ctx.ticket) return { available: false, note: 'Could not read this ticket from AditKB right now.' };
  const t = ctx.ticket;
  const items = (ctx.items || []).filter(x => x && x.text);
  const msgs = items.slice(-12).map(x => ({ at: x.at || '', who: /CUSTOMER|SUBJECT/.test(x.who) ? 'Client' : /PRIVATE/.test(x.who) ? 'Private note' : /NOTE/.test(x.who) ? 'Note' : /CHAT/.test(x.who) ? 'Chat' : 'Adit', name: clean(String(x.who).replace(/^(AGENT|NOTE by|PRIVATE NOTE by)\s*/i, ''), 50), inbound: !!x.inbound, text: clean(x.text, 900) }));
  const last = [...msgs].reverse().find(m => m.who !== 'Private note' && m.who !== 'Note');
  const mode = modeOf(t.channel);
  const wantEmail = mode !== 'call' || opts.email, wantCall = mode !== 'email' || opts.call;
  const lastClient = [...msgs].reverse().find(m => m.who === 'Client');
  const terms = ticketTerms(t.subject, lastClient ? lastClient.text : '');
  const [esc, cases, updates] = await Promise.all([H_.escalationStatus(t), similarCases(t.subject, lastClient ? lastClient.text : '', t.ticket_number), relevantUpdates(terms)]);
  const escalation = H_.escLabel(t, esc), owner = H_.escOwner(esc);
  const contact = clean([t.contact_first_name, t.contact_last_name].filter(Boolean).join(' '), 80);
  const facts = [
    `Ticket #${t.ticket_number}: ${clean(t.subject, 200)}`,
    `Status ${clean(t.status, 40)}, channel ${clean(t.channel, 30)}, created ${String(t.created_time || '').slice(0, 16)}, assigned to ${clean(t.assignee_name, 60) || 'nobody'}`,
    `Client: ${contact || 'unknown'}, account ${clean(t.contact_account_name, 100)}, stage ${clean(t.cf_deal_stage, 40)}`,
    `Escalation: ${escalation}${owner ? ', ' + (owner.past ? 'last owner ' : 'owner ') + owner.owner : ''}`,
    `Request: fill ${wantEmail ? 'email' : 'no email (null)'} and ${wantCall ? 'call' : 'no call (null)'}.`,
    `Conversation, oldest first:\n${msgs.map(m => `[${m.at ? String(m.at).slice(0, 16) : ''}] ${m.who}${m.name && m.who === 'Adit' ? ' ' + m.name : ''}: ${m.text}`).join('\n')}`,
    `Similar solved cases from the case index:\n${cases.map(c => `Case ${c.number} (${c.module}, closed ${c.closed}): ${c.title}\nWhat resolved it: ${c.resolution}`).join('\n\n') || '(none found)'}`,
    `Recent process and product updates that may apply:\n${updates.map(u => `- ${u.title} (${u.at}): ${u.summary} ${u.impact}`).join('\n') || '(none)'}`,
  ].join('\n\n');
  const base = { available: true, mode, ticket: { id, number: t.ticket_number, subject: clean(t.subject, 200), status: clean(t.status, 40), channel: clean(t.channel, 30), created: t.created_time, assignee: clean(t.assignee_name, 60), url: /^https:\/\//.test(t.web_url || '') ? t.web_url : null, contact, account: clean(t.contact_account_name, 120), escalation, escalationOwner: owner },
    messages: msgs.map(m => ({ at: m.at, who: m.who, name: m.name, text: m.text })), lastFrom: last ? last.who : '', accountId: t.aria_account_id || '', dealId: t.aria_deal_id || '',
    sources: { cases: cases.map(c => ({ number: c.number, title: c.title, module: c.module, closed: c.closed })), updates: updates.map(u => ({ title: u.title, at: u.at })) } };
  const ai = _deps.ai; let j = null;
  if (ai && ai.anyConfigured && ai.anyConfigured()) {
    const brief = t.aria_account_id ? await require('./aria-lens').accountBrief(t.aria_account_id).catch(() => null) : null;
    try { const x = await ai.bestJSON({ system: require('./aria-lens').withLens(TICKET_SYS), user: (brief ? brief + '\n\n' : '') + facts.slice(0, 14000), maxTokens: 1500, feature: 'analyze', timeoutMs: 55000 }); j = x && x.json; } catch (e) { j = null; }
  }
  const arr = (v, n, m = 220) => (Array.isArray(v) ? v : []).map(x => clean(x, m)).filter(Boolean).slice(0, n);
  if (!j) {
    const waiting = last && last.who === 'Client';
    return { ...base, ai: false, advice: { summary: waiting ? 'The client wrote last and is waiting for a reply.' : 'Adit wrote last. Check whether the client has answered.', waitingOn: waiting ? 'us' : 'client', urgency: 'normal', why: 'AI suggestions are not available right now, so read the conversation and the similar cases below before you reply.', email: null, call: null, checks: ['Read the latest client message below.', 'Check the account and escalation status above.'], canDo: cases.slice(0, 2).map(c => 'Similar case ' + c.number + ': ' + c.resolution.slice(0, 160)), escalate: '', headsUp: '' } };
  }
  const em = wantEmail && j.email && typeof j.email === 'object' && j.email.body ? { subject: clean(j.email.subject, 160), body: String(j.email.body).replace(/\s*[\u2014\u2013]\s*/g, ', ').trim().slice(0, 2500) } : null;
  const cl = wantCall && j.call && typeof j.call === 'object' ? { opener: clean(j.call.opener, 260), talkPoints: arr(j.call.talk_points, 4), ask: arr(j.call.ask, 3), avoid: arr(j.call.avoid, 2) } : null;
  const used = new Set((Array.isArray(j.used_cases) ? j.used_cases : []).map(x => String(x).replace(/\D/g, '')));
  base.sources.cases = base.sources.cases.map(c => ({ ...c, used: used.has(c.number) }));
  const bestChannel = mode === 'either' ? (cl && !em ? 'call' : em && !cl ? 'email' : 'either') : mode;
  return { ...base, ai: true, advice: { summary: clean(j.summary, 500), waitingOn: ['us', 'client', 'nobody'].includes(j.waiting_on) ? j.waiting_on : '', urgency: ['low', 'normal', 'high'].includes(j.urgency) ? j.urgency : 'normal', bestChannel, email: em, call: cl, checks: arr(j.checks, 4), canDo: arr(j.can_do, 4), escalate: clean(j.escalate, 260), headsUp: clean(j.heads_up, 260) } };
}

// Rewrites the suggested email the way the agent asks ("shorter", "mention the refund policy", "more formal"),
// keeping to what the ticket says. Nothing is sent; the agent copies it into Zoho Desk.
const REDRAFT_SYS = `You rewrite an email reply that an Adit T1 support agent will send from a Zoho Desk ticket. Follow the agent's request exactly, keep every fact true to the ticket conversation, and never invent prices, dates, refunds, promises or features that the conversation does not support. If the request asks for something the ticket does not support, write the email without it and say so in "note". Warm, clear, plain English, short paragraphs, sign off as the Adit Support Team. No em dashes or en dashes. Return JSON {"subject": "...", "body": "...", "note": "one short line for the agent, or empty"}.`;
async function redraftEmail({ ticketRef, subject, body, request }) {
  const ask = clean(request, 600);
  if (!ask) throw Object.assign(new Error('Say how you want it changed'), { status: 400 });
  if (!_deps.ai || !_deps.ai.anyConfigured || !_deps.ai.anyConfigured()) throw Object.assign(new Error('AI is not available right now'), { status: 503 });
  let id = String(ticketRef || '').replace(/[^0-9]/g, '');
  let ctx = id && _deps.ticketContext ? await _deps.ticketContext(id).catch(() => null) : null;
  if (id && (!ctx || !ctx.ticket)) {
    const r = await safe(H().kb('desk_tickets', { select: 'id', filters: [`ticket_number:eq:${id}`], limit: 1 }));
    if (r[0]) { id = String(r[0].id); ctx = await _deps.ticketContext(id).catch(() => null); }
  }
  const t = (ctx && ctx.ticket) || {};
  const convo = ((ctx && ctx.items) || []).filter((x) => x && x.text).slice(-12)
    .map((x) => `${/CUSTOMER|SUBJECT/.test(x.who) ? 'Client' : /NOTE/.test(x.who) ? 'Internal note' : 'Adit'}: ${clean(x.text, 900)}`).join('\n');
  const user = `Ticket #${t.ticket_number || ''}: ${clean(t.subject, 200)} (status ${clean(t.status, 30)})\n\nConversation, oldest first:\n${convo || '(not available)'}\n\nCurrent draft subject: ${clean(subject, 200)}\nCurrent draft body:\n${String(body || '').slice(0, 4000)}\n\nAgent's request: ${ask}`;
  const x = await _deps.ai.bestJSON({ system: REDRAFT_SYS, user: user.slice(0, 16000), maxTokens: 1500, feature: 'analyze', timeoutMs: 55000 });
  const j = (x && x.json) || x || {};
  const nb = String(j.body || '').replace(/\s*[\u2014\u2013]\s*/g, ', ').trim().slice(0, 4000);
  if (!nb) throw new Error('The redraft came back empty. Try again.');
  return { subject: clean(j.subject || subject, 160).replace(/\s*[\u2014\u2013]\s*/g, ', '), body: nb, note: clean(j.note, 240) };
}

// Batch 388 (#430014): an EXACT phone match for RingCentral callers. The phone search above is loose (digits in order
// anywhere in the field); this keeps only CRM contacts (phone or mobile) and account office lines whose last 10 digits
// are the caller's number. Returns { accountIds: [...], rows } so a caller is only tied to an account when it is certain.
async function phoneExact(num) {
  const d = String(num || '').replace(/\D/g, '').slice(-10);
  if (d.length !== 10) return { accountIds: [], rows: [] };
  const { kb } = H();
  const pat = `%${d.slice(0, 3)}%${d.slice(3, 6)}%${d.slice(6)}%`;
  const [a, b, c] = await Promise.all([
    safe(kb('crm_contacts', { select: 'id,account_id,account_name,phone,mobile', filters: [`phone:ilike:${pat}`, 'deleted:eq:false'], limit: 20 })),
    safe(kb('crm_contacts', { select: 'id,account_id,account_name,phone,mobile', filters: [`mobile:ilike:${pat}`, 'deleted:eq:false'], limit: 20 })),
    safe(kb('crm_accounts', { select: 'id,account_name,phone', filters: [`phone:ilike:${pat}`, 'deleted:eq:false'], limit: 20 })),
  ]);
  const same = (v) => String(v || '').split(/[,;/]|\bor\b/).some((x) => x.replace(/\D/g, '').slice(-10) === d);
  const rows = a.concat(b).filter((x) => x.account_id && (same(x.phone) || same(x.mobile))).map((x) => ({ accountId: x.account_id, account: clean(x.account_name, 120) }))
    .concat(c.filter((x) => same(x.phone)).map((x) => ({ accountId: x.id, account: clean(x.account_name, 120) })));
  return { accountIds: Array.from(new Set(rows.map((r) => String(r.accountId)))), rows };
}
module.exports = { setDeps, search, phoneExact, profile, topic, guide, topicTerms, ticketAdvice, redraftEmail };
