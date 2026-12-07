/**
 * Breaks v2 (Session 47). Sebastin's pick: "Personal coach" for agents,
 * "Live lanes" + "Day timeline" for admins.
 *
 * Pure view layer on top of the existing Break Bot plumbing in index.html:
 *   - data:    breakTrackerData (loadBreakTracker(), polled/refreshed there)
 *   - actions: sendBreakAction(action, btn, { skipReason }) (same server rules,
 *              Google Chat post, offline queue)
 *   - dates:   getBreakTrackerDate() / setBreakTrackerDate()
 * index.html calls window.renderBreaksV2() after every tracker load.
 */
(function () {
  'use strict';

  const TICK_MS = 1000;
  const DAY_TZ = 'America/Chicago'; // break days follow the Chicago day (Session 48)
  const MAX_AWAY = 2;
  const AWAY = new Set(['Break', 'BRB', 'Training / Coaching', 'QA Session AUX', 'Internal Calls', 'Away (scrin.io)']);
  const LANES = {
    'Logged In':           { key: 'live',  label: 'Logged in' },
    'Break':               { key: 'break', label: 'On break' },
    'BRB':                 { key: 'brb',   label: 'BRB' },
    'Training / Coaching': { key: 'aux',   label: 'Training' },
    'QA Session AUX':      { key: 'aux',   label: 'QA session' },
    'Internal Calls':      { key: 'aux',   label: 'Internal call' },
    'Away (scrin.io)':     { key: 'ssmlane', label: 'Away in scrin.io' },
    'Logged Out':          { key: 'off',   label: 'Logged out' },
  };
  // One tile per activity. `out` starts it, `in` ends it.
  const TILES = [
    { lane: 'Break',               out: 'BREAK_OUT',         in: 'BREAK_IN',         icon: '<svg class="nx-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path class="du" d="M5 10h11v3.5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M5 10h11v3.5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 11.5h1.2a2.3 2.3 0 0 1 0 4.6H16"/><path d="M8.5 3.5c-.9 1.1.9 2.1 0 3.2M12 3.5c-.9 1.1.9 2.1 0 3.2"/></svg>', title: 'Break' },
    { lane: 'BRB',                 out: 'BRB_OUT',           in: 'BRB_IN',           icon: '<svg class="nx-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle class="du" cx="12" cy="13" r="7.5"/><circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 1.5M10 2.5h4M18.5 6l1.2-1.2"/></svg>', title: 'BRB' },
    { lane: 'Training / Coaching', out: 'TRAINING_OUT',      in: 'TRAINING_IN',      icon: '<svg class="nx-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path class="du" d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5v4c1.5 1.6 3.4 2.5 5.5 2.5s4-.9 5.5-2.5v-4M21.5 9.5v5"/></svg>', title: 'Training' },
    { lane: 'QA Session AUX',      out: 'QA_SESSION_OUT',    in: 'QA_SESSION_IN',    icon: '<svg class="nx-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path class="du" d="M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6z"/><path d="M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>', title: 'QA session' },
    { lane: 'Internal Calls',      out: 'INTERNAL_CALL_OUT', in: 'INTERNAL_CALL_IN', icon: '<svg class="nx-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path class="du" d="M5.5 4h3l1.8 4.6-2.3 1.4a10.6 10.6 0 0 0 5.9 5.9l1.4-2.3 4.6 1.8v3a1.8 1.8 0 0 1-1.9 1.8A15.2 15.2 0 0 1 3.7 5.9 1.8 1.8 0 0 1 5.5 4z"/><path d="M5.5 4h3l1.8 4.6-2.3 1.4a10.6 10.6 0 0 0 5.9 5.9l1.4-2.3 4.6 1.8v3a1.8 1.8 0 0 1-1.9 1.8A15.2 15.2 0 0 1 3.7 5.9 1.8 1.8 0 0 1 5.5 4z"/><path d="M14.5 4.5h5v5M19.5 4.5 14 10"/></svg>', title: 'Internal call' },
  ];

  let limits = { breakDay: 60, brbDay: 20, brbSingle: 10 };
  let limitsLoaded = false;
  let monitored = null;          // [{email,name}]
  let history = null, historyFor = '', historyAt = 0;
  let tick = null;
  let inFlight = false;
  let plans = null;            // email -> { start_ist, minutes }
  let planEditor = false;

  const $ = (sel, root) => (root || document).querySelector(sel);
  function e(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function g(name, fb) {
    try {
      switch (name) {
        case 'data': return typeof breakTrackerData !== 'undefined' ? breakTrackerData : fb;
        case 'email': return typeof currentEmail !== 'undefined' ? currentEmail : fb;
        case 'user': return typeof currentUser !== 'undefined' ? currentUser : fb;
        case 'role': return typeof currentRole !== 'undefined' ? currentRole : fb;
        case 'view': return typeof currentViewMode !== 'undefined' ? currentViewMode : fb;
        case 'tz': return typeof currentTZ !== 'undefined' ? currentTZ : fb;
        default: return fb;
      }
    } catch (err) { return fb; }
  }
  function parseTs(ts) {
    if (!ts) return null;
    const s = String(ts);
    const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s) ? s.replace(' ', 'T') + 'Z' : s;
    const ms = Date.parse(iso);
    return Number.isNaN(ms) ? null : ms;
  }
  function clock(sec) {
    if (sec == null || !(sec >= 0)) return '--:--';
    sec = Math.floor(sec);
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s).padStart(2, '0');
  }
  function mins(sec) { return Math.round((sec || 0) / 60); }
  function dur(sec) {
    const m = mins(sec);
    return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
  }
  function tzName() { try { return typeof activeTimeZone === 'function' ? activeTimeZone() : 'America/Chicago'; } catch (err) { return 'America/Chicago'; } }
  function timeOf(ms) {
    if (!ms) return '-';
    return new Date(ms).toLocaleTimeString('en-US', { timeZone: tzName(), hour: 'numeric', minute: '2-digit' });
  }
  function dayLabel() { try { const d = getBreakTrackerDate(); return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }); } catch (err) { return 'that day'; } }
  function isToday() { try { return !(typeof breakHistoryMode === 'function' && breakHistoryMode()); } catch (err) { return true; } }
  function wingOf(email) {
    if (typeof window.aditWingOf === 'function') return window.aditWingOf(email);
    return 'call';
  }

  // Live seconds for a lane, counting the stretch still running.
  function laneSecs(row, lane, key) {
    if (!row) return 0;
    let secs = row[key] || 0;
    if (row.currentStatus === lane && isToday()) {
      const since = parseTs(row.since);
      if (since) secs = Math.max(secs, (secs - (row.currentLaneSeconds || 0)) + (Date.now() - since) / 1000);
    }
    return secs;
  }
  function laneCount(row, lane) {
    let n = 0, prev = null;
    const evs = ((row && row.events) || []).slice().reverse();
    for (const ev of evs) { if (ev.currentStatus === lane && prev !== lane) n++; prev = ev.currentStatus; }
    return n;
  }
  function overFlags(row) {
    const f = [];
    const b = laneSecs(row, 'Break', 'breakSeconds'), r = laneSecs(row, 'BRB', 'brbSeconds');
    if (mins(b) > limits.breakDay) f.push(`Break ${mins(b)}m of ${limits.breakDay}m`);
    if (mins(r) > limits.brbDay) f.push(`BRB ${mins(r)}m of ${limits.brbDay}m`);
    if (row && row.currentStatus === 'BRB') {
      const since = parseTs(row.since);
      if (since && (Date.now() - since) / 60000 > limits.brbSingle) f.push(`BRB over ${limits.brbSingle}m`);
    }
    return f;
  }

  async function loadLimits() {
    if (limitsLoaded) return;
    limitsLoaded = true;
    try {
      const j = await fetch('/api/break-thresholds', { credentials: 'include' }).then(r => r.json());
      for (const t of (j && j.data) || []) {
        if (t.aux_type === 'BREAK' && t.daily_limit_minutes) limits.breakDay = t.daily_limit_minutes;
        if (t.aux_type === 'BRB' && t.single_limit_minutes) limits.brbSingle = t.single_limit_minutes;
        if (t.aux_type === 'BRB' && t.daily_limit_minutes) limits.brbDay = t.daily_limit_minutes;
      }
      render(true);
    } catch (err) { /* defaults stay */ }
  }
  async function loadPlans(force) {
    if (plans && !force) return;
    plans = plans || {};
    try {
      const j = await fetch('/api/break-plan', { credentials: 'include' }).then(r => r.json());
      if (j && j.success) { plans = {}; for (const p of j.data || []) plans[String(p.email).toLowerCase()] = p; render(true); }
    } catch (err) { /* no plan */ }
  }
  function planFor(email) { return plans && plans[String(email || '').toLowerCase()] || null; }
  // Planned slot as a timestamp on the selected Chicago day. The team works
  // IST evenings, so a plan before noon IST belongs to the next IST date.
  function planTs(plan) {
    if (!plan) return null;
    let d = null; try { d = getBreakTrackerDate(); } catch (err) { d = null; }
    if (!d) return null;
    const hh = parseInt(plan.start_ist, 10);
    const istDate = hh < 12 ? new Date(Date.parse(d + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10) : d;
    const ms = Date.parse(`${istDate}T${plan.start_ist}:00+05:30`);
    return Number.isNaN(ms) ? null : ms;
  }
  function planLabel(plan) {
    if (!plan) return '';
    const [h, m] = plan.start_ist.split(':').map(Number);
    const ampm = h >= 12 ? 'PM' : 'AM';
    return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${ampm} IST · ${plan.minutes}m`;
  }

  // Batch 163: live phone state (Call Wing) and open chats (Chat Wing) for the board, every 20 seconds.
  let liveNow = null, liveAt = 0;
  async function loadLiveNow() {
    loadFloorExtras(); // Batch 348: past days load their own day numbers too
    if (Date.now() - liveAt < 15000) return;
    liveAt = Date.now();
    try {
      const j = await fetch('/api/live-floor/now', { credentials: 'include' }).then(r => r.json());
      if (j && j.success) { liveNow = j; render(); }
    } catch (err) { /* the line just stays hidden */ }
  }
  // Batch 237: RC, Desk and Chat status dots and the day's RC available / unavailable and scrin.io tracked time on each
  // card; the card opens a panel with everything about the person's day.
  let presNow = null, presAt = 0, dayNow = null, dayAt = 0;
  async function loadFloorExtras() {
    const now = Date.now();
    if (now - presAt >= 30000) { presAt = now; fetch('/api/live-floor/presence', { credentials: 'include' }).then(r => r.json()).then(j => { if (j && j.success) { presNow = j; render(); } }).catch(() => {}); }
    // Batch 348: the day's RC and scrin.io numbers follow the date picked on the board (they always showed today before)
    let want = ''; try { want = getBreakTrackerDate(); } catch (err) { want = ''; }
    if (now - dayAt >= 90000 || (dayNow && want && dayNow.date !== want && dayNow._asked !== want)) { dayAt = now; const asked = want; fetch('/api/live-floor/day' + (asked ? '?date=' + encodeURIComponent(asked) : ''), { credentials: 'include' }).then(r => r.json()).then(j => { if (j && j.success) { j._asked = asked; dayNow = j; render(); } }).catch(() => {}); }
  }
  const presOf = (email) => (presNow && presNow.data && presNow.data[String(email || '').toLowerCase()]) || null;
  const dayOf = (email) => (dayNow && dayNow.data && dayNow.data[String(email || '').toLowerCase()]) || null;
  const TOOLS = [['rc', 'RC'], ['desk', 'Desk'], ['chat', 'Chat']];
  function toolDots(r) {
    const p = presOf(r.email); if (!p || r.currentStatus === 'Logged Out') return '';
    return `<div class="bx-tools" role="list" aria-label="Tools">${TOOLS.map(([k, n]) => { const x = p[k] || {}, st = x.state === 'on' ? 'on' : x.state === 'off' ? 'off' : 'na';
      return `<span class="bx-tool bx-tool-${st}" role="listitem" title="${e(n + ': ' + (x.label || (st === 'on' ? 'online' : st === 'off' ? 'offline' : 'unknown')))}"><i aria-hidden="true"></i>${n}</span>`; }).join('')}</div>`;
  }
  function dayMini(r) {
    const d = dayOf(r.email); if (!d) return '';
    const rc = d.rc && d.rc.started ? d.rc : null;
    if (!rc && d.scrinSec == null) return '';
    return `<div class="bx-sub bx-daymini">Avail <b class="bx-mono">${rc ? dur(rc.availSec) : '-'}</b> · Unavail <b class="bx-mono">${rc ? dur(rc.unavailSec) : '-'}</b>${dayNow.scrinOn ? ` · scrin.io <b class="bx-mono">${d.scrinSec == null ? '-' : dur(d.scrinSec)}</b>` : ''}</div>`;
  }
  function closeAgentPanel() { const o = document.getElementById('bx-agent-pop'); if (o) { o.remove(); if (closeAgentPanel.back) try { closeAgentPanel.back.focus(); } catch (err) { /* gone */ } } }
  function openAgentPanel(email, from) {
    closeAgentPanel(); closeAgentPanel.back = from || null;
    const r = teamRows().find(x => String(x.email || '').toLowerCase() === String(email).toLowerCase()); if (!r) return;
    const p = presOf(email) || {}, d = dayOf(email) || {}, lv = liveNow && liveNow.data ? liveNow.data[String(email).toLowerCase()] || {} : {}, sc = scrinOf(email);
    const since = parseTs(r.since), rc = d.rc && d.rc.started ? d.rc : null;
    const row = (k, v, sub) => `<div class="bx-pop-row"><span>${k}</span><b>${v}</b>${sub ? `<em>${sub}</em>` : ''}</div>`;
    const tool = (k) => { const x = p[k] || {}; const st = x.state === 'on' ? 'Online' : x.state === 'off' ? 'Offline' : 'Unknown'; return `<span class="bx-tool bx-tool-${x.state === 'on' ? 'on' : x.state === 'off' ? 'off' : 'na'}"><i aria-hidden="true"></i>${st}</span>`; };
    const flags = overFlags(r);
    const html = `<div class="bx-pop" role="dialog" aria-modal="true" aria-labelledby="bx-pop-t">
      <div class="bx-row bx-between"><h3 id="bx-pop-t">${e(r.username || r.email)}</h3><button class="bx-btn bx-btn-s" data-bx-pop-close aria-label="Close">Close</button></div>
      <div class="bx-sub">${wingOf(r.email) === 'chat' ? 'Chat' : 'Call'} wing · ${e((LANES[r.currentStatus] || {}).label || r.currentStatus || '')}${isToday() && since && r.currentStatus !== 'Logged Out' ? ' since ' + e(timeOf(since)) : ''}</div>
      ${flags.length ? `<div class="bx-over-line">⚠ ${flags.map(e).join(' · ')}</div>` : ''}
      <h4>${isToday() ? 'Today' : e(dayLabel())}</h4>
      ${row('RC available', rc ? dur(rc.availSec) : '-', rc ? '' : 'starts at the first Take all calls')}
      ${row('RC unavailable', rc ? dur(rc.unavailSec) : '-')}
      ${row('Desk available', d.desk ? dur(d.desk.availSec) : '-', d.desk ? 'counted from ' + e(timeOf(d.desk.since)) : 'counting starts at the next Desk read')}
      ${row('Desk unavailable', d.desk ? dur(d.desk.unavailSec) : '-')}
      ${dayNow && dayNow.scrinOn ? row('scrin.io tracked', d.scrinSec == null ? '-' : dur(d.scrinSec)) : ''}
      ${row('Breaks', `${laneCount(r, 'Break')} (${dur(laneSecs(r, 'Break', 'breakSeconds'))})`)}
      ${row('BRB', `${laneCount(r, 'BRB')} (${dur(laneSecs(r, 'BRB', 'brbSeconds'))})`)}
      ${laneSecs(r, 'Away (scrin.io)', 'ssmAwaySeconds') >= 60 ? row('Away in scrin.io', dur(laneSecs(r, 'Away (scrin.io)', 'ssmAwaySeconds'))) : ''}
      <h4>Right now${isToday() ? '' : ' (live, not ' + e(dayLabel()) + ')'}</h4>
      ${row('RingCentral', tool('rc'), e((p.rc || {}).label || ''))}
      ${row('Zoho Desk', tool('desk'), e((p.desk || {}).label || ''))}
      ${row('SalesIQ chat', tool('chat'), e((p.chat || {}).label || ''))}
      ${row('Desk availability', tool('avail'), e((p.avail || {}).label || ''))}
      ${sc ? row('scrin.io', e(sc.status === 'online' ? 'Tracking' : sc.status === 'away' ? 'Idle' : 'Not tracking'), sc.lastActive ? 'last active ' + e(timeOf(Date.parse(sc.lastActive))) : '') : ''}
      ${lv.onCall ? row('Phone', 'On a call', e(lv.direction || '')) : ''}
      ${lv.activeChats ? row('Open chats', String(lv.activeChats)) : ''}
      ${g('role', '') === 'admin' && isToday() && r.currentStatus !== 'Logged Out' ? `<h4>Log out</h4>
      <div class="bx-lo">
        <p class="bx-sub">Ends ${e(String(r.username || '').split(' ')[0] || 'their')}'s shift now, the same as their own End shift. A break or BRB they are on is closed first. The break log and the Google Chat post show who logged them out and why.</p>
        <label class="bx-sub" for="bx-lo-reason">Reason</label>
        <textarea id="bx-lo-reason" class="bx-lo-in" rows="2" maxlength="300" placeholder="For example: forgot to end shift, left at 5:00 PM"></textarea>
        <div class="bx-row bx-lo-act"><button type="button" class="bx-btn bx-btn-danger" data-bx-logout="${e(r.email)}">Log out ${e(String(r.username || r.email).split(' ')[0])}</button><span class="bx-sub" data-bx-lo-msg role="status"></span></div>
      </div>` : ''}
    </div>`;
    const o = document.createElement('div'); o.id = 'bx-agent-pop'; o.className = 'bx-root bx-pop-wrap'; o.innerHTML = html;
    document.body.appendChild(o);
    const btn = o.querySelector('[data-bx-pop-close]'); if (btn) btn.focus();
  }
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && document.getElementById('bx-agent-pop')) { closeAgentPanel(); return; }
    const c = ev.target && ev.target.closest && ev.target.closest('[data-bx-agent]');
    if (c && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); openAgentPanel(c.getAttribute('data-bx-agent'), c); }
  });
  function liveLine(r) {
    if (!liveNow || !liveNow.data || r.currentStatus === 'Logged Out') return '';
    const x = liveNow.data[String(r.email || '').toLowerCase()];
    if (!x) return '';
    if (wingOf(r.email) === 'chat') {
      const n = x.activeChats || 0;
      return `<div class="bx-live ${n ? 'bx-live-chat' : 'bx-live-idle'}"><i aria-hidden="true"></i>${liveNow.chatsError && !n ? 'Open chats unavailable' : n ? `${n} open chat${n === 1 ? '' : 's'}` : 'No open chats'}</div>`;
    }
    if (x.onCall) {
      const since = x.callStartTime ? parseTs(x.callStartTime) : null;
      const dir = x.direction ? String(x.direction).replace(/^\w/, c => c.toUpperCase()) : '';
      return `<div class="bx-live bx-live-call"><i aria-hidden="true"></i>${x.ringing ? 'Ringing' : 'On a call'}${dir ? ' · ' + e(dir) : ''}${since ? ` · <span class="bx-mono" data-bx-since="${since}">${clock((Date.now() - since) / 1000)}</span>` : ''}</div>`;
    }
    return `<div class="bx-live bx-live-idle"><i aria-hidden="true"></i>Not on a call${x.status ? ' · ' + e(x.status) : ''}</div>`;
  }

  async function loadMonitored() {
    if (monitored) return;
    monitored = [];
    try {
      const j = await fetch('/api/agents', { credentials: 'include' }).then(r => r.json());
      monitored = ((j && j.data) || []).map(a => ({ email: String(a.email || '').toLowerCase(), name: a.name }));
      render(true);
    } catch (err) { /* show everyone */ }
  }
  async function loadHistory() {
    const email = String(g('email', '') || '').toLowerCase();
    if (!email) return;
    if (historyFor === email && Date.now() - historyAt < 5 * 60000) return;
    historyFor = email; historyAt = Date.now();
    try {
      const j = await fetch(`/api/break-history?days=7&tz=${encodeURIComponent(DAY_TZ)}`, { credentials: 'include' }).then(r => r.json());
      if (j && j.success) { history = j.days; render(true); }
    } catch (err) { /* week chart stays empty */ }
  }

  function teamRows() {
    const d = g('data', {}) || {};
    let rows = (d.tracker || []).filter(r => r.role !== 'admin' || AWAY.has(r.currentStatus) || r.currentStatus === 'Logged In');
    if (monitored && monitored.length) {
      const set = new Set(monitored.map(m => m.email));
      rows = rows.filter(r => set.has(String(r.email || '').toLowerCase()));
    }
    return rows;
  }
  function pill(row) {
    const lane = LANES[row.currentStatus] || LANES['Logged Out'];
    const over = overFlags(row).length;
    return `<span class="bx-pill bx-${over ? 'over' : lane.key}"><span class="bx-dot"></span>${e(lane.label)}${over ? ' · over' : ''}</span>`;
  }

  /* ───────────────────────── Agent view (Personal coach) ───────────────────────── */
  function ring(usedSec, limitMin, color, label) {
    const used = mins(usedSec), pct = Math.min(1, used / Math.max(1, limitMin));
    const over = used > limitMin;
    const left = Math.max(0, limitMin - used);
    return `<div class="bx-ring-row">
      <div class="bx-ring" style="--p:${(pct * 360).toFixed(1)}deg;--c:${over ? 'var(--bx-red)' : color}" role="img" aria-label="${e(label)}: ${used} of ${limitMin} minutes used">
        <div><b class="bx-mono">${over ? '+' + (used - limitMin) : left}m</b><span>${over ? 'over' : 'left'}</span></div>
      </div>
      <div><div class="bx-strong">${e(label)}</div><div class="bx-sub">${used}m used of ${limitMin}m today</div></div>
    </div>`;
  }

  function weekChart() {
    const days = history || [];
    if (!days.length) return '<div class="bx-sub">Loading your week…</div>';
    const max = Math.max(limits.breakDay + limits.brbDay, ...days.map(d => mins(d.breakSeconds) + mins(d.brbSeconds)), 1);
    const H = 110;
    return `<div class="bx-week" role="img" aria-label="Break and BRB minutes for the last 7 days">
      ${days.map(d => {
        const b = mins(d.breakSeconds), r = mins(d.brbSeconds);
        const over = b > limits.breakDay || r > limits.brbDay;
        const wd = new Date(d.date + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
        return `<div class="bx-wcol" title="${e(wd)}: break ${b}m (${d.breakCount}), BRB ${r}m (${d.brbCount})">
          <div class="bx-wbar"><i style="height:${Math.round(r / max * H)}px;background:var(--bx-orange)"></i><i style="height:${Math.round(b / max * H)}px;background:${over ? 'var(--bx-red)' : 'var(--bx-yellow)'}"></i></div>
          <span class="bx-mono">${b + r}m</span><span>${e(wd)}</span></div>`;
      }).join('')}
    </div>
    <div class="bx-legend"><span><i style="background:var(--bx-yellow)"></i>Break</span><span><i style="background:var(--bx-orange)"></i>BRB</span><span><i style="background:var(--bx-red)"></i>Over limit</span></div>`;
  }

  // Batch 213: scrin.io tracking next to each person (online = tracking and active)
  function scrinOf(email) { return liveNow && liveNow.scrinOn && liveNow.data ? ((liveNow.data[String(email || '').toLowerCase()] || {}).scrin || null) : null; }
  function scrinBadge(r) {
    if (!isToday() || !liveNow || !liveNow.scrinOn || !r || r.currentStatus === 'Logged Out') return '';
    const x = scrinOf(r.email);
    if (!x) return '';
    const k = x.status === 'online' ? 'on' : x.status === 'away' ? 'idle' : 'off';
    const word = k === 'on' ? 'Tracking' : k === 'idle' ? 'Idle' : 'Not tracking';
    return `<span class="bx-ssm bx-ssm-${k}" title="scrin.io: ${e(x.status)}${x.lastActive ? ', last active ' + e(timeOf(Date.parse(x.lastActive))) : ''}"><i aria-hidden="true"></i>scrin.io ${word}</span>`;
  }

  function teamHTML(team) {
    const myEmail = String(g('email', '') || '').toLowerCase();
    const order = { 'Break': 0, 'BRB': 1, 'Training / Coaching': 2, 'QA Session AUX': 2, 'Internal Calls': 2, 'Away (scrin.io)': 0, 'Logged In': 3, 'Logged Out': 4 };
    const wingBlock = (w, title) => {
      const list = team.filter(r => wingOf(r.email) === w).sort((a, b) => (order[a.currentStatus] ?? 5) - (order[b.currentStatus] ?? 5) || String(a.username).localeCompare(String(b.username)));
      if (!list.length) return '';
      const away = list.filter(r => r.currentStatus === 'Break' || r.currentStatus === 'BRB').length;
      return `<div class="bx-team-wing">
        <div class="bx-row bx-between"><div class="bx-strong">${title}</div><span class="bx-pill ${away > MAX_AWAY ? 'bx-over' : 'bx-off'}">${away} away now</span></div>
        <div class="bx-team-list">${list.map(r => {
          const lane = LANES[r.currentStatus] || LANES['Logged Out'];
          const since = parseTs(r.since);
          const live = isToday() && since && r.currentStatus !== 'Logged Out';
          const plan = planFor(r.email);
          const isMe = String(r.email).toLowerCase() === myEmail;
          return `<div class="bx-team-row${isMe ? ' bx-team-me' : ''}">
            <div class="bx-team-name"><b>${e(r.username || r.email)}${isMe ? ' <span class="bx-you">You</span>' : ''}</b><span class="bx-sub">${plan ? 'Break plan ' + e(planLabel(plan)) : 'No break plan'}</span>${scrinBadge(r)}</div>
            <span class="bx-pill bx-${lane.key}"><span class="bx-dot"></span>${e(lane.label)}</span>
            <span class="bx-mono bx-team-t" data-bx-since="${live ? since : ''}">${live ? clock((Date.now() - since) / 1000) : '-'}</span>
          </div>`;
        }).join('')}</div>
      </div>`;
    };
    return `<section class="bx-card bx-pad bx-team" aria-label="Team status">
      <div class="bx-row bx-between" style="margin-bottom:10px"><div class="bx-strong">Team right now</div><div class="bx-sub">Plan your break when fewer teammates are away.</div></div>
      <div class="bx-team-grid">${wingBlock('call', 'Call Wing')}${wingBlock('chat', 'Chat Wing')}</div>
    </section>`;
  }

  function agentHTML() {
    const me = typeof getSelfBreakRow === 'function' ? getSelfBreakRow() : null;
    const status = (me && me.currentStatus) || 'Logged Out';
    const lane = LANES[status] || LANES['Logged Out'];
    const since = me ? parseTs(me.since) : null;
    const today = isToday();
    const first = String(g('user', '') || '').split(' ')[0] || 'there';
    const breakSec = laneSecs(me, 'Break', 'breakSeconds'), brbSec = laneSecs(me, 'BRB', 'brbSeconds');
    const flags = me ? overFlags(me) : [];
    const ssmSec = laneSecs(me, 'Away (scrin.io)', 'ssmAwaySeconds');
    const myScrin = me ? scrinOf(me.email) : null;
    const myLive = me && liveNow && liveNow.data ? liveNow.data[String(me.email || '').toLowerCase()] || {} : {};
    let ssmNote = '';
    if (today && status === 'Away (scrin.io)') {
      ssmNote = `<div class="bx-alert bx-ssm-alert" role="status">scrin.io shows you ${myScrin ? e(myScrin.status) : 'away'}, so the tool moved you to Away (scrin.io). Start or resume tracking in scrin.io and you are moved back to Logged In automatically within a minute. <button class="bx-btn bx-btn-s" data-bx-action="SSM_AWAY_IN">I am back</button></div>`;
    } else if (today && status === 'Logged In' && myScrin && myScrin.status !== 'online' && !myLive.onCall && !(myLive.activeChats > 0)) {
      ssmNote = `<div class="bx-alert bx-ssm-warn" role="status">scrin.io shows you ${e(myScrin.status === 'away' ? 'idle' : 'not tracking')}. Start tracking in scrin.io, or you will be moved to Away (scrin.io) after 2 minutes.</div>`;
    }

    let tiles;
    if (!today) {
      tiles = `<div class="bx-note">You are looking at a past day. <button class="bx-link" data-bx-today>Back to today</button> to take a break.</div>`;
    } else if (status === 'Logged Out') {
      tiles = `<button class="bx-cta" data-bx-action="LOGGED_IN"><span>▶</span> Start my shift</button>`;
    } else {
      tiles = `<div class="bx-tiles">${TILES.map(t => {
        const active = status === t.lane;
        const sub = t.lane === 'Break' ? `${Math.max(0, limits.breakDay - mins(breakSec))}m left today`
          : t.lane === 'BRB' ? `${Math.max(0, limits.brbDay - mins(brbSec))}m left · max ${limits.brbSingle}m each`
          : t.lane === 'Internal Calls' ? 'Needs a short reason' : 'AUX';
        return `<button class="bx-tile${active ? ' bx-tile-on' : ''}" data-bx-action="${active ? t.in : t.out}" aria-pressed="${active}">
          <span class="bx-tile-ico" aria-hidden="true">${t.icon}</span>
          <b>${active ? 'End ' + e(t.title.toLowerCase()) : e(t.title)}</b>
          <span>${active ? 'Tap when you are back' : e(sub)}</span>
        </button>`;
      }).join('')}
        <button class="bx-tile bx-tile-out" data-bx-action="LOGGED_OUT"><span class="bx-tile-ico" aria-hidden="true"><svg class="nx-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path class="du" d="M5 4h9v16H5z"/><path d="M5 4h9v16H5zM14 12h7M18 9l3 3-3 3"/><circle cx="11" cy="12" r=".6"/></svg></span><b>End shift</b><span>Log out for the day</span></button>
      </div>`;
    }

    const team = teamRows();
    const myWing = wingOf(g('email', ''));
    const wingAway = team.filter(r => wingOf(r.email) === myWing && (r.currentStatus === 'Break' || r.currentStatus === 'BRB') && String(r.email).toLowerCase() !== String(g('email', '')).toLowerCase());
    const tip = wingAway.length
      ? `${wingAway.length} teammate${wingAway.length > 1 ? 's' : ''} from your wing ${wingAway.length > 1 ? 'are' : 'is'} away right now (${wingAway.map(r => e(String(r.username || '').split(' ')[0])).join(', ')}). Try to stagger your break.`
      : 'Nobody from your wing is on a break right now.';

    const log = ((me && me.events) || []).filter(ev => ev.eventType !== 'system').slice(0, 12);
    const myPlan = planFor(g('email', ''));
    const myPlanTs = planTs(myPlan);
    const planLine = myPlan
      ? `Your planned break: <b>${e(planLabel(myPlan))}</b>${myPlanTs && myPlanTs > Date.now() && today ? ` (in ${dur((myPlanTs - Date.now()) / 1000)})` : ''}.`
      : 'No planned break time set for you yet.';

    return `<div class="bx-wrap">
      <div class="bx-head">
        <div><h2 class="bx-h1">Hi ${e(first)}</h2><div class="bx-sub">Your breaks today. One tap to start, one tap to end. Every tap posts to Google Chat.</div></div>
        ${dateBar()}
      </div>
      ${flags.length ? `<div class="bx-alert" role="alert">⚠ ${flags.map(e).join(' · ')}</div>` : ''}
      ${ssmNote}
      <div class="bx-hero">
        <section class="bx-card bx-state bx-state-${lane.key}" aria-label="Your status">
          <div class="bx-row bx-between"><span class="bx-row" style="gap:8px"><span class="bx-pill bx-${lane.key}"><span class="bx-dot"></span>${e(lane.label)}</span>${scrinBadge(me)}</span><span class="bx-sub">${since ? 'since ' + e(timeOf(since)) : ''}</span></div>
          <div class="bx-timer bx-mono" data-bx-since="${today && since ? since : ''}">${today && since ? clock((Date.now() - since) / 1000) : '--:--'}</div>
          ${tiles}
          <div class="bx-sub bx-tip">${planLine} ${tip}</div>
        </section>
        <section class="bx-card bx-pad" aria-label="Today's budget">
          <div class="bx-strong">Today's budget</div>
          <div class="bx-rings">${ring(breakSec, limits.breakDay, 'var(--bx-yellow)', 'Break')}${ring(brbSec, limits.brbDay, 'var(--bx-orange)', 'BRB')}</div>
          ${ssmSec >= 60 ? `<div class="bx-sub bx-ssm-today">Away in scrin.io today: <b class="bx-mono">${dur(ssmSec)}</b> (not counted as available)</div>` : ''}
          <div class="bx-strong" style="margin-top:18px">This week</div>
          ${weekChart()}
        </section>
      </div>
      ${teamHTML(team)}
      ${window.RegUI ? window.RegUI.agentBar() : ''}
      <section class="bx-card" aria-label="Today's log">
        <div class="bx-pad bx-strong" style="padding-bottom:0">Today's log</div>
        ${log.length ? `<div class="bx-scroll"><table class="bx-table"><thead><tr><th>Time</th><th>What</th><th>Duration</th><th>Note</th></tr></thead><tbody>
          ${log.map(ev => `<tr><td class="bx-mono">${e(timeOf(parseTs(ev.createdAt)))}</td><td>${e(ev.actionLabel || ev.action)}</td><td class="bx-mono">${ev.linkedDurationSeconds ? dur(ev.linkedDurationSeconds) : '-'}</td><td class="bx-sub">${e(ev.note || '-')}</td></tr>`).join('')}
        </tbody></table></div>` : '<div class="bx-pad bx-sub">Nothing logged yet today.</div>'}
      </section>
    </div>`;
  }

  /* ───────────────────────── Admin view (Lanes + Timeline) ───────────────────────── */
  function dateBar() {
    let d = '';
    try { d = getBreakTrackerDate(); } catch (err) { d = ''; }
    return `<div class="bx-row bx-datebar">
      <button class="bx-btn" data-bx-shift="-1" aria-label="Previous day"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>
      <input class="bx-date" type="date" value="${e(d)}" max="${e(typeof breakTodayStr === 'function' ? breakTodayStr() : '')}" aria-label="Date">
      <button class="bx-btn" data-bx-shift="1" aria-label="Next day" ${isToday() ? 'disabled' : ''}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
      ${isToday() ? '<span class="bx-pill bx-live"><span class="bx-dot"></span>Live</span>' : '<button class="bx-btn" data-bx-today>Today</button>'}
    </div>`;
  }

  function segmentsFor(row, dayStart, dayEnd) {
    const evs = ((row && row.events) || []).slice().reverse();
    const segs = [];
    let cur = null, start = null;
    for (const ev of evs) {
      const t = parseTs(ev.createdAt);
      if (t == null) continue;
      if (cur && AWAY.has(cur) && start != null) segs.push({ lane: cur, from: start, to: t });
      cur = ev.currentStatus; start = t;
    }
    if (cur && AWAY.has(cur) && start != null) segs.push({ lane: cur, from: start, to: Math.min(Date.now(), dayEnd), open: true });
    return segs.filter(s => s.to > dayStart && s.from < dayEnd);
  }

  function planEditorHTML() {
    const people = (monitored && monitored.length ? monitored : teamRows().map(r => ({ email: String(r.email).toLowerCase(), name: r.username })))
      .slice().sort((a, b) => wingOf(a.email).localeCompare(wingOf(b.email)) || String(a.name).localeCompare(String(b.name)));
    // Overlap check per wing: more than MAX_AWAY planned at the same minute.
    const clashes = new Set();
    for (const w of ['call', 'chat']) {
      const ps = people.filter(p => wingOf(p.email) === w).map(p => ({ p, plan: planFor(p.email) })).filter(x => x.plan);
      const toMin = s => { const [h, m] = s.split(':').map(Number); return ((h < 12 ? h + 24 : h) * 60) + m; };
      // Count people away at each minute; flag anyone whose slot covers a
      // minute where more than MAX_AWAY are planned at once.
      const at = new Map();
      for (const a of ps) { const st = toMin(a.plan.start_ist); for (let m = st; m < st + a.plan.minutes; m++) at.set(m, (at.get(m) || 0) + 1); }
      for (const a of ps) { const st = toMin(a.plan.start_ist); for (let m = st; m < st + a.plan.minutes; m++) if (at.get(m) > MAX_AWAY) { clashes.add(a.p.email); break; } }
    }
    return `<section class="bx-card bx-pad bx-plan-editor" aria-label="Break plan">
      <div class="bx-row bx-between"><div><div class="bx-strong">Break plan</div><div class="bx-sub">Set each agent's usual break start (IST) and length. Agents see their slot and everyone else's so breaks stay staggered. Red rows mean more than ${MAX_AWAY} people from one wing overlap.</div></div>
      <button class="bx-btn bx-btn-primary" data-bx-plan-save>Save plan</button></div>
      <div class="bx-plan-grid">
        ${people.map(p => { const pl = planFor(p.email) || {}; return `<div class="bx-plan-row${clashes.has(p.email) ? ' bx-plan-clash' : ''}" data-email="${e(p.email)}">
          <div><b>${e(p.name || p.email)}</b><div class="bx-sub">${wingOf(p.email) === 'chat' ? 'Chat' : 'Call'} wing</div></div>
          <input type="time" class="bx-date" data-plan-start value="${e(pl.start_ist || '')}" aria-label="Planned break start for ${e(p.name || p.email)} (IST)">
          <select class="bx-date" data-plan-min aria-label="Break length">${[15, 30, 45, 60].map(m => `<option value="${m}" ${Number(pl.minutes || 60) === m ? 'selected' : ''}>${m}m</option>`).join('')}</select>
        </div>`; }).join('')}
      </div>
    </section>`;
  }

  function adminHTML() {
    const rows = teamRows();
    const d = g('data', {}) || {};
    const byLane = { live: [], break: [], away: [], ssm: [], off: [] };
    for (const r of rows) {
      if (r.currentStatus === 'Away (scrin.io)') { byLane.ssm.push(r); continue; }
      const k = (LANES[r.currentStatus] || LANES['Logged Out']).key;
      (k === 'brb' || k === 'aux' ? byLane.away : byLane[k] || byLane.off).push(r);
    }
    const notTracking = isToday() ? rows.filter(r => { const x = scrinOf(r.email), lv = liveNow && liveNow.data ? liveNow.data[String(r.email || '').toLowerCase()] || {} : {}; return r.currentStatus === 'Logged In' && x && x.status !== 'online' && !lv.onCall && !(lv.activeChats > 0); }) : [];
    const teamSsm = rows.reduce((a, r) => a + laneSecs(r, 'Away (scrin.io)', 'ssmAwaySeconds'), 0);
    const overRows = rows.filter(r => overFlags(r).length);
    const teamBreak = rows.reduce((a, r) => a + laneSecs(r, 'Break', 'breakSeconds') + laneSecs(r, 'BRB', 'brbSeconds'), 0);
    const kpi = (l, v, sub) => `<div class="bx-card bx-kpi"><div class="bx-kpi-l">${l}</div><div class="bx-kpi-v bx-mono">${v}</div>${sub ? `<div class="bx-sub">${sub}</div>` : ''}</div>`;

    const chip = r => {
      const since = parseTs(r.since);
      const flags = overFlags(r);
      return `<div class="bx-chip bx-chip-click${flags.length ? ' bx-chip-over' : ''}" data-bx-agent="${e(r.email)}" role="button" tabindex="0" aria-label="${e(r.username || r.email)}: open the day's details">
        <div class="bx-row bx-between"><b>${e(r.username || r.email)}</b><span class="bx-mono bx-strong" data-bx-since="${isToday() && since && r.currentStatus !== 'Logged Out' ? since : ''}">${isToday() && since && r.currentStatus !== 'Logged Out' ? clock((Date.now() - since) / 1000) : '-'}</span></div>
        <div class="bx-sub">${wingOf(r.email) === 'chat' ? 'Chat' : 'Call'} wing · ${(LANES[r.currentStatus] || {}).label || ''}</div>
        <div class="bx-sub">Breaks ${laneCount(r, 'Break')} (${dur(laneSecs(r, 'Break', 'breakSeconds'))}) · BRB ${laneCount(r, 'BRB')} (${dur(laneSecs(r, 'BRB', 'brbSeconds'))})${laneSecs(r, 'Away (scrin.io)', 'ssmAwaySeconds') >= 60 ? ` · scrin.io away ${dur(laneSecs(r, 'Away (scrin.io)', 'ssmAwaySeconds'))}` : ''}</div>
        ${isToday() ? dayMini(r) : ''}
        ${isToday() ? liveLine(r) : ''}${scrinBadge(r)}${isToday() ? toolDots(r) : ''}
        ${flags.length ? `<div class="bx-over-line">⚠ ${flags.map(e).join(' · ')}</div>` : ''}
      </div>`;
    };
    const lane = (title, color, list) => `<div class="bx-lane"><h4><span class="bx-row" style="gap:8px"><i class="bx-dot" style="background:${color}"></i>${title}</span><span class="bx-mono bx-sub">${list.length}</span></h4>${list.map(chip).join('') || '<div class="bx-sub">Nobody</div>'}</div>`;

    // Day timeline window: first event of the day (or 8h ago) to now/end of day.
    const day = (() => { try { return getBreakTrackerDate(); } catch (err) { return null; } })();
    let dayStart = Infinity, dayEnd = isToday() ? Date.now() : 0;
    for (const r of rows) for (const ev of (r.events || [])) { const t = parseTs(ev.createdAt); if (t) { dayStart = Math.min(dayStart, t); if (!isToday()) dayEnd = Math.max(dayEnd, t); } }
    if (!isFinite(dayStart)) dayStart = Date.now() - 8 * 3600e3;
    dayStart = Math.floor(dayStart / 1800e3) * 1800e3;
    dayEnd = Math.max(dayEnd, dayStart + 2 * 3600e3);
    const span = dayEnd - dayStart;
    const pct = t => ((t - dayStart) / span * 100).toFixed(2) + '%';
    const col = { 'Break': 'var(--bx-yellow)', 'BRB': 'var(--bx-orange)', 'Away (scrin.io)': 'var(--bx-ssm)' };
    const active = rows.filter(r => (r.events || []).length);
    // Away-at-once per 15 minutes, per wing.
    const slots = Math.max(1, Math.ceil(span / 900e3));
    const cap = { call: new Array(slots).fill(0), chat: new Array(slots).fill(0) };
    const allSegs = new Map();
    for (const r of active) {
      const segs = segmentsFor(r, dayStart, dayEnd);
      allSegs.set(r.email, segs);
      for (const s of segs) {
        if (s.lane !== 'Break' && s.lane !== 'BRB') continue;
        for (let i = Math.max(0, Math.floor((s.from - dayStart) / 900e3)); i < Math.min(slots, Math.ceil((s.to - dayStart) / 900e3)); i++) cap[wingOf(r.email)][i]++;
      }
    }
    const capBar = w => `<div class="bx-cap" role="img" aria-label="${w === 'chat' ? 'Chat' : 'Call'} wing people away per 15 minutes">${cap[w].map((c, i) => `<i title="${timeOf(dayStart + i * 900e3)}: ${c} away" style="height:${6 + c * 12}px;background:${c > MAX_AWAY ? 'var(--bx-red)' : c ? 'var(--bx-teal)' : 'var(--bx-border)'}"></i>`).join('')}</div>`;
    const ticks = [];
    for (let t = dayStart; t <= dayEnd; t += Math.max(1800e3, Math.ceil(span / 8 / 1800e3) * 1800e3)) ticks.push(t);

    const planBox = r => {
      const p = planFor(r.email), t = planTs(p);
      if (!t || t + p.minutes * 60000 < dayStart || t > dayEnd) return '';
      return `<i class="bx-plan" title="Planned break ${e(planLabel(p))}" style="left:${pct(Math.max(t, dayStart))};width:calc(${pct(Math.min(t + p.minutes * 60000, dayEnd))} - ${pct(Math.max(t, dayStart))})"></i>`;
    };
    const tlRow = r => `<div class="bx-tl-row">
      <div class="bx-tl-name"><b>${e(r.username || r.email)}</b>${pill(r)}</div>
      <div class="bx-track">${planBox(r)}${(allSegs.get(r.email) || []).map(s => `<i class="bx-seg" title="${e((LANES[s.lane] || {}).label || s.lane)} ${timeOf(s.from)} to ${s.open ? 'now' : timeOf(s.to)} (${dur((s.to - s.from) / 1000)})" style="left:${pct(Math.max(s.from, dayStart))};width:calc(${pct(Math.min(s.to, dayEnd))} - ${pct(Math.max(s.from, dayStart))});background:${col[s.lane] || 'var(--bx-purple)'}"></i>`).join('')}${isToday() ? `<i class="bx-now" style="left:${pct(Date.now())}"></i>` : ''}</div>
      <div class="bx-mono bx-sub" style="text-align:right">${dur(laneSecs(r, 'Break', 'breakSeconds') + laneSecs(r, 'BRB', 'brbSeconds'))}</div>
    </div>`;

    return `<div class="bx-wrap">
      <div class="bx-head">
        <div><h2 class="bx-h1">Break board</h2><div class="bx-sub">Who is on a break right now, how long, and who is over their limits. Limits: break ${limits.breakDay}m a day, BRB ${limits.brbDay}m a day and ${limits.brbSingle}m each.</div></div>
        <div class="bx-row">${dateBar()}
          <button class="bx-btn" data-bx-plan>${planEditor ? 'Close break plan' : 'Plan breaks'}</button>
          <button class="bx-btn" data-bx-report>Send report to Chat</button>
          <button class="bx-btn" data-bx-csv>Export CSV</button>
        </div>
      </div>
      ${planEditor ? planEditorHTML() : ''}
      ${window.RegUI ? window.RegUI.adminCard() : ''}
      <div class="bx-kpis">
        ${kpi('Logged in', byLane.live.length)}
        ${kpi('On break', byLane.break.length, byLane.break.map(r => e(String(r.username).split(' ')[0])).join(', '))}
        ${kpi('BRB / AUX', byLane.away.length, byLane.away.map(r => e(String(r.username).split(' ')[0])).join(', '))}
        ${kpi('Over a limit', overRows.length, overRows.map(r => e(String(r.username).split(' ')[0])).join(', '))}
        ${kpi('Team break time', dur(teamBreak))}
        ${liveNow && liveNow.scrinOn ? kpi('Away in scrin.io', byLane.ssm.length, (byLane.ssm.map(r => e(String(r.username).split(' ')[0])).join(', ') || '') + (teamSsm >= 60 ? ` · ${dur(teamSsm)} today` : '')) : ''}
        ${liveNow && liveNow.scrinOn && isToday() ? kpi('Not tracking now', notTracking.length, notTracking.length ? notTracking.map(r => e(String(r.username).split(' ')[0])).join(', ') + ' (moved after 2 min)' : 'Everyone logged in is tracking') : ''}
      </div>
      <div class="bx-lanes">
        ${lane('Logged in', 'var(--bx-green)', byLane.live)}
        ${lane('On break', 'var(--bx-yellow)', byLane.break)}
        ${lane('BRB / AUX', 'var(--bx-orange)', byLane.away)}
        ${byLane.ssm.length || (liveNow && liveNow.scrinOn) ? lane('Away in scrin.io', 'var(--bx-ssm)', byLane.ssm) : ''}
        ${lane('Logged out', 'var(--bx-t4)', byLane.off)}
      </div>
      <section class="bx-card bx-pad" style="margin-top:16px" aria-label="Day timeline">
        <div class="bx-row bx-between"><div class="bx-strong">Day timeline</div><div class="bx-legend"><span><i style="background:var(--bx-yellow)"></i>Break</span><span><i style="background:var(--bx-orange)"></i>BRB</span><span><i style="background:var(--bx-purple)"></i>AUX</span><span><i style="background:var(--bx-ssm)"></i>Away in scrin.io</span><span><i class="bx-plan-key"></i>Planned</span>${isToday() ? '<span><i style="background:var(--bx-red)"></i>Now</span>' : ''}</div></div>
        <div class="bx-caps">
          <div><div class="bx-sub">Call wing away at once (red = more than ${MAX_AWAY})</div>${capBar('call')}</div>
          <div><div class="bx-sub">Chat wing away at once</div>${capBar('chat')}</div>
        </div>
        <div class="bx-tl-row bx-tl-axis"><div></div><div class="bx-axis">${ticks.map(t => `<span style="left:${pct(t)}">${timeOf(t)}</span>`).join('')}</div><div></div></div>
        ${active.length ? active.map(tlRow).join('') : '<div class="bx-sub">No break activity yet for this day.</div>'}
      </section>
    </div>`;
  }

  /* ───────────────────────── mount / events ───────────────────────── */
  function roots() {
    return { agent: document.getElementById('bx-agent-root'), admin: document.getElementById('bx-admin-root') };
  }

  function render(force) {
    const { agent, admin } = roots();
    const view = g('view', 'admin');
    try {
      // Batch 234: update in place (dom-morph.js) so the 15 to 60 second refreshes do not rebuild the page and flash.
      const put = (el, html) => { if (window.morphHTML) window.morphHTML(el, html); else if (el.__last !== html) { el.__last = html; el.innerHTML = html; } };
      if (agent && view === 'agent') { put(agent, agentHTML()); loadLiveNow(); }
      if (admin && view === 'admin') { put(admin, adminHTML()); loadLiveNow(); }
    } catch (err) { console.error('breaks-v2 render', err); }
    startTick();
  }

  function startTick() {
    if (tick) return;
    tick = setInterval(() => {
      if (document.hidden) return;
      const now = Date.now();
      document.querySelectorAll('[data-bx-since]').forEach(el => {
        const ms = Number(el.getAttribute('data-bx-since'));
        if (ms) el.textContent = clock((now - ms) / 1000);
      });
    }, TICK_MS);
    // Rings, budgets and flags move with time too; redraw once a minute.
    setInterval(() => { if (!document.hidden) render(); }, 60000);
    setInterval(() => { const r = roots(), v = g('view', 'admin'); const el = v === 'admin' ? r.admin : r.agent; if (!document.hidden && el && el.offsetParent !== null) loadLiveNow(); }, 20000);
  }

  // Batch 267: an admin logs an agent out from their panel (forgot to end the shift, left early).
  async function adminLogout(btn) {
    const email = btn.getAttribute('data-bx-logout'), pop = btn.closest('.bx-pop'), msg = pop.querySelector('[data-bx-lo-msg]'), box = pop.querySelector('#bx-lo-reason');
    const r = teamRows().find(x => String(x.email || '').toLowerCase() === String(email).toLowerCase()); if (!r) return;
    const reason = String(box.value || '').trim();
    if (reason.length < 3) { msg.textContent = 'Write a short reason first.'; box.focus(); return; }
    if (btn.getAttribute('data-confirm') !== '1') { btn.setAttribute('data-confirm', '1'); btn.textContent = 'Confirm log out'; msg.textContent = 'Click again to log ' + (r.username || email) + ' out.'; return; }
    btn.disabled = true; btn.textContent = 'Logging out...'; msg.textContent = '';
    try {
      const j = await fetch('/api/break-events', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: r.username || email, email, role: r.role || 'agent', action: 'LOGGED_OUT', note: ('Logged out by ' + (g('user', '') || g('email', 'an admin')) + ': ' + reason).slice(0, 480), tz: DAY_TZ }) }).then(x => x.json());
      if (!j || !j.success) throw new Error((j && j.error) || 'Could not log them out');
      closeAgentPanel();
      if (typeof showToast === 'function') showToast((r.username || email) + ' is logged out', 'success');
      if (typeof loadBreakTracker === 'function') { try { await loadBreakTracker(); } catch (err) { /* the next poll catches up */ } }
      render();
    } catch (err) { btn.disabled = false; btn.removeAttribute('data-confirm'); btn.textContent = 'Log out ' + String(r.username || email).split(' ')[0]; msg.textContent = err.message; }
  }
  document.addEventListener('click', async ev => {
    if (ev.target.closest('[data-bx-pop-close]') || ev.target.id === 'bx-agent-pop') { closeAgentPanel(); return; }
    const lo = ev.target.closest('[data-bx-logout]'); if (lo) { adminLogout(lo); return; }
    const card = ev.target.closest('[data-bx-agent]');
    if (card && card.closest('#bx-admin-root')) { openAgentPanel(card.getAttribute('data-bx-agent'), card); return; }
    const act = ev.target.closest('[data-bx-action]');
    if (act && (act.closest('#bx-agent-root') || act.closest('#bx-admin-root'))) {
      ev.preventDefault();
      if (typeof window.sendBreakAction !== 'function' || inFlight) return;
      inFlight = true;
      document.querySelectorAll('#bx-agent-root [data-bx-action]').forEach(b => { b.disabled = true; });
      act.classList.add('bx-busy');
      try { await window.sendBreakAction(act.getAttribute('data-bx-action'), null, { skipReason: true }); }
      finally { inFlight = false; historyAt = 0; loadHistory(); render(); }
      return;
    }
    if (ev.target.closest('[data-bx-plan]')) { planEditor = !planEditor; render(); return; }
    if (ev.target.closest('[data-bx-plan-save]')) {
      const items = [...document.querySelectorAll('#bx-admin-root .bx-plan-row')].map(row => ({
        email: row.getAttribute('data-email'),
        start: (row.querySelector('[data-plan-start]') || {}).value || '',
        minutes: (row.querySelector('[data-plan-min]') || {}).value || 60,
      }));
      try {
        const j = await fetch('/api/break-plan', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items }) }).then(r => r.json());
        if (j.success) { plans = {}; for (const p of j.data || []) plans[String(p.email).toLowerCase()] = p; render(); }
        if (typeof showToast === 'function') showToast(j.success ? 'Break plan saved' : (j.error || 'Could not save'), j.success ? 'success' : 'error');
      } catch (err) { if (typeof showToast === 'function') showToast('Could not save the plan', 'error'); }
      return;
    }
    const sh = ev.target.closest('[data-bx-shift]');
    if (sh && typeof shiftBreakTrackerWindow === 'function') { shiftBreakTrackerWindow(Number(sh.getAttribute('data-bx-shift'))); setTimeout(loadFloorExtras, 50); return; }
    if (ev.target.closest('[data-bx-today]') && typeof setBreakTrackerDate === 'function') { setBreakTrackerDate(typeof breakTodayStr === 'function' ? breakTodayStr() : ''); setTimeout(loadFloorExtras, 50); return; }
    if (ev.target.closest('[data-bx-report]') && typeof window.openBreakReportSend === 'function') { window.openBreakReportSend(); return; }
    if (ev.target.closest('[data-bx-report]')) {
      try {
        const r = await fetch('/api/break-report/send', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ start: getBreakTrackerDate(), end: getBreakTrackerDate(), tz: DAY_TZ }) }).then(x => x.json());
        if (typeof showToast === 'function') showToast(r.success ? 'Break report posted to Google Chat' : (r.error || 'Report failed'), r.success ? 'success' : 'error');
      } catch (err) { if (typeof showToast === 'function') showToast('Report failed', 'error'); }
      return;
    }
    if (ev.target.closest('[data-bx-csv]')) {
      window.location.href = `/api/export/break-tracker?date=${encodeURIComponent(getBreakTrackerDate())}&tz=${encodeURIComponent(DAY_TZ)}`;
    }
  });
  document.addEventListener('change', ev => {
    if (ev.target.classList && ev.target.classList.contains('bx-date') && typeof setBreakTrackerDate === 'function') { setBreakTrackerDate(ev.target.value); setTimeout(loadFloorExtras, 50); }
  });

  window.renderBreaksV2 = function () {
    loadLimits(); loadMonitored(); loadPlans();
    if (window.RegUI) window.RegUI.load();
    if (g('view', 'admin') === 'agent') loadHistory();
    render();
  };
})();
