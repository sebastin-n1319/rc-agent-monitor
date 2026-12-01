'use strict';
/**
 * Batch 442: one helper that turns a person's name into a real Zoho Desk mention, shared by the OB tag (ob-tag.js) and
 * the account manager request rule (am-request.js).
 *
 *  - Desk agents are read once every 6 hours: full name -> { id, zuid, email }.
 *  - A name becomes zsu[@user:<zuid>]zsu only on an exact full-name match with one active agent. A shared name, an
 *    unknown name or an agent with no zuid gets no mention: nobody is guessed.
 *  - plain(html) turns our own mentions back into names, so editing a note never notifies anyone again.
 */
let D = {};
function setDeps(d) { D = Object.assign({}, D, d || {}); }
const lc = (s) => String(s || '').trim().toLowerCase();
const key = (s) => lc(s).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
const esc = (t) => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const read = (p) => (D.deskRead || require('./desk-service').fetchRaw)(p);

let _agents = { at: 0, byName: new Map(), byZuid: new Map(), byFirst: new Map(), n: 0 };
async function agents() {
  if (_agents.n && Date.now() - _agents.at < 6 * 3600e3) return _agents;
  const byName = new Map(), byZuid = new Map(), byFirst = new Map(); let n = 0;
  for (let from = 1; from < 2000; from += 100) {
    const r = await read(`/agents?limit=100&from=${from}`).catch(() => null);
    const list = (r && r.data) || [];
    for (const a of list) {
      const name = a.name || [a.firstName, a.lastName].filter(Boolean).join(' ');
      if (!name) continue; n++;
      const v = { id: String(a.id), zuid: a.zuid ? String(a.zuid) : '', name, email: lc(a.emailId || a.email || ''), active: a.status !== 'DISABLED' && a.isConfirmed !== false };
      const k = key(name);
      if (byName.has(k)) byName.get(k).dupe = true; else byName.set(k, v);
      if (v.zuid) byZuid.set(v.zuid, v);
      if (v.active && v.zuid) { const f = k.split(' ')[0]; if (byFirst.has(f)) byFirst.set(f, { dupe: true }); else byFirst.set(f, v); }
    }
    if (list.length < 100) break;
  }
  if (n) _agents = { at: Date.now(), byName, byZuid, byFirst, n };
  return _agents;
}
/** The Desk agent for a full name: exact match only, never a guess (a shared name is not used). */
async function agentFor(name) {
  const A = await agents();
  const a = A.byName.get(key(name));
  return a && !a.dupe && a.zuid ? a : null;
}
/** Batch 443: the one active Desk agent with this first name (a CSM pod is named "Molly's POD"), or null when none or
 *  more than one share it. */
async function agentByFirst(first) {
  const A = await agents();
  const a = A.byFirst.get(key(first).split(' ')[0]);
  return a && !a.dupe && a.zuid ? a : null;
}
/** Why a name has no mention, in plain words (for the logs and the monitor page). */
async function whyNot(name) {
  const A = await agents();
  const a = A.byName.get(key(name));
  return !a ? 'not a Desk agent' : a.dupe ? 'two Desk agents share this name' : !a.zuid ? 'the Desk agent has no user id' : '';
}
const mention = (a) => a && a.zuid ? `zsu[@user:${a.zuid}]zsu` : '';
/** Our own notes sent back on an edit: a mention becomes plain text, so an edit never notifies anyone again. */
async function plain(html, fallback = 'the OB') {
  if (!/zsu\[@user:/.test(String(html || ''))) return html;
  const A = await agents().catch(() => ({ byZuid: new Map() }));
  const nm = (z) => { const a = A.byZuid.get(String(z)); return a ? a.name : fallback; };
  return String(html).replace(/<a[^>]*>\s*zsu\[@user:(\d+)\]zsu\s*<\/a>/g, (m, z) => esc(nm(z))).replace(/zsu\[@user:(\d+)\]zsu/g, (m, z) => esc(nm(z)));
}
/** How many names match a Desk agent with a user id. */
async function mapping(names) {
  const A = await agents();
  const out = { deskAgents: A.n, withZuid: A.byZuid.size, names: 0, mapped: [], unmatched: [] };
  for (const n of Array.from(new Set((names || []).map((x) => String(x || '').trim()).filter(Boolean)))) {
    out.names++;
    const a = A.byName.get(key(n));
    if (a && !a.dupe && a.zuid) out.mapped.push(n); else out.unmatched.push(n + (a && a.dupe ? ' (two Desk agents share this name)' : a && !a.zuid ? ' (Desk agent has no zuid)' : ''));
  }
  return out;
}
function _reset() { _agents = { at: 0, byName: new Map(), byZuid: new Map(), byFirst: new Map(), n: 0 }; }
module.exports = { setDeps, agents, agentFor, agentByFirst, whyNot, mention, plain, mapping, key, esc, _reset };
