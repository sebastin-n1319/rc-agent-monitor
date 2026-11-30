/* Batch 440: OB tag on onboarding tickets. Shows the mode (dry run, on, off), the log of who was or would be tagged,
   and how onboarding owner names map to Desk agents. Switching it on asks first. */
(function () {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const B = () => window.BACKEND || '';
  const MODE = { dry: ['Dry run', 'Logs who would be tagged. Nothing extra is written on tickets.', 'warn'], on: ['On', 'Tags the OB once per ticket inside the case note.', 'ok'], off: ['Off', 'Not checked.', 'bad'] };
  const tone = (a) => /^(tagged|would tag)/.test(a) ? 'ok' : /name|not matched/.test(a) ? 'warn' : 'mute';
  async function render(el, { cls = 'card' } = {}) {
    if (!el) return;
    el.innerHTML = `<div class="${cls} obt"><div class="obt-h"><b>OB tag on onboarding tickets</b><span class="obt-sub">Loading…</span></div></div>`;
    let j;
    try { const r = await fetch(B() + '/api/admin/ob-tag?limit=60', { credentials: 'include' }); j = await r.json(); if (!r.ok || !j.success) throw new Error(j.error || ('HTTP ' + r.status)); }
    catch (e) { el.innerHTML = `<div class="${cls} obt"><div class="obt-h"><b>OB tag on onboarding tickets</b><span class="obt-sub">Could not load: ${esc(e.message)}</span></div></div>`; return; }
    const m = MODE[j.mode] || MODE.dry, mp = j.mapping || {};
    const btns = Object.keys(MODE).map((k) => `<button type="button" class="obt-btn" data-m="${k}" aria-pressed="${j.mode === k}">${MODE[k][0]}</button>`).join('');
    const counts = Object.entries(j.counts || {}).map(([a, n]) => `<span class="obt-chip ${tone(a)}">${esc(a)} <b>${n}</b></span>`).join('') || '<span class="obt-sub">Nothing logged yet. It fills in as case notes are written.</span>';
    const rows = (j.rows || []).map((r) => `<tr><td>#${esc(r.number)}</td><td>${esc(r.ob_name || '-')}</td><td>${r.zuid ? 'Yes' : 'No'}</td><td><span class="obt-chip ${tone(r.action)}">${esc(r.action)}</span></td><td>${esc(String(r.at || '').slice(5, 16))}</td></tr>`).join('');
    const un = (mp.unmatched || []);
    el.innerHTML = `<div class="${cls} obt">
      <div class="obt-h"><b>OB tag on onboarding tickets</b><span class="obt-pill ${m[2]}">${m[0]}</span><span class="obt-sub">${esc(m[1])}</span><span class="obt-seg">${btns}</span></div>
      <div class="obt-counts">${counts}</div>
      <div class="obt-sub">Name matching: ${mp.mapped ? mp.mapped.length : 0} of ${mp.obNames || 0} onboarding owner names match a Desk agent (${mp.deskAgents || 0} Desk agents, ${mp.withZuid || 0} with a user id).${un.length ? ' Not matched: ' + un.map(esc).join(', ') + '.' : ''}</div>
      ${rows ? `<div class="obt-tw"><table class="obt-t"><thead><tr><th>Ticket</th><th>OB</th><th>Matched</th><th>What happened</th><th>When (UTC)</th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}
      <div class="obt-foot">The OB is tagged once per ticket, inside the case note, in a private note only. Later edits keep the name as plain text so the OB is not notified twice.</div></div>`;
    el.querySelectorAll('.obt-btn').forEach((b) => b.addEventListener('click', async () => {
      const k = b.getAttribute('data-m'); if (k === j.mode) return;
      if (k === 'on' && !window.confirm('Switch the OB tag on? From now on, the OB is tagged in the case note of each onboarding-stage T1 ticket.')) return;
      try { const r = await fetch(B() + '/api/admin/ob-tag/mode', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: k }) }); const x = await r.json(); if (!x.success) throw new Error(x.error); render(el, { cls }); }
      catch (e) { alert('Could not change it: ' + e.message); }
    }));
  }
  if (!document.getElementById('obt-css')) {
    const st = document.createElement('style'); st.id = 'obt-css';
    st.textContent = `.obt{display:grid;gap:10px}.obt-h{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.obt-h b{font-size:14px}
.obt-sub{font-size:12px;color:var(--text3,var(--t3,#8a94a6))}.obt-seg{margin-left:auto;display:inline-flex;border:1px solid var(--border,#d0d7e2);border-radius:9px;overflow:hidden}
.obt-btn{font:inherit;font-size:12px;padding:5px 11px;border:0;background:transparent;color:inherit;cursor:pointer}.obt-btn[aria-pressed="true"]{background:rgba(127,127,127,.18);font-weight:700}
.obt-btn:focus-visible{outline:2px solid #f4891f;outline-offset:-2px}
.obt-pill{font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px}.obt-pill.ok{background:rgba(43,222,164,.15);color:#13a274}.obt-pill.warn{background:rgba(251,191,36,.18);color:#b77900}.obt-pill.bad{background:rgba(248,113,113,.16);color:#d33}
.obt-counts{display:flex;flex-wrap:wrap;gap:6px}.obt-chip{font-size:12px;padding:3px 9px;border-radius:999px;background:rgba(127,127,127,.12)}.obt-chip.ok{background:rgba(43,222,164,.15)}.obt-chip.warn{background:rgba(251,191,36,.18)}
.obt-tw{max-height:300px;overflow:auto;border:1px solid var(--border,#d0d7e2);border-radius:10px}.obt-t{width:100%;border-collapse:collapse;font-size:12.5px}.obt-t th,.obt-t td{text-align:left;padding:6px 10px;border-bottom:1px solid var(--border,#d0d7e2)}.obt-t th{position:sticky;top:0;background:var(--card,#fff);font-size:11px;text-transform:uppercase;letter-spacing:.04em}
.obt-foot{font-size:11px;color:var(--text3,var(--t3,#8a94a6))}`;
    document.head.appendChild(st);
  }
  window.renderObTag = render;
})();
