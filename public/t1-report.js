/* Batch 462: T1 ticket report settings. Shows the latest dry run exactly as it would post, lets an admin run it now (never posts),
   change the hours and slot size, and switch the job on or off and live posting on or off. Styles live in t1-report.css. The webhook lives in the server
   environment and is never shown. */
(function () {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const B = () => window.BACKEND || '';
  const api = async (path, body) => {
    const r = await fetch(B() + path, { method: body ? 'POST' : 'GET', credentials: 'include', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({})); if (!r.ok || j.success === false) throw new Error(j.error || ('HTTP ' + r.status)); return j;
  };
  async function render(el, { cls = 'card' } = {}) {
    if (!el) return;
    el.innerHTML = `<div class="${cls} t1r"><div class="t1r-h"><b>T1 ticket report</b><span class="t1r-sub">Loading…</span></div></div>`;
    let j; try { j = await api('/api/admin/t1-report'); } catch (e) { el.innerHTML = `<div class="${cls} t1r"><div class="t1r-h"><b>T1 ticket report</b><span class="t1r-sub">Could not load: ${esc(e.message)}</span></div></div>`; return; }
    const s = j.settings, last = (j.runs || [])[0];
    const pill = !s.enabled ? ['Off', 'bad'] : s.live ? ['Live', 'ok'] : ['Dry run', 'warn'];
    const hrs = s.hours.map((h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`).join(', ');
    el.innerHTML = `<div class="${cls} t1r">
      <div class="t1r-h"><b>T1 ticket report</b><span class="t1r-pill ${pill[1]}">${pill[0]}</span><span class="t1r-sub">Mon to Fri at ${esc(hrs)} Central. Read only. ${s.live ? 'Posts to the T1 Chat space.' : 'Nothing is posted: the message is only built and shown here.'}</span></div>
      <div class="t1r-row"><label>Hours (CT) <input class="t1r-hours" value="${esc(s.hours.join(','))}" size="12"></label>
        <label>Slot size <select class="t1r-slot">${[1, 2, 3, 4, 6, 12].map((n) => `<option value="${n}"${n === s.slotHours ? ' selected' : ''}>${n} h</option>`).join('')}</select></label>
        <label>T1 team id <input class="t1r-team" value="${esc(s.teamId)}" size="20"></label>
        <button type="button" class="t1r-btn" data-a="save">Save</button></div>
      <div class="t1r-row"><button type="button" class="t1r-btn" data-a="run">Run now (dry, nothing posted)</button>
        <button type="button" class="t1r-btn" data-a="postnow"${j.webhookSet ? '' : ' disabled'}>Post now to Chat</button>
        <button type="button" class="t1r-btn" data-a="enable">${s.enabled ? 'Turn the schedule off' : 'Turn the schedule on'}</button>
        <button type="button" class="t1r-btn" data-a="live"${j.webhookSet || s.live ? '' : ' disabled'}>${s.live ? 'Switch to dry run' : 'Switch live posting on'}</button>
        <span class="t1r-sub">${j.webhookSet ? 'Chat webhook is set in the server environment.' : 'No Chat webhook yet: add T1_REPORT_WEBHOOK_URL in the server environment to allow live posting.'}</span></div>
      <div class="t1r-sub">${last ? `Last run ${esc(String(last.at).slice(0, 16))} UTC (${esc(last.mode)}${last.posted ? ', posted' : ''}${last.error ? ', problem: ' + esc(last.error) : ''}${last.ms ? ', ' + Math.round(last.ms / 1000) + 's, ' + (last.calls || 0) + ' Desk calls' : ''}).` : 'No run yet. Use Run now to see the message.'}</div>
      <pre class="t1r-pre" tabindex="0">${esc((last && last.text) || '')}</pre></div>`;
    const act = async (fn, busy) => { const b = busy; if (b) { b.disabled = true; b.textContent = 'Working…'; } try { await fn(); } catch (e) { alert(e.message); } render(el, { cls }); };
    el.querySelectorAll('.t1r-btn').forEach((b) => b.addEventListener('click', () => {
      const a = b.getAttribute('data-a');
      if (a === 'save') act(() => api('/api/admin/t1-report/settings', { hours: el.querySelector('.t1r-hours').value, slotHours: Number(el.querySelector('.t1r-slot').value), teamId: el.querySelector('.t1r-team').value }), b);
      else if (a === 'run') act(() => api('/api/admin/t1-report/run', {}), b);
      else if (a === 'postnow') {
        if (!window.confirm('Post the T1 ticket report to the T1 Google Chat space right now? This is outside the schedule and cannot be unsent.')) return;
        act(() => api('/api/admin/t1-report/post-now', { confirm: true }), b);
      }
      else if (a === 'enable') act(() => api('/api/admin/t1-report/settings', { enabled: !s.enabled }), b);
      else if (a === 'live') {
        if (!s.live && !window.confirm('Switch live posting on? From the next scheduled time, the report is posted to the T1 Google Chat space.')) return;
        act(() => api('/api/admin/t1-report/settings', s.live ? { live: false } : { live: true, confirm: true }), b);
      }
    }));
  }
  window.renderT1Report = render;
})();
