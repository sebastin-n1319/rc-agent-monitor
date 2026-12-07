/* Batch 469: "Next agent" panel. Shows today's count and open queue per agent and the last 50 picks the Desk helper asked for,
   with the eligible list it sent, the counts at that moment and the reason. Read only. */
(function () {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const B = () => window.BACKEND || '';
  const tm = (ms) => { try { return new Date(ms).toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit', second: '2-digit' }); } catch (e) { return ''; } };
  async function render(el, { cls = 'card' } = {}) {
    if (!el) return;
    el.innerHTML = `<div class="${cls} nxa"><div class="nxa-h"><b>Next agent</b><span class="nxa-sub">Loading…</span></div></div>`;
    let j; try { const r = await fetch(B() + '/api/admin/next-agent', { credentials: 'include' }); j = await r.json(); if (!r.ok || j.success === false) throw new Error(j.error || ('HTTP ' + r.status)); }
    catch (e) { el.innerHTML = `<div class="${cls} nxa"><div class="nxa-h"><b>Next agent</b><span class="nxa-sub">Could not load: ${esc(e.message)}</span></div></div>`; return; }
    const names = Object.fromEntries((j.rows || []).map((r) => [r.id, r.name]));
    const nm = (id) => esc(names[id] || id);
    const rows = (j.rows || []).map((r) => `<tr><td>${esc(r.name)}</td><td class="n">${r.count}${r.provisional ? ` <span class="nxa-sub">+${r.provisional} now</span>` : ''}</td><td class="n">${r.queue == null ? '?' : r.queue}</td><td class="n"><input class="nxa-pct" type="number" min="5" max="300" step="5" value="${Math.round(r.weight * 100)}" data-id="${esc(r.id)}" data-was="${Math.round(r.weight * 100)}" aria-label="Share of automatic tickets for ${esc(r.name)}"> %</td><td><button type="button" class="nxa-btn" data-a="share" data-id="${esc(r.id)}" hidden>Save</button> <span class="nxa-sub">${r.general ? '' : 'General No'}</span></td></tr>`).join('');
    const picks = (j.picks || []).map((p) => `<tr><td>${esc(tm(p.at))}</td><td>${esc(p.ticket || '')}</td><td>${p.agentId ? esc(p.name) : '<i>nobody</i>'}${p.dry ? ' <span class="nxa-sub">(dry)</span>' : ''}</td><td class="nxa-wrap">${(p.eligible || []).map((id) => `${nm(id)} ${p.counts && p.counts[id] != null ? p.counts[id] : ''}`).join(', ')}</td><td class="nxa-wrap">${esc(p.reason || '')}</td></tr>`).join('');
    const calls = (j.calls || []).map((c) => `<tr><td>${esc(tm(c.at))}</td><td>${esc(c.ticket || '')}</td><td><span class="nxa-pill ${c.status === 200 ? 'ok' : 'bad'}">${c.status}</span>${c.dry ? ' <span class="nxa-sub">(dry)</span>' : ''}</td><td>${esc(c.agent || '')}</td><td class="nxa-wrap">${esc(c.note || '')}${c.ms ? ` <span class="nxa-sub">${c.ms} ms</span>` : ''}</td></tr>`).join('');
    el.innerHTML = `<div class="${cls} nxa">
      <div class="nxa-h"><b>Next agent</b><span class="nxa-pill ${j.ready ? 'ok' : 'bad'}">${j.ready ? 'Ready' : 'Not ready'}</span>
        <span class="nxa-sub">${j.ready ? `Counts built ${esc(tm(j.builtAt))} CT, same as the AUTO column of the T1 report.` : esc(j.notReady || '')}${j.keySet ? '' : ' No key set yet: add NEXT_AGENT_KEY in the server environment.'}${j.error ? ' Problem: ' + esc(j.error) : ''}</span>
        <button type="button" class="nxa-btn" data-a="refresh">Refresh</button></div>
      <table class="nxa-t"><thead><tr><th>Agent</th><th class="n">Today</th><th class="n">Open</th><th class="n">Share</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="5">No counts yet.</td></tr>'}</tbody></table>
      <div class="nxa-sub" data-r="msg">Share: 100 is a normal share, 25 gets a quarter, 120 gets a fifth more. Saving writes the Share weight cell in the roster sheet; a change made in the sheet shows here within 10 minutes.</div>
      ${(j.shareLog || []).length ? `<div class="nxa-sub">Recent share changes: ${(j.shareLog || []).slice(0, 5).map((x) => `${esc(x.agent)} ${Math.round(x.from * 100)}% to ${Math.round(x.to * 100)}% by ${esc(x.by || 'unknown')} (${esc(tm(x.at))} CT)`).join('; ')}</div>` : ''}
      <div class="nxa-sub">Last 50 picks (newest first)</div>
      <div class="nxa-scroll"><table class="nxa-t"><thead><tr><th>Time CT</th><th>Ticket</th><th>Chosen</th><th>Eligible and counts</th><th>Why</th></tr></thead><tbody>${picks || '<tr><td colspan="5">No picks yet.</td></tr>'}</tbody></table></div>
      <div class="nxa-sub">Every call the helper made, including refused ones (200 answered, 401 wrong or missing key, 503 not ready or too slow)</div>
      <div class="nxa-scroll"><table class="nxa-t"><thead><tr><th>Time CT</th><th>Ticket</th><th>Status</th><th>Chosen</th><th>Note</th></tr></thead><tbody>${calls || '<tr><td colspan="5">No calls yet.</td></tr>'}</tbody></table></div></div>`;
    el.querySelectorAll('.nxa-pct').forEach((i) => i.addEventListener('input', () => { const b = el.querySelector(`[data-a="share"][data-id="${i.dataset.id}"]`); if (b) b.hidden = i.value === i.dataset.was; }));
    el.querySelectorAll('[data-a="share"]').forEach((b) => b.addEventListener('click', async () => {
      const i = el.querySelector(`.nxa-pct[data-id="${b.dataset.id}"]`), msg = el.querySelector('[data-r="msg"]'); b.disabled = true;
      try {
        const r = await fetch(B() + '/api/admin/next-agent/share', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: b.dataset.id, percent: i.value }) }); const x = await r.json();
        if (!r.ok || x.success === false) throw new Error(x.error || ('HTTP ' + r.status));
        render(el, { cls });
      } catch (e) { b.disabled = false; if (msg) msg.textContent = 'Not saved: ' + e.message; }
    }));
    el.querySelector('[data-a="refresh"]').addEventListener('click', () => render(el, { cls }));
  }
  window.renderNextAgent = render;
})();
