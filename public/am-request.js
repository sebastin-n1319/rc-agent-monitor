/* Batch 442: account manager requests. Shows the mode (dry run, on, off), the requests it found or would have tagged,
   and how account managers map to Desk agents and Google Chat. Reuses the OB tag card's styles (obt-css). */
(function () {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const B = () => window.BACKEND || '';
  const MODE = { dry: ['Dry run', 'Logs who it would tag. Nothing is written on tickets and nothing goes to Chat.', 'warn'], on: ['On', 'Tags the account manager in the case note and alerts the escalation Chat space.', 'ok'], off: ['Off', 'Not checked.', 'bad'] };
  const tone = (a) => /^(tagged|would tag)/.test(a) ? 'ok' : /not sure|not saved/.test(a) ? 'warn' : 'mute';
  const CHAT = { pending: 'Waiting for 7 AM CT', sent: 'Sent', failed: 'Failed' };
  const head = '<b>Account manager requests</b>';
  async function render(el, { cls = 'card' } = {}) {
    if (!el) return;
    el.innerHTML = `<div class="${cls} obt"><div class="obt-h">${head}<span class="obt-sub">Loading…</span></div></div>`;
    let j;
    try { const r = await fetch(B() + '/api/admin/am-request?limit=60', { credentials: 'include' }); j = await r.json(); if (!r.ok || !j.success) throw new Error(j.error || ('HTTP ' + r.status)); }
    catch (e) { el.innerHTML = `<div class="${cls} obt"><div class="obt-h">${head}<span class="obt-sub">Could not load: ${esc(e.message)}</span></div></div>`; return; }
    const m = MODE[j.mode] || MODE.dry, mp = j.mapping || {};
    const btns = Object.keys(MODE).map((k) => `<button type="button" class="obt-btn" data-m="${k}" aria-pressed="${j.mode === k}">${MODE[k][0]}</button>`).join('');
    const counts = Object.entries(j.counts || {}).filter(([a]) => a !== 'not a request').map(([a, n]) => `<span class="obt-chip ${tone(a)}">${esc(a)} <b>${n}</b></span>`).join('') || '<span class="obt-sub">Nothing found yet. It checks each new client message on T1 tickets.</span>';
    const dryLine = j.mode === 'dry' ? `<div class="obt-sub">Dry run review: ${j.dryFlagged || 0} of ${j.dryTarget || 20} tickets flagged so far.</div>` : '';
    const rows = (j.rows || []).map((r) => {
      const ams = (r.ams || []).map((a) => esc(a.name) + (a.role && a.role !== 'account manager' ? ' <span class="obt-sub">(' + esc(a.role) + ')</span>' : '') + (a.matched ? '' : ' <span class="obt-sub">(' + esc(a.why || 'not matched') + ')</span>')).join(', ') || '<span class="obt-sub">None in CRM</span>';
      return `<tr><td>#${esc(r.number)}</td><td>${esc(r.ask || '-')}${r.times ? '<div class="obt-sub">' + esc(r.times) + '</div>' : ''}</td><td>${ams}</td><td><span class="obt-chip ${tone(r.action)}">${esc(r.action)}</span></td><td>${esc(CHAT[r.chat_state] || '-')}</td><td>${esc(String(r.at || '').slice(5, 16))}</td></tr>`;
    }).join('');
    const un = mp.unmatched || [], nc = mp.noChat || [];
    el.innerHTML = `<div class="${cls} obt">
      <div class="obt-h">${head}<span class="obt-pill ${m[2]}">${m[0]}</span><span class="obt-sub">${esc(m[1])}</span><span class="obt-seg">${btns}</span></div>
      <div class="obt-counts">${counts}</div>${dryLine}
      <div class="obt-sub">Name matching: ${mp.mapped ? mp.mapped.length : 0} of ${mp.names || 0} account and escalation managers match a Desk agent; ${mp.chat || 0} of them can be tagged in Google Chat.${un.length ? ' Not in Desk: ' + un.map(esc).join(', ') + '.' : ''}${nc.length ? ' No Chat tag yet (named in plain text until they sign in to this tool): ' + nc.map(esc).join(', ') + '.' : ''} When no account manager can be tagged, ${esc(j.fallback || 'the team lead')} is tagged instead.</div>
      ${rows ? `<div class="obt-tw"><table class="obt-t"><thead><tr><th>Ticket</th><th>Client asked for</th><th>Tagged person</th><th>What happened</th><th>Chat</th><th>When (UTC)</th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}
      <div class="obt-foot">Checked once per client message on T1 tickets. Private notes and Chat only: it never reassigns a ticket or replies to the client. Chat alerts go out Mon to Fri, 7 AM to 7 PM CT.</div></div>`;
    el.querySelectorAll('.obt-btn').forEach((b) => b.addEventListener('click', async () => {
      const k = b.getAttribute('data-m'); if (k === j.mode) return;
      if (k === 'on' && !window.confirm('Switch account manager requests on? From now on the account manager is tagged in the case note and alerted in the escalation Chat space when a client asks for them.')) return;
      try { const r = await fetch(B() + '/api/admin/am-request/mode', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: k }) }); const x = await r.json(); if (!x.success) throw new Error(x.error); render(el, { cls }); }
      catch (e) { alert('Could not change it: ' + e.message); }
    }));
  }
  window.renderAmRequest = render;
})();
