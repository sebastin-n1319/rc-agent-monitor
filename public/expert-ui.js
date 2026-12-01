/* Batch 182: Adit Expert on the Guides page. Ask (answers from the Help Center, guides, solved tickets and calls,
   double-checked), Help Center (browse every article) and Teach (admins: rules, corrections, gaps). */
(function () {
  'use strict';
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k]; if (v == null || v === false) return;
      if (k === 'text') el.textContent = v; else if (k === 'class') el.className = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach(function (c) { if (c == null || c === false) return; el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  var P = {
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    clip: '<path d="M21 11.5l-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9"/>',
    send: '<path d="M4 12l16-8-6 16-2.5-6.5z"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8.5 21h7"/>', flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', shield: '<path d="M12 3l7 3v6c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6z"/><path d="M8.8 12.2l2.2 2.2 4.2-4.4"/>',
    book: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
    ticket: '<path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z"/><path d="M14 5v12" stroke-dasharray="2 2"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7l8 6 8-6"/>',
    rule: '<path d="M6 4h12v16l-6-4-6 4z"/>', news: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 9h8M8 13h5"/>',
    up: '<path d="M7 11v9H4v-9zM7 11l4-7c1.3 0 2.3 1 2 2.4L12.5 10H18a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 16.8 20H7"/>',
    down: '<path d="M7 13V4H4v9zM7 13l4 7c1.3 0 2.3-1 2-2.4L12.5 14H18a2 2 0 0 0 2-2.3l-1.2-6A2 2 0 0 0 16.8 4H7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>', warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.5v.01"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    chat: '<path d="M5 5h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-4 3v-3H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>', refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16l-5-5-8.5 8.5"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', building: '<path d="M5 20V5.5A1.5 1.5 0 0 1 6.5 4h7A1.5 1.5 0 0 1 15 5.5V20M15 10h3.5a1.5 1.5 0 0 1 1.5 1.5V20M3 20h18M8.5 8h3M8.5 12h3M8.5 16h3"/>', layers: '<path d="M12 4l8.5 4.5L12 13 3.5 8.5z"/><path d="M3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5"/>', expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', panel: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9.5 4.5v15"/>', trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/>', bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.9.7 1.5 1.6 1.5 2.6V17h4v-.5c0-1 .6-1.9 1.5-2.6A6 6 0 0 0 12 3z"/>',
  };
  function icon(n, cls) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i ' + (cls || '')); s.setAttribute('aria-hidden', 'true'); s.innerHTML = P[n] || ''; return s; }
  function clear(el) { while (el && el.firstChild) el.removeChild(el.firstChild); }
  function copy(text, btn) {
    var done = function () { if (!btn) return; var old = btn.getAttribute('data-l') || btn.lastChild.textContent; btn.setAttribute('data-l', old); btn.lastChild.textContent = 'Copied'; btn.classList.add('ok'); setTimeout(function () { btn.lastChild.textContent = old; btn.classList.remove('ok'); }, 1400); };
    try { navigator.clipboard.writeText(text).then(done, function () { fallback(); }); } catch (e) { fallback(); }
    function fallback() { var t = h('textarea', { style: 'position:fixed;opacity:0' }); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) {} t.remove(); }
  }
  // Batch 192: emails and private notes copy as formatted text too, so they paste into the Zoho Desk editor with
  // their paragraphs and numbered lists (plain text stays on the clipboard for anything else).
  // Batch 204: shaped like Zoho Desk's own editor (a div per line, an empty line between paragraphs, real lists,
  // Arial 13px, links clickable) so a pasted reply looks the same as one typed in Desk.
  function toHtml(text) {
    var esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    var link = function (t) { return esc(t).replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '<a href="$1" target="_blank">$1</a>'); };
    var blocks = String(text || '').replace(/\r/g, '').trim().split(/\n\s*\n/);
    return blocks.map(function (block) {
      var out = '', list = null;
      block.split('\n').filter(function (l) { return l.trim(); }).forEach(function (l) {
        var num = /^\s*\d+[.)]\s+/.test(l), bul = /^\s*[-*•]\s+/.test(l), kind = num ? 'ol' : bul ? 'ul' : null;
        if (list && list !== kind) { out += '</' + list + '>'; list = null; }
        if (kind) { if (!list) { out += '<' + kind + ' style="margin:0 0 0 20px;padding:0">'; list = kind; } out += '<li>' + link(l.replace(/^\s*(\d+[.)]|[-*•])\s+/, '')) + '</li>'; }
        else out += '<div>' + link(l.trim()) + '</div>';
      });
      if (list) out += '</' + list + '>';
      return out;
    }).join('<div><br></div>');
  }
  // The Help Center link goes before the sign-off, not after it
  function withHelp(say, url) {
    var m = /\n*\s*((?:Best regards|Kind regards|Regards|Thanks|Thank you),?)\s*$/i.exec(say || '');
    var line = 'You can also follow the steps in this Help Center guide: ' + url;
    return m ? say.slice(0, m.index) + '\n\n' + line + '\n\n' + m[1] : say + '\n\n' + line;
  }
  function copyRich(text, btn) {
    var done = function () { if (!btn) return; var old = btn.getAttribute('data-l') || btn.lastChild.textContent; btn.setAttribute('data-l', old); btn.lastChild.textContent = 'Copied'; btn.classList.add('ok'); setTimeout(function () { btn.lastChild.textContent = old; btn.classList.remove('ok'); }, 1400); };
    try {
      if (!window.ClipboardItem || !navigator.clipboard || !navigator.clipboard.write) return copy(text, btn);
      var item = new ClipboardItem({ 'text/html': new Blob(['<div style="direction:ltr;font-size:13px;font-family:Arial,Helvetica,sans-serif">' + toHtml(text) + '</div>'], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) });
      navigator.clipboard.write([item]).then(done, function () { copy(text, btn); });
    } catch (e) { copy(text, btn); }
  }
  var store = { get: function (k, d) { try { var v = localStorage.getItem('ax-' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set: function (k, v) { try { localStorage.setItem('ax-' + k, JSON.stringify(v)); } catch (e) {} } };
  function linkTickets(text) {
    var frag = document.createDocumentFragment(), re = /(^|[^\d.#\/=-])#?(\d{6})(?![\d.])/g, at = 0, m;
    text = String(text || '');
    while ((m = re.exec(text))) { var start = m.index + m[1].length; frag.appendChild(document.createTextNode(text.slice(at, start))); frag.appendChild(h('a', { class: 'gd-tk', href: '/guides/ticket/' + m[2], target: '_blank', rel: 'noopener', text: '#' + m[2] })); at = re.lastIndex; }
    frag.appendChild(document.createTextNode(text.slice(at)));
    return frag;
  }

  // ── Ask ──────────────────────────────────────────────────────────────
  var EXAMPLES = [
    ['Patients say they are not getting appointment reminder texts', 'Engage'],
    ['Client wants to refund a payment taken by mistake', 'Adit Pay'],
    ['The card terminal will not connect', 'Adit Pay'],
    ['Pink "EHR Disconnected" banner at the bottom of the screen', 'Integrations'],
    ['How do I change the voicemail greeting?', 'Voice'],
    ['Online booking is not showing any available slots', 'Scheduling'],
    ['The AI announced a transfer but the phones never rang', 'AI Front Desk'],
    ['Client wants to add a new staff user with limited access', 'Users'],
  ];
  // Batch 188: where the client is decides how the reply is written: a talk track for a call, an email for a ticket, short messages for a chat.
  var MODES = [['call', 'Call', 'The client is on the phone: get a talk track to say'], ['email', 'Ticket (email)', 'Replying to a ticket: get a ready to send email'], ['chat', 'Chat', 'Live chat: get short messages to paste']];
  var SAY = { call: ['What to say on the call', 'Copy talk track'], email: ['Email reply', 'Copy email'], chat: ['Chat reply', 'Copy messages'] };
  function Ask(panel, ctx) {
    // Batch 238: no channel is picked in advance. A ticket number answers on the ticket's own channel; otherwise Expert
    // asks once (call, email, chat or just the answer) and keeps that channel for the rest of the conversation.
    var S = { thread: [], busy: false, mode: '', module: '', useHistory: true, meta: null, items: [] };
    var root = h('div', { class: 'ax' }); panel.appendChild(root);
    // rail
    var rail = h('aside', { class: 'ax-rail', 'aria-label': 'Filters and history' });
    var modList = h('div', { class: 'ax-mods', role: 'radiogroup', 'aria-label': 'Product' });
    var popBox = h('div', { class: 'ax-pop' }), recBox = h('div', { class: 'ax-pop' });
    var newBtn = h('button', { type: 'button', class: 'gd-btn ax-new', title: 'New question', onclick: function () { reset(); } }, [icon('plus'), h('span', { text: 'New question' })]);
    // The side bar folds to a thin strip so the conversation gets the room; it folds by itself once a question is asked
    // unless the person opened it again, and the choice is remembered on this device.
    var foldBtn = h('button', { type: 'button', class: 'ax-fold', 'aria-label': 'Collapse the side bar', title: 'Collapse the side bar', onclick: function () { setFold(!S.folded, true); } }, [icon('panel')]);
    rail.appendChild(h('div', { class: 'ax-rail-top' }, [foldBtn, newBtn]));
    rail.appendChild(h('h3', { text: 'Product' })); rail.appendChild(modList);
    rail.appendChild(h('h3', { text: 'Asked a lot this week' })); rail.appendChild(popBox);
    rail.appendChild(h('h3', { text: 'Your recent questions' })); rail.appendChild(recBox);
    // Batch 242 (from Aria): questions Expert answers on a schedule and sends you in Google Chat.
    var schedBox = h('div', { class: 'ax-sched' });
    rail.appendChild(h('h3', { text: 'Scheduled questions' })); rail.appendChild(schedBox);
    var SFREQ = { weekdays: 'Weekdays', daily: 'Every day', weekly: 'Weekly' }, WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    function loadSched() {
      ctx.api('/api/guides/expert/schedules').then(function (r) {
        clear(schedBox);
        (r.schedules || []).forEach(function (x) {
          var when = SFREQ[x.freq] + (x.freq === 'weekly' ? ' ' + WD[x.weekday] : '') + ' ' + x.time + ' CT';
          schedBox.appendChild(h('div', { class: 'ax-sched-i' + (x.enabled ? '' : ' off') }, [
            h('b', { text: x.name || x.question.slice(0, 60) }), h('span', { class: 'ax-muted', text: when + (x.lastError ? ' · last run failed' : '') }),
            h('div', { class: 'ax-row' }, [
              h('button', { type: 'button', class: 'ax-mini', title: 'Answer it now and show it here (nothing is sent)', onclick: function (ev) { var b = ev.currentTarget; b.disabled = true; b.lastChild.textContent = 'Working...'; ctx.api('/api/guides/expert/schedules/' + x.id + '/run', {}).then(function (rr) { if (rr.link) location.hash = 'ask/share/' + rr.link.split('/share/')[1]; }).catch(function (e) { ctx.toast && ctx.toast(e.message); }).then(function () { b.disabled = false; b.lastChild.textContent = 'Run now'; }); } }, [icon('send', 'sm'), h('span', { text: 'Run now' })]),
              h('button', { type: 'button', class: 'ax-mini', onclick: function () { schedForm(x); } }, [icon('edit', 'sm'), 'Edit']),
              h('button', { type: 'button', class: 'ax-mini', 'aria-label': 'Delete', onclick: function () { if (!confirm('Delete this scheduled question?')) return; ctx.api('/api/guides/expert/schedules/' + x.id, null, 'DELETE').then(loadSched).catch(function (e) { ctx.toast && ctx.toast(e.message); }); } }, [icon('x', 'sm')])])]));
        });
        schedBox.appendChild(h('button', { type: 'button', class: 'gd-btn ax-sched-add', onclick: function () { schedForm(null); } }, [icon('plus', 'sm'), 'New scheduled question']));
        if (!r.dm) schedBox.appendChild(h('p', { class: 'ax-muted', text: 'Chat messages are not set up on the server, so answers are kept here only.' }));
      }).catch(function () { clear(schedBox); });
    }
    function schedForm(x) {
      x = x || { question: 'Which open T1 tickets from yesterday are part of a problem other practices have too, or were sent a fix that did not work before? List each with the next step.', name: 'Morning T1 check', mode: 'answer', freq: 'weekdays', time: '08:00', weekday: 1, enabled: true };
      var dlg = h('dialog', { class: 'ax-dlg', 'aria-label': 'Scheduled question' });
      var nm = h('input', { class: 'ax-in', type: 'text', value: x.name || '', placeholder: 'Name (optional)' });
      var qq = h('textarea', { class: 'ax-in', rows: '4' }); qq.value = x.question || '';
      var fr = h('select', { class: 'ax-in' }, Object.keys(SFREQ).map(function (k) { return h('option', { value: k, selected: x.freq === k ? 'selected' : null, text: SFREQ[k] }); }));
      var wd = h('select', { class: 'ax-in' }, WD.map(function (d, i) { return h('option', { value: String(i), selected: Number(x.weekday) === i ? 'selected' : null, text: d }); }));
      var tm = h('input', { class: 'ax-in', type: 'time', value: x.time || '08:00' });
      var on = h('input', { type: 'checkbox', checked: x.enabled !== false ? 'checked' : null, id: 'ax-sched-on' });
      var msg = h('p', { class: 'ax-err-t', role: 'status' });
      dlg.appendChild(h('form', { class: 'ax-dlg-in', method: 'dialog', onsubmit: function (ev) { ev.preventDefault();
        ctx.api('/api/guides/expert/schedules', { id: x.id || 0, name: nm.value, question: qq.value, mode: 'answer', freq: fr.value, weekday: Number(wd.value), time: tm.value, enabled: on.checked })
          .then(function () { dlg.close(); dlg.remove(); loadSched(); }).catch(function (e) { msg.textContent = e.message; }); } }, [
        h('h2', { text: x.id ? 'Edit scheduled question' : 'New scheduled question' }),
        h('p', { class: 'ax-muted', text: 'Expert answers this on the schedule and sends you the answer and a link in Google Chat.' }),
        dlab('Name', nm), dlab('Question', qq),
        h('div', { class: 'ax-2' }, [dlab('How often', fr), dlab('Time (Central)', tm)]), dlab('Day (weekly only)', wd),
        h('label', { class: 'ax-tog' }, [on, h('span', { text: 'On' })]), msg,
        h('div', { class: 'ax-row' }, [h('span', { class: 'ax-sp' }), h('button', { type: 'button', class: 'gd-btn', onclick: function () { dlg.close(); dlg.remove(); } }, ['Cancel']), h('button', { type: 'submit', class: 'gd-btn primary' }, ['Save'])])]));
      document.body.appendChild(dlg); dlg.showModal(); qq.focus();
    }
    loadSched();
    root.appendChild(rail);
    S.folded = store.get('fold', null);
    function setFold(v, byHand) {
      S.folded = !!v; root.classList.toggle('folded', S.folded);
      foldBtn.setAttribute('aria-label', S.folded ? 'Expand the side bar' : 'Collapse the side bar'); foldBtn.title = foldBtn.getAttribute('aria-label');
      foldBtn.setAttribute('aria-expanded', String(!S.folded));
      if (byHand) store.set('fold', S.folded);
    }
    setFold(S.folded === true);
    var col = h('div', { class: 'ax-col' }); root.appendChild(col);
    var intro = h('section', { class: 'ax-hero' });
    var thread = h('div', { class: 'ax-thread', role: 'log', 'aria-label': 'Answers', 'aria-live': 'polite' });
    // Conversation bar: shown once a conversation starts. Refresh re-asks the last question fresh; New starts over
    // (and stays in focus); End closes the conversation and goes back to the start page; Full screen gives the
    // conversation the whole screen (Esc leaves it).
    var cbTitle = h('b', { text: 'Conversation' }), cbCount = h('span', { class: 'ax-muted' });
    var refreshB = h('button', { type: 'button', class: 'ax-mini', title: 'Ask the last question again for a fresh answer', onclick: function () { refresh(); } }, [icon('refresh', 'sm'), h('span', { text: 'Refresh answer' })]);
    var newB = h('button', { type: 'button', class: 'ax-mini', title: 'Start a new conversation', onclick: function () { reset(true); } }, [icon('plus', 'sm'), h('span', { text: 'New conversation' })]);
    var endB = h('button', { type: 'button', class: 'ax-mini', title: 'End this conversation', onclick: function () { endConvo(); } }, [icon('x', 'sm'), h('span', { text: 'End' })]);
    var fullB = h('button', { type: 'button', class: 'ax-mini', title: 'Full screen (Esc to leave)', 'aria-pressed': 'false', onclick: function () { setFull(!S.full); } }, [icon('expand', 'sm'), h('span', { text: 'Full screen' })]);
    var shareB = h('button', { type: 'button', class: 'ax-mini', title: 'Copy a link to this conversation for a colleague', onclick: function () { share(); } }, [icon('link', 'sm'), h('span', { text: 'Share' })]);
    var cbar = h('div', { class: 'ax-cbar', hidden: true }, [h('span', { class: 'ax-cbar-t' }, [icon('chat', 'sm'), cbTitle, cbCount]), h('span', { class: 'ax-sp' }), shareB, refreshB, newB, endB, fullB]);
    function share() {
      if (!S.items.length || S.busy) return;
      shareB.disabled = true;
      ctx.api('/api/guides/expert/share', { items: S.items }).then(function (r) {
        var url = location.origin + '/guides#ask/share/' + r.id;
        copy(url, shareB); ctx.toast && ctx.toast('Link copied. Anyone on the team can open it and continue.');
      }).catch(function (e) { ctx.toast && ctx.toast(e.message); }).then(function () { shareB.disabled = false; });
    }
    function paintBar() { var n = S.thread.length / 2 + (S.busy ? 1 : 0); cbar.hidden = !n; cbCount.textContent = n ? Math.ceil(n) + ' question' + (Math.ceil(n) === 1 ? '' : 's') : ''; refreshB.disabled = S.busy || !S.lastQ; }
    function setFull(v) {
      S.full = !!v; document.documentElement.classList.toggle('ax-full', S.full); fullB.setAttribute('aria-pressed', String(S.full));
      fullB.lastChild.textContent = S.full ? 'Exit full screen' : 'Full screen';
      try { if (S.full && !document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {}); else if (!S.full && document.fullscreenElement) document.exitFullscreen().catch(function () {}); } catch (e) {}
    }
    document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && S.full) { S.full = false; document.documentElement.classList.remove('ax-full'); fullB.setAttribute('aria-pressed', 'false'); fullB.lastChild.textContent = 'Full screen'; } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.full && !document.querySelector('dialog[open]')) setFull(false); });
    col.appendChild(cbar); col.appendChild(intro); col.appendChild(thread);
    // composer
    var input = h('textarea', { rows: '3', placeholder: 'What is the client asking? Paste their message or describe the situation.', 'aria-label': 'Question' });
    var send = h('button', { type: 'submit', class: 'gd-btn primary ax-send', 'aria-label': 'Ask' }, [icon('send'), 'Ask']);
    var modeBox = h('div', { class: 'ax-seg', role: 'radiogroup', 'aria-label': 'Where is the client?' });
    function paintModes() { clear(modeBox); MODES.forEach(function (m) { modeBox.appendChild(h('button', { type: 'button', role: 'radio', 'aria-checked': String(S.mode === m[0]), title: m[2], onclick: function () { S.mode = S.mode === m[0] ? '' : m[0]; paintModes(); } }, [m[1]])); }); }
    paintModes();
    // Batch 242 (from Aria): Auto / Fast / Thinking.
    var DEPTHS = [['auto', 'Auto', 'Fast for a plain how-to, Thinking for a ticket or a why / what-to-do question'], ['fast', 'Fast', 'An answer in seconds, without the wider searches and the second check'], ['thinking', 'Thinking', 'The full review: wider searches, past cases and a second check']];
    S.depth = store.get('depth', 'auto'); if (!DEPTHS.some(function (d) { return d[0] === S.depth; })) S.depth = 'auto';
    var depthBox = h('div', { class: 'ax-seg ax-depth', role: 'radiogroup', 'aria-label': 'How deep' });
    function paintDepth() { clear(depthBox); DEPTHS.forEach(function (d) { depthBox.appendChild(h('button', { type: 'button', role: 'radio', 'aria-checked': String(S.depth === d[0]), title: d[2], onclick: function () { S.depth = d[0]; store.set('depth', S.depth); paintDepth(); } }, [d[1]])); }); }
    paintDepth();
    var scopeChip = h('span', { class: 'ax-scope' });
    // Batch 289: attach screenshots, PDFs, Word, Excel, CSV or text files and recordings; paste or drop them too.
    // Each file is read on the server and only its text is sent with the question; nothing is kept.
    S.files = [];
    var chips = h('div', { class: 'ax-files', 'aria-live': 'polite' });
    var picker = h('input', { type: 'file', multiple: true, hidden: true, accept: 'image/*,application/pdf,.pdf,.docx,.xlsx,.csv,.txt,.log,.json,.md,.eml,.html,audio/*,video/mp4,video/webm,.mp3,.m4a,.wav,.webm,.mp4' });
    var attachB = h('button', { type: 'button', class: 'ax-mic', 'aria-label': 'Attach a file, screenshot or recording', title: 'Attach a screenshot, document or recording (you can also paste or drop it)', onclick: function () { picker.click(); } }, [icon('clip', 'sm')]);
    function paintFiles() {
      clear(chips);
      S.files.forEach(function (f, i) {
        chips.appendChild(h('span', { class: 'ax-file ' + f.status, title: f.err || (f.status === 'ready' ? 'Read: ' + (f.text || '').slice(0, 200) : 'Reading...') }, [icon(f.kind === 'audio' ? 'mic' : f.kind === 'image' ? 'list' : 'book', 'sm'),
          h('span', { text: f.name + (f.status === 'reading' ? ' (reading...)' : f.status === 'error' ? ' (' + f.err + ')' : '') }),
          h('button', { type: 'button', class: 'ax-file-x', 'aria-label': 'Remove ' + f.name, onclick: function () { S.files.splice(i, 1); paintFiles(); } }, ['\u00d7'])]));
      });
      chips.hidden = !S.files.length;
    }
    function addFiles(list) {
      Array.prototype.slice.call(list || []).slice(0, 5 - S.files.length).forEach(function (file) {
        var f = { name: file.name || 'pasted image.png', kind: /^image\//.test(file.type) ? 'image' : /^(audio|video)\//.test(file.type) ? 'audio' : 'doc', status: 'reading', text: '' };
        if (file.size > 24 * 1024 * 1024) { f.status = 'error'; f.err = 'too big, 24 MB max'; S.files.push(f); paintFiles(); return; }
        S.files.push(f); paintFiles();
        var type = /json$/.test(file.type) ? 'text/plain' : (file.type || 'application/octet-stream');
        fetch('/api/guides/expert/read-file', { method: 'POST', credentials: 'include', headers: { 'Content-Type': type, 'X-File-Name': encodeURIComponent(f.name) }, body: file })
          .then(function (r) { return r.json(); }).then(function (j) { if (!j.success) throw new Error(j.error || 'could not read'); f.status = 'ready'; f.kind = j.file.kind; f.text = j.file.text; })
          .catch(function (e) { f.status = 'error'; f.err = e.message || 'could not read'; }).then(paintFiles);
      });
    }
    picker.addEventListener('change', function () { addFiles(picker.files); picker.value = ''; });
    input.addEventListener('paste', function (ev) { var fs = ev.clipboardData && ev.clipboardData.files; if (fs && fs.length) { ev.preventDefault(); addFiles(fs); } });
    var form = h('form', { class: 'ax-comp', onsubmit: function (ev) { ev.preventDefault(); submit(); } }, [input, chips, picker,
      h('div', { class: 'ax-comp-bar' }, [h('span', { class: 'ax-comp-l', text: 'Client is on' }), modeBox, depthBox, scopeChip, h('span', { class: 'ax-sp' }), attachB, micButton(ctx, input), send])]);
    form.addEventListener('dragover', function (ev) { ev.preventDefault(); form.classList.add('drop'); });
    form.addEventListener('dragleave', function () { form.classList.remove('drop'); });
    form.addEventListener('drop', function (ev) { ev.preventDefault(); form.classList.remove('drop'); if (ev.dataTransfer && ev.dataTransfer.files) addFiles(ev.dataTransfer.files); });
    paintFiles();
    col.appendChild(form);
    input.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); submit(); } });
    // As soon as the agent types, the side bar folds and the suggestions fade, so the page is about the conversation.
    var fadeT = null;
    input.addEventListener('input', function () {
      var typing = !!input.value.trim();
      if (typing && !S.folded) setFold(true);
      if (typing && !intro.hidden) { intro.classList.add('fade'); clearTimeout(fadeT); fadeT = setTimeout(function () { if (intro.classList.contains('fade')) intro.hidden = true; }, 260); }
      else if (!typing && !S.thread.length && !S.busy) { clearTimeout(fadeT); intro.hidden = false; requestAnimationFrame(function () { intro.classList.remove('fade'); }); }
    });
    function paintScope() { clear(scopeChip); if (S.module) scopeChip.appendChild(h('button', { type: 'button', class: 'ax-chip on', title: 'Search everything', onclick: function () { S.module = ''; paintMods(); paintScope(); } }, [S.module, icon('x', 'sm')])); }
    function paintMods() {
      clear(modList);
      [''].concat((S.meta && S.meta.modules) || []).forEach(function (m) {
        modList.appendChild(h('button', { type: 'button', role: 'radio', 'aria-checked': String(S.module === m), class: 'ax-mod', onclick: function () { S.module = m; paintMods(); paintScope(); input.focus(); } }, [m || 'All products']));
      });
    }
    function paintRecent() { clear(recBox); var r = store.get('recent', []); if (!r.length) recBox.appendChild(h('p', { class: 'ax-muted', text: 'Nothing yet.' })); r.slice(0, 6).forEach(function (q) { recBox.appendChild(h('button', { type: 'button', text: q, onclick: function () { input.value = q; submit(); } })); }); }
    // Batch 381: the biggest themes in your team's tickets today, as questions to try.
    var todayBox = h('div', { class: 'ax-today', hidden: true });
    function loadToday(tries) {
      ctx.api('/api/guides/expert/top-today').then(function (r) {
        if (!r || !r.items || !r.items.length) return;
        clear(todayBox); todayBox.hidden = false;
        var when = r.live ? (r.hours > 24 ? 'from the last 3 days of your team\'s tickets' : 'from your team\'s tickets today') : 'common questions for your team';
        todayBox.appendChild(h('p', { class: 'ax-today-hd' }, [r.live ? 'Top issues today' : 'Try one of these', h('small', { text: when })]));
        todayBox.appendChild(h('div', { class: 'ax-ex' }, r.items.map(function (x) { return h('button', { type: 'button', class: 'ax-excard', onclick: function () { input.value = x.q; submit(); } }, [h('span', { class: 'ax-extag', text: (x.topic || x.module || 'Today') + (r.live && x.n ? ' · ' + x.n + ' ticket' + (x.n === 1 ? '' : 's') : '') }), h('span', { text: x.q })]); })));
        if (r.building && (tries || 0) < 3) setTimeout(function () { loadToday((tries || 0) + 1); }, 45000);
      }).catch(function () {});
    }
    loadToday(0);
    // Batch 381: the welcome tour in the tool puts a sample question in the box (never sends it).
    window.addEventListener('message', function (e) {
      if (e.origin !== location.origin || !e.data || e.data.type !== 'ax-prefill' || typeof e.data.q !== 'string') return;
      if (location.hash && !/^#ask/.test(location.hash)) location.hash = 'ask';
      input.value = e.data.q.slice(0, 600); input.dispatchEvent(new Event('input')); try { input.focus(); } catch (er) {}
    });
    function heroPaint() {
      clear(intro); intro.hidden = S.thread.length > 0;
      var n = S.meta ? S.meta.articles : 369;
      intro.appendChild(h('div', { class: 'ax-hero-tx' }, [h('span', { class: 'ax-eyebrow' }, [icon('spark'), 'Adit Expert']), h('h1', { text: 'Ask anything about Adit, for any client scenario' }),
        h('p', { text: 'Answers come from ' + n + ' Help Center articles, the VoIP and AI guides, your team\'s rules, and how the team solved similar tickets, chats and calls. A second AI double-checks every answer against those sources.' })]));
      intro.appendChild(workloadPicker());
      intro.appendChild(todayBox);
      intro.appendChild(h('div', { class: 'ax-ex' }, EXAMPLES.map(function (e) { return h('button', { type: 'button', class: 'ax-excard', onclick: function () { input.value = e[0]; submit(); } }, [h('span', { class: 'ax-extag', text: e[1] }), h('span', { text: e[0] })]); })));
    }
    function reset(keepFocus) {
      if (S.busy) return;
      S.thread = []; S.items = []; S.lastQ = null; S.lastCard = null; S.mode = ''; paintModes(); clear(thread); input.value = '';
      heroPaint(); intro.classList.remove('fade');
      if (keepFocus) { intro.hidden = true; thread.appendChild(h('p', { class: 'ax-newnote', text: 'New conversation. Ask your question below.' })); }
      paintBar(); input.focus();
    }
    function endConvo() {
      if (S.busy) return;
      if (S.full) setFull(false);
      reset(false); if (store.get('fold', null) !== true) setFold(false);
      ctx.toast && ctx.toast('Conversation ended');
    }
    function refresh() {
      if (S.busy || !S.lastQ) return;
      // drop the last turn and ask the same question again, skipping any saved answer
      S.thread = S.thread.slice(0, -2); S.items = S.items.slice(0, -1);
      if (S.lastCard && S.lastCard.parentNode) S.lastCard.remove();
      var me = thread.lastElementChild; if (me && me.classList.contains('ax-me')) me.remove();
      submit(S.lastQ, true);
    }
    // progress
    var PHASES = ['Understanding the question', 'Searching the Help Center and guides', 'Checking how the team solved it before', 'Writing the answer', 'Double-checking with a second AI'];
    function progress(q, rewrite) {
      var ph = rewrite ? ['Using what was already found', 'Writing it for the new channel', 'Double-checking with a second AI'] : /(?:#\s?|ticket\s*(?:no\.?|number|id|#)?\s*:?\s*#?)\d{5,7}(?!\d)|^#?\d{5,7}$/i.test(String(q || '').trim()) ? ['Reading the ticket, its history and the client\'s earlier tickets', 'Looking up the account, deal and owners in Desk and CRM'].concat(PHASES) : PHASES;
      var list = h('ol', { class: 'ax-steps' }, ph.map(function (p, i) { return h('li', { class: i === 0 ? 'on' : '' }, [h('i'), p]); }));
      var box = h('div', { class: 'ax-card ax-wait' }, [h('div', { class: 'ax-wait-hd' }, [h('span', { class: 'ax-orb' }), h('b', { text: 'Working on it' })]), list]);
      var k = 0, tm = setInterval(function () { var li = list.children; if (k < li.length - 1) { li[k].className = 'done'; k++; li[k].className = 'on'; } }, 2600);
      return { el: box, stop: function () { clearInterval(tm); } };
    }
    var TKRE = /(?:#\s?|ticket\s*(?:no\.?|number|id|#)?\s*:?\s*#?)\d{5,7}(?!\d)|^#?\d{5,7}$/i;
    // Batch 381: the channel picker is a set of tiles. Each says what you get back, has a number key (1 to 4), and
    // arrow keys move between them. The channel the question hints at is marked Suggested, the last one you used
    // is marked Last used, and Esc puts the question back in the box to edit.
    var CHAN = [
      { k: 'call', ic: 'phone', t: 'On a call', d: 'A talk track to read out, plus the checks to do while they wait' },
      { k: 'email', ic: 'mail', t: 'Ticket (email)', d: 'A ready to send email reply, plus a private note for the ticket' },
      { k: 'chat', ic: 'chat', t: 'Live chat', d: 'Short messages to paste, one step at a time' },
      { k: 'answer', ic: 'spark', t: 'Just for me', d: 'The answer and steps for you, no client message' }];
    function hintChannel(q) {
      var s = String(q || '').toLowerCase();
      if (/\b(on the (phone|line|call)|calling|called (in|us)|caller|call(ing)? (in|back)|is on hold|talk track)\b/.test(s)) return 'call';
      if (/\b(chat(ting)?|live chat|messag(e|ing) (us|in the app))\b/.test(s)) return 'chat';
      if (/\b(e-?mail(ed)?|reply to (the|this) ticket|ticket reply|wrote (in|to us))\b/.test(s)) return 'email';
      if (/^(how (do|does|can) (i|we)|what is|what does|why (do|does|is)|where (do|is)|can (i|we))\b/.test(s.trim())) return 'answer';
      return '';
    }
    function askChannel(q) {
      var old = thread.querySelector('.ax-pick'); if (old) old.remove();
      intro.hidden = true;
      var hint = hintChannel(q), last = store.get('lastChan', '');
      var pick = function (k) { store.set('lastChan', k); box.remove(); S.mode = k; paintModes(); submit(q); };
      var tiles = CHAN.map(function (c, i) {
        var tags = [];
        if (c.k === hint) tags.push(h('span', { class: 'ax-chan-tag sug', text: 'Suggested' }));
        else if (c.k === last) tags.push(h('span', { class: 'ax-chan-tag', text: 'Last used' }));
        return h('button', { type: 'button', role: 'radio', 'aria-checked': 'false', class: 'ax-chan-t' + (c.k === 'answer' ? ' me' : '') + (c.k === hint ? ' sug' : ''), 'data-k': c.k, 'aria-keyshortcuts': String(i + 1), onclick: function () { pick(c.k); } }, [
          h('span', { class: 'ax-chan-ic' }, [icon(c.ic)]),
          h('span', { class: 'ax-chan-tx' }, [h('b', { text: c.t }), h('span', { text: c.d })]),
          h('span', { class: 'ax-chan-side' }, tags.concat([h('kbd', { text: String(i + 1) })]))]);
      });
      var grid = h('div', { class: 'ax-chan-grid', role: 'radiogroup', 'aria-label': 'How should Expert reply?' }, tiles);
      var editB = h('button', { type: 'button', class: 'ax-mini', title: 'Put the question back in the box (Esc)', onclick: function () { cancel(); } }, [icon('edit', 'sm'), h('span', { text: 'Edit question' })]);
      var box = h('div', { class: 'ax-card ax-pick ax-chan', role: 'group', 'aria-label': 'Where is the client?' }, [
        h('div', { class: 'ax-chan-hd' }, [h('span', { class: 'ax-chan-badge' }, [icon('spark', 'sm')]), h('div', null, [h('p', { class: 'ax-pick-q', text: 'Where is the client, so the reply fits?' }), h('p', { class: 'ax-pick-sub', text: 'Expert keeps this channel for the rest of the conversation. You can switch any time below the answer.' })]), h('span', { class: 'ax-sp' }), editB]),
        h('blockquote', { class: 'ax-chan-q', title: q, text: q.length > 220 ? q.slice(0, 220) + '...' : q }),
        grid,
        h('p', { class: 'ax-chan-keys', text: 'Press 1 to 4, or use the arrow keys and Enter.' })]);
      function cancel() { box.remove(); input.value = q; if (!S.thread.length) intro.hidden = false; input.focus(); }
      box.addEventListener('keydown', function (e) {
        if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
        var n = Number(e.key); if (n >= 1 && n <= CHAN.length) { e.preventDefault(); pick(CHAN[n - 1].k); return; }
        if (e.key === 'Escape') { e.preventDefault(); cancel(); return; }
        var at = tiles.indexOf(document.activeElement); if (at < 0) return;
        var mv = { ArrowRight: 1, ArrowDown: 2, ArrowLeft: -1, ArrowUp: -2 }[e.key];
        if (mv) { e.preventDefault(); var to = at + mv; if (to < 0) to += tiles.length; tiles[to % tiles.length].focus(); }
      });
      thread.appendChild(box); box.scrollIntoView({ block: 'end', behavior: 'smooth' });
      var start = tiles.filter(function (t) { return t.getAttribute('data-k') === (hint || last); })[0] || tiles[0];
      start.focus({ preventScroll: true });
    }
    function didYouMean(q, c) {
      var old = thread.querySelector('.ax-pick'); if (old) old.remove(); intro.hidden = true;
      var other = h('input', { class: 'ax-in', type: 'text', placeholder: 'Something else? Type the full name', 'aria-label': 'Someone else' });
      var go = function (name) { box.remove(); S.dymDone = true; submit(name ? q + ' (' + c.term + ' means ' + name + ')' : q); };
      var box = h('div', { class: 'ax-card ax-pick', role: 'group', 'aria-label': 'Did you mean?' }, [
        h('p', { class: 'ax-pick-q', text: 'Did you mean? Several people are called ' + c.term + '.' }),
        h('div', { class: 'ax-row ax-dym' }, c.options.map(function (o) { return h('button', { type: 'button', class: 'gd-btn', onclick: function () { go(o.label + (o.detail ? ', ' + o.detail : '')); } }, [h('b', { text: o.label }), o.detail ? h('span', { class: 'ax-muted', text: ' ' + o.detail }) : null]); })),
        h('div', { class: 'ax-row' }, [other, h('button', { type: 'button', class: 'gd-btn primary', onclick: function () { if (other.value.trim()) go(other.value.trim()); } }, ['Continue']), h('button', { type: 'button', class: 'gd-btn', onclick: function () { go(''); } }, ['Answer without choosing'])])]);
      thread.appendChild(box); box.scrollIntoView({ block: 'end', behavior: 'smooth' });
    }
    // Batch 248 (from Aria): "what was Evan's workload yesterday" is answered from the tool's records, so it skips the channel question.
    var WKRE = /work\s?load|productivity|how (?:busy|productive)|what did .{2,40}? (?:do|work on|handle)|how (?:much|many) (?:work|tickets?|chats?|calls?)\b|\bactivity (?:of|for)\b|\b(?:day|stats|numbers|performance) (?:of|for)\b|(?:tickets?|chats?|calls?) (?:did|has|have) .{2,40}? (?:handle|close|take|answer|do|reply)|\b(?:rc|ringcentral) (?:avail|time)|available time/i;
    function submit(again, fresh, reuse, depthOnce) {
      var q = typeof again === 'string' ? again : input.value.trim();
      var ready = (S.files || []).filter(function (f) { return f.status === 'ready'; });
      if (typeof again !== 'string' && (S.files || []).some(function (f) { return f.status === 'reading'; })) { ctx.toast && ctx.toast('Still reading the attached file. Ask again in a moment.'); return; }
      if (!q && ready.length && typeof again !== 'string') q = 'Read the attached ' + (ready.length > 1 ? 'files' : 'file') + ' and tell me how to handle this.';
      if (!q || S.busy) return;
      var hasTicket = TKRE.test(q) || S.items.some(function (it) { return it.j && it.j.ticket && it.j.ticket.meta; });
      var isWork = !!S.wkAdmin && !reuse && !TKRE.test(q) && WKRE.test(q);
      if (isWork) { S.dymDone = true; }
      // Batch 445: a data report has no client, so it never asks where the client is (answered "just for me")
      if (!S.mode && !hasTicket && /\b(month[- ]?wise|monthly|month by month|by month|per month|week[- ]?wise|weekly|by week|quarter(?:ly| wise)|year[- ]?wise|by year|trend|report|breakdown|totals?)\b/i.test(q) && /\b(clients?|customers?|practices?|accounts?|deals?|tickets?|calls?|chats?|joined|sign[- ]?ups?|churn\w*|left|cancel\w*|revenue|mrr|adit pay|terminals?|escalations?|transactions?)\b/i.test(q)) S.mode = 'answer';
      if (!S.mode && !hasTicket && !reuse && !isWork) { if (typeof again !== 'string') input.value = ''; askChannel(q); return; }
      // Batch 247 (from Aria): a first name shared by several Adit people is confirmed before answering.
      if (!reuse && !S.dymDone && !hasTicket) {
        // Batch 268: the box empties as soon as the question is sent (the check below re-sends it as text, which used to keep it).
        if (typeof again !== 'string') input.value = '';
        S.busy = true;
        ctx.api('/api/guides/expert/did-you-mean', { question: q }).then(function (r) {
          S.busy = false;
          if (r.choice && r.choice.options && r.choice.options.length > 1) { if (typeof again !== 'string') input.value = ''; return didYouMean(q, r.choice); }
          S.dymDone = true; submit(q, fresh, reuse, depthOnce);
        }).catch(function () { S.busy = false; S.dymDone = true; submit(q, fresh, reuse, depthOnce); });
        return;
      }
      S.dymDone = false;
      var nn = thread.querySelector('.ax-newnote'); if (nn) nn.remove();
      if (!ctx.ai) { ctx.toast && ctx.toast('AI is not set up on the server yet.'); return; }
      S.busy = true; send.disabled = true; intro.hidden = true; S.lastQ = q; paintBar();
      if (store.get('fold', null) === null && !S.folded) setFold(true);
      var rec = store.get('recent', []).filter(function (x) { return x !== q; }); rec.unshift(q); store.set('recent', rec.slice(0, 12)); paintRecent();
      thread.appendChild(h('div', { class: 'ax-me' }, [h('span', { class: 'ax-me-mode', text: isWork ? 'Answer' : (reuse ? 'Rewrite for ' : '') + ((MODES.find(function (m) { return m[0] === S.mode; }) || [null, S.mode === 'answer' ? 'Answer' : 'Channel from the ticket'])[1]) + (S.module ? ' · ' + S.module : '') }), h('p', { text: q })]));
      var pg = isWork ? progressWork() : progress(q, !!reuse); thread.appendChild(pg.el); pg.el.scrollIntoView({ block: 'end', behavior: 'smooth' });
      if (typeof again !== 'string') input.value = '';
      var history = S.thread.slice(-6);
      var mode = S.mode, locked = !!S.lockOnce; S.lockOnce = false;
      var depthNow = depthOnce || S.depth, body = { question: q, history: history, mode: mode, module: S.module, useHistory: S.useHistory, fresh: !!fresh, modeLocked: locked, reuse: reuse || 0, depth: depthNow, lazyReview: true, attachments: ready.map(function (f) { return { name: f.name, kind: f.kind, text: f.text }; }) };
      if (ready.length) { S.files = S.files.filter(function (f) { return f.status !== 'ready'; }); paintFiles(); }
      // Batch 273: on a live call two minutes is too long. A quick answer (Help Center, guides, team rules and the ticket, no
      // account lookups) is shown as soon as it is ready, and the full answer replaces it when the lookups finish.
      var holder = pg.el, deepDone = false;
      if (!reuse && !isWork && depthNow !== 'fast') {
        ctx.api('/api/guides/expert/ask', Object.assign({}, body, { depth: 'fast' })).then(function (qj) {
          if (deepDone || !qj || !qj.answer || qj.mode === 'workload') return;
          qj.mode = qj.mode || mode;
          var qc = answerCard(qj, q); qc.classList.add('ax-quick'); var qs = qc.querySelector('.ax-general'); if (qs) qs.remove();
          qc.insertBefore(h('p', { class: 'ax-quickbar', role: 'status' }, [h('span', { class: 'ax-orb sm' }), h('span', null, [h('b', { text: 'Quick answer. ' }), 'Still checking the account, earlier tickets and past cases; the full answer replaces this in a minute or so.'])]), qc.firstChild);
          if (holder.parentNode) { pg.stop(); thread.replaceChild(qc, holder); holder = qc; }
        }).catch(function () {});
      }
      ctx.api('/api/guides/expert/ask', body).then(function (j) {
        deepDone = true; pg.stop(); pg.el = holder;
        if (j.mode === 'report') { j.mode = 'answer'; }
        if (j.mode === 'workload') { var wc = workloadCard(j, q); thread.replaceChild(wc, pg.el); S.lastCard = wc; if (j.workload) { S.items.push({ q: q, mode: 'workload', j: j }); S.thread.push({ role: 'user', content: q }, { role: 'assistant', content: j.workload.text }); } wc.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
        j.mode = j.mode || mode; var card = answerCard(j, q); thread.replaceChild(card, pg.el); S.lastCard = card; S.items.push({ q: q, mode: j.mode, j: j });
        S.thread.push({ role: 'user', content: q }, { role: 'assistant', content: j.answer.brief ? [j.answer.brief.bottom_line].concat(j.answer.brief.found || [], j.answer.brief.reply ? ['Reply: ' + j.answer.brief.reply] : []).join('\n') : [j.answer.answer].concat(j.answer.steps || []).join('\n') });
        card.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }).catch(function (e) { deepDone = true; pg.stop(); if (holder !== pg.el && holder.classList && holder.classList.contains('ax-quick')) { var qb = holder.querySelector('.ax-quickbar'); if (qb) qb.replaceChildren(icon('warn', 'sm'), h('span', { text: 'The full check did not finish (' + (e.message || 'error') + '). This is the quick answer only.' })); return; } thread.replaceChild(h('div', { class: 'ax-card ax-err' }, [icon('warn'), h('span', { text: e.message || 'Something went wrong, try again.' })]), pg.el); })
        .then(function () { S.busy = false; send.disabled = false; paintBar(); input.focus(); });
    }
    function progressWork() {
      var list = h('ol', { class: 'ax-steps' }, ['Finding the agent and the days', 'Reading RingCentral time, tickets, chats, calls and breaks'].map(function (p, i) { return h('li', { class: i === 0 ? 'on' : '' }, [h('i'), p]); }));
      var box = h('div', { class: 'ax-card ax-wait' }, [h('div', { class: 'ax-wait-hd' }, [h('span', { class: 'ax-orb' }), h('b', { text: 'Working on it' })]), list]);
      var tm = setTimeout(function () { list.children[0].className = 'done'; list.children[1].className = 'on'; }, 1200);
      return { el: box, stop: function () { clearTimeout(tm); } };
    }
    function hm(sec) { if (sec == null) return '-'; var m = Math.round(sec / 60); return m < 60 ? m + 'm' : Math.floor(m / 60) + 'h ' + ('0' + (m % 60)).slice(-2) + 'm'; }
    function workloadCard(j, q) {
      if (j.workloadError) return h('div', { class: 'ax-card ax-err', role: 'note' }, [icon('warn'), h('span', { text: j.workloadError })]);
      if (j.workloadChoice) {
        return h('div', { class: 'ax-card ax-pick', role: 'group', 'aria-label': 'Which agent?' }, [h('p', { class: 'ax-pick-q', text: 'Which agent do you mean?' }),
          h('div', { class: 'ax-row ax-dym' }, j.workloadChoice.map(function (o) { return h('button', { type: 'button', class: 'gd-btn', onclick: function () { if (S.busy) return; submit(q + ' (' + o.label + ')'); } }, [h('b', { text: o.label })]); }))]);
      }
      var W = j.workload, D = W.desk, C = W.chats, K = W.calls, R = W.rc, B = W.breaks;
      var tile = function (label, value, sub) { return h('div', { class: 'ax-wk-t' }, [h('span', { class: 'ax-wk-l', text: label }), h('b', { class: 'ax-wk-v', text: value }), sub ? h('span', { class: 'ax-wk-s', text: sub }) : null]); };
      var grp = function (title, ic, tiles, note) { tiles = tiles.filter(Boolean); return tiles.length ? h('section', { class: 'ax-wk-g' }, [h('h4', null, [icon(ic, 'sm'), title]), h('div', { class: 'ax-wk-ts' }, tiles), note ? h('p', { class: 'ax-wk-n', text: note }) : null]) : null; };
      var card = h('article', { class: 'ax-card ax-ans ax-wk' });
      card.appendChild(h('div', { class: 'ax-ans-hd' }, [h('div', { class: 'ax-badges' }, [h('span', { class: 'ax-badge conf-high', title: 'Counted from the records, not written by AI' }, ['From the records']), h('span', { class: 'ax-badge mod' }, [W.period.label])]), h('span', { class: 'ax-sp' }), copyBtn(W.text, 'Copy all')]));
      card.appendChild(h('p', { class: 'ax-lead', text: W.headline }));
      [grp('Time', 'clock', [R ? tile('RingCentral available', hm(R.availSec), R.source === 'presence' ? 'presence data' : 'from first Take all calls') : null, R ? tile('RingCentral unavailable', hm(R.unavailSec)) : null, W.scrinSec != null ? tile('scrin.io tracked', hm(W.scrinSec)) : null, C && C.availSec ? tile('Online in SalesIQ', hm(C.availSec)) : null]),
        grp('Tickets (Zoho Desk)', 'ticket', D ? [tile('Handled', String(D.handled), D.newT + ' new, ' + D.followup + ' follow-up'), tile('Replied', String(D.replied)), tile('Closed', String(D.closed)), tile('Transferred', String(D.transferred), D.reassigned ? D.reassigned + ' reassigned' : ''), tile('Open now', String(D.open)),
          D.avgHandleHours != null ? tile('Avg handle', D.avgHandleHours + ' h') : null, D.fcr != null ? tile('FCR', Math.round(D.fcr) + '%') : null, D.csat != null ? tile('CSAT', Math.round(D.csat) + '%') : null] : []),
        grp('Chats and calls', 'chat', [C ? tile('Chats', String(C.count), C.avgRespSec != null ? 'picked up in ' + Math.round(C.avgRespSec) + 's avg' : '') : null, K ? tile('Calls', String(K.total), K.inbound + ' in, ' + K.outbound + ' out') : null, K && K.missed ? tile('Missed calls', String(K.missed)) : null, K && K.talkSec ? tile('Talk time', hm(K.talkSec)) : null]),
        grp('Breaks', 'pause', B && B.items.length ? B.items.map(function (b) { return tile(b.type, hm(b.min * 60), b.status === 'exceeded' ? 'over the limit' : b.status === 'warning' ? 'near the limit' : ''); }) : [tile('Breaks', B ? 'None logged' : '-')]),
        W.review && (W.review.review_valid || W.review.review_invalid || W.review.moved_no_review || W.review.review_pending) ? grp('Transfer reviews', 'shield', [tile('Valid', String(W.review.review_valid)), tile('Not valid', String(W.review.review_invalid)), tile('Moved without review', String(W.review.moved_no_review)), tile('Waiting for a verdict', String(W.review.review_pending), 'now, any day')]) : null
      ].forEach(function (g) { if (g) card.appendChild(g); });
      if (W.limits && W.limits.length) card.appendChild(h('details', { class: 'ax-lim' }, [h('summary', { text: 'Limits (' + W.limits.length + ')' }), h('ul', null, W.limits.map(function (x) { return h('li', { text: x }); }))]));
      if (W.sources && W.sources.length) card.appendChild(h('p', { class: 'ax-wk-src', text: 'Counted from: ' + W.sources.join(', ') + '. Days are Central time.' }));
      var nm = W.agent.name, fu = ['yesterday', 'this week', 'last week', 'this month'].filter(function (p) { return W.period.label.indexOf(p) !== 0; }).slice(0, 3);
      card.appendChild(h('div', { class: 'ax-fu' }, fu.map(function (p) { var t = 'What was ' + nm + '\'s workload ' + p + '?'; return h('button', { type: 'button', class: 'ax-chip', onclick: function () { if (!S.busy) submit(t); } }, [t]); })));
      return card;
    }
    function workloadPicker() {
      var box = h('div', { class: 'ax-wkp', hidden: true });
      ctx.api('/api/guides/expert/workload/agents').then(function (r) {
        S.wkAdmin = !!r.admin; if (!r.admin || !r.agents || !r.agents.length) return;
        var who = h('select', { class: 'ax-in', 'aria-label': 'Agent' }, r.agents.map(function (a) { return h('option', { value: a.name, text: a.email === r.me ? a.name + ' (me)' : a.name }); }));
        var per = h('select', { class: 'ax-in', 'aria-label': 'Days' }, [['today', 'Today'], ['yesterday', 'Yesterday'], ['this week', 'This week'], ['last week', 'Last week'], ['this month', 'This month'], ['last month', 'Last month']].map(function (p) { return h('option', { value: p[0], text: p[1] }); }));
        var go = h('button', { type: 'button', class: 'gd-btn primary' }, ['Show']);
        go.addEventListener('click', function () { if (S.busy) return; submit('What was ' + who.value + '\'s workload ' + per.value + '?'); });
        box.appendChild(h('span', { class: 'ax-wkp-l' }, [icon('clock', 'sm'), 'Agent workload']));
        box.appendChild(who);
        box.appendChild(per); box.appendChild(go); box.hidden = false;
      }).catch(function () {});
      return box;
    }
  // Batch 413: tables, bar charts and flowcharts Expert returns with an answer (account audits, processes, comparisons).
  function visualsBox(vs) {
    var wrap = h('div', { class: 'ax-vis' });
    vs.forEach(function (v) {
      var fig = h('figure', { class: 'ax-vfig' }, [h('figcaption', { text: v.title || '' })]);
      if (v.type === 'table') {
        var tb = h('table', { class: 'ax-vtab' }, [h('thead', null, [h('tr', null, v.columns.map(function (c) { return h('th', { scope: 'col', text: c }); }))]),
          h('tbody', null, v.rows.map(function (r) { return h('tr', null, r.map(function (c) { return h('td', null, [linkTickets(String(c))]); })); }))]);
        fig.appendChild(h('div', { class: 'ax-vscroll' }, [tb]));
      } else if (v.type === 'bar') {
        var max = Math.max.apply(null, v.values.concat([1]));
        fig.appendChild(h('div', { class: 'ax-vbars', role: 'img', 'aria-label': (v.title || 'Chart') + ': ' + v.labels.map(function (l, i) { return l + ' ' + v.values[i]; }).join(', ') },
          v.labels.map(function (l, i) { return h('div', { class: 'ax-vbar' }, [h('span', { class: 'ax-vbl', text: l }), h('span', { class: 'ax-vtrack' }, [h('span', { class: 'ax-vfill', style: 'width:' + Math.max(2, Math.round(100 * v.values[i] / max)) + '%' })]), h('span', { class: 'ax-vval', text: String(v.values[i]) })]); })));
      } else if (v.type === 'flow') {
        fig.appendChild(h('ol', { class: 'ax-vflow' }, v.steps.map(function (st, i) { return h('li', { class: /\?\s*$/.test(st) ? 'ax-vq' : '' }, [h('span', { class: 'ax-vn', text: String(i + 1) }), h('span', null, [linkTickets(st)])]); })));
      }
      wrap.appendChild(fig);
    });
    return wrap;
  }
    function section(ic, title, kids, cls) { return h('section', { class: 'ax-sec ' + (cls || '') }, [h('h4', null, [icon(ic), title])].concat(kids)); }
    function copyBtn(text, label, rich) { var b = h('button', { type: 'button', class: 'ax-mini' }, [icon('copy', 'sm'), label || 'Copy']); b.addEventListener('click', function () { (rich ? copyRich : copy)(text, b); }); return b; }
    function reportBox(R) {
      var box = h('div', { class: 'ax-rep' }, [h('h3', { class: 'ax-rep-t', text: R.title || 'Ticket report' }), h('p', { class: 'ax-say ax-rep-a' }, [linkTickets(R.answer || '')]),
        R.assumptions ? h('p', { class: 'ax-unk', text: 'How it was read: ' + R.assumptions }) : null,
        R.cannot ? h('p', { class: 'ax-unk', text: 'Could not answer: ' + R.cannot }) : null,
        (R.limits || []).length ? h('p', { class: 'ax-unk', text: R.limits.join(' ') }) : null]);
      (R.results || []).forEach(function (x) {
        if (x.error) { box.appendChild(h('p', { class: 'ax-unk', text: x.purpose + ': could not be read' })); return; }
        if (!x.rows || !x.rows.length || !x.columns || !x.columns.length) return;
        var cols = x.columns.filter(function (c) { return c !== 'url' && c !== 'web_url'; }).slice(0, 8);
        var cell = function (row, c) {
          var v = row[c]; if (v == null) return '';
          if ((c === 'ticket' || c === 'ticket_number') && (row.url || row.web_url)) return h('a', { href: row.url || row.web_url, target: '_blank', rel: 'noopener', text: String(v).charAt(0) === '#' ? v : '#' + v });
          if (typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v)) return new Date(v).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
          return String(v);
        };
        var tbl = h('table', { class: 'ax-rep-tbl' }, [h('thead', null, [h('tr', null, cols.map(function (c) { return h('th', { scope: 'col', text: c.replace(/_/g, ' ') }); }))]),
          h('tbody', null, x.rows.slice(0, 100).map(function (row) { return h('tr', null, cols.map(function (c) { var v = cell(row, c); return h('td', null, [v]); })); }))]);
        box.appendChild(h('div', { class: 'ax-rep-r' }, [h('h4', { text: x.purpose + (x.rows.length > 100 ? ' (first 100 of ' + x.rows.length + ')' : '') }), h('div', { class: 'ax-rep-scroll' }, [tbl])]));
      });
      box.appendChild(h('p', { class: 'ax-unk', text: 'From ' + (R.source || 'Ticket hygiene') + '. For charts and follow-up questions, open Ticket hygiene > Ask AI.' }));
      box.appendChild(h('div', { class: 'ax-row' }, [copyBtn(R.answer || '', 'Copy answer', true)]));
      return box;
    }
    function answerCard(j, q) {
      var a = j.answer || {}, conf = a.confidence || 'medium';
      var badges = h('div', { class: 'ax-badges' }, [
        h('span', { class: 'ax-badge conf-' + conf, title: 'How sure the answer is, given the sources' }, [conf === 'high' ? 'High confidence' : conf === 'low' ? 'Low confidence' : 'Medium confidence']),
        j.verified ? h('span', { class: 'ax-badge ver', title: j.review && j.review.issues && j.review.issues.length ? 'Second check: ' + j.review.issues.join('; ') : 'A second AI checked every step against the sources' }, [icon('shield', 'sm'), j.review && j.review.verdict === 'fixed' ? 'Double-checked and corrected' : 'Double-checked']) : null,
        !j.found ? h('span', { class: 'ax-badge conf-low' }, ['Not in the sources']) : null,
        j.plan && j.plan.module ? h('span', { class: 'ax-badge mod' }, [j.plan.module]) : null,
        j.depth === 'fast' ? h('span', { class: 'ax-badge mod', title: 'A quick answer: no wider searches and no second check' }, ['Fast']) : null,
        j.depth === 'fast' ? h('button', { type: 'button', class: 'ax-mini', title: 'Ask the same question again with the full review', onclick: function () { if (S.busy) return; submit(q, true, 0, 'thinking'); } }, [icon('refresh', 'sm'), 'Think it through']) : null]);
      var card = h('article', { class: 'ax-card ax-ans' + (j.found ? '' : ' nf') });
      card.appendChild(h('div', { class: 'ax-ans-hd' }, [badges, h('span', { class: 'ax-sp' }), copyBtn(plain(a, j), 'Copy all')]));
      // Batch 271: the short answer comes first (bottom line, what was found, one reply to paste); the rest is one click away.
      var B = a.brief, outer = card;
      // Batch 288: team-wide list and count answers come from Ticket hygiene: the answer, then each result as a table.
      if (j.report) { card.appendChild(reportBox(j.report)); card.appendChild(feedbackRow(j, q)); return card; }
      if (j.scope === 'general') card.appendChild(h('p', { class: 'ax-general', role: 'note' }, [icon('warn', 'sm'), h('span', null, [h('b', { text: 'General answer. ' }), 'Not checked against a client. Add the ticket number, deal or account name for an answer based on their record.'])]));
      if (B) {
        if (B.bottom_line) card.appendChild(h('p', { class: 'ax-lead ax-bl' }, [linkTickets(B.bottom_line)]));
        if (B.found && B.found.length) card.appendChild(section('search', 'What I found', [h('ul', { class: 'ax-found' }, B.found.map(function (f) { return h('li', null, [linkTickets(f)]); }))]));
        if (a.visuals && a.visuals.length) card.appendChild(visualsBox(a.visuals)); // Batch 413
        if (B.reply) card.appendChild(section('chat', B.reply_label || 'Reply', [h('blockquote', { class: 'ax-say' }, [B.reply]), h('div', { class: 'ax-row' }, [copyBtn(B.reply, 'Copy reply', true)])], 'say'));
        (B.replies || []).forEach(function (r) { card.appendChild(section('chat', r.label || 'Message', [h('blockquote', { class: 'ax-say' }, [r.text]), h('div', { class: 'ax-row' }, [copyBtn(r.text, 'Copy', true)])], 'say')); });
        if (B.unknown && B.unknown.length) card.appendChild(h('p', { class: 'ax-unk' }, [h('b', { text: 'Could not check: ' }), B.unknown.join(' ')]));
        var full = h('details', { class: 'ax-full' }, [h('summary', null, [icon('list', 'sm'), 'Show full review (steps, private note, sources)'])]);
        card.appendChild(full); card = full;
        // Batch 274: the ticket review is written the first time the agent opens the full review.
        if (j.reviewLater && j.ticket && j.ticket.meta && j.logId) full.addEventListener('toggle', function () {
          if (!full.open || full.dataset.rv) return; full.dataset.rv = '1';
          var old = full.querySelector('.ax-tk'), wait = h('p', { class: 'ax-quickbar', role: 'status' }, [h('span', { class: 'ax-orb sm' }), 'Writing the ticket review (about a minute)...']);
          if (old) old.after(wait); else full.insertBefore(wait, full.children[1] || null);
          ctx.api('/api/guides/expert/review', { logId: j.logId }).then(function (r) { a.ticket = r.review; var nb = ticketBox(j.ticket, r.review); if (old && old.parentNode) old.replaceWith(nb); else full.insertBefore(nb, wait); wait.remove(); })
            .catch(function (e) { full.dataset.rv = ''; wait.replaceChildren(icon('warn', 'sm'), h('span', { text: (e.message || 'Could not write the review') + '. Close and open again to retry.' })); });
        });
      }
      if (j.live) card.appendChild(liveBox(j.live));
      if (j.ticket) card.appendChild(ticketBox(j.ticket, a.ticket));
      if (j.unverified && j.unverified.length) card.appendChild(h('p', { class: 'ax-unv', role: 'note' }, [icon('warn', 'sm'), 'Not found in what Expert read, so treat as unverified: ' + j.unverified.map(function (n) { return '#' + n; }).join(', ')]));
      if (j.investigation && j.investigation.summary) card.appendChild(invBox(j.investigation));
      if (j.precedent && j.precedent.summary) card.appendChild(invBox(j.precedent, 'Expert checked how the team solved this before'));
      if (j.pattern && j.pattern.summary) card.appendChild(invBox(j.pattern, 'Expert checked other practices and past cases'));
      if (j.modeNote) card.appendChild(h('p', { class: 'ax-modenote' }, [icon('bulb', 'sm'), j.modeNote]));
      card.appendChild(h('p', { class: B ? 'ax-lead ax-sub' : 'ax-lead' }, [linkTickets(a.answer || '')]));
      if (a.checks && a.checks.length) card.appendChild(section('search', j.plan && j.plan.intent === 'troubleshoot' ? 'Check first' : 'Check or ask first', [h('ul', { class: 'ax-checks' }, a.checks.map(function (c) { return h('li', null, [linkTickets(c)]); }))]));
      if (a.steps && a.steps.length) card.appendChild(section('list', 'Steps', [h('ol', { class: 'ax-ol' }, a.steps.map(function (s) { return h('li', null, [linkTickets(String(s).replace(/^\d+[.)]\s*/, ''))]); })), h('div', { class: 'ax-row' }, [copyBtn(a.steps.map(function (s, i) { return (i + 1) + '. ' + String(s).replace(/^\d+[.)]\s*/, ''); }).join('\n'), 'Copy steps')])]));
      if (a.say) {
        var sl = SAY[j.mode] || ['What to tell the client', 'Copy message'];
        var withLink = j.share && j.mode !== 'call' ? [copyBtn(j.mode === 'email' || j.mode === 'reply' ? withHelp(a.say, j.share.url) : a.say + '\n\n' + j.share.url, j.mode === 'email' ? 'Copy email with Help Center link' : 'Copy with Help Center link', j.mode === 'email' || j.mode === 'reply')] : [];
        var other = MODES.filter(function (m) { return m[0] !== j.mode; }).map(function (m) { return h('button', { type: 'button', class: 'ax-mini', title: 'Ask again for ' + m[1].toLowerCase(), onclick: function () { if (S.busy) return; S.mode = m[0]; S.lockOnce = true; paintModes(); submit(q, false, j.logId || 0); } }, [icon('refresh', 'sm'), 'For ' + m[1].toLowerCase()]); });
        card.appendChild(section(j.mode === 'call' ? 'phone' : 'chat', sl[0], [h('blockquote', { class: 'ax-say' + (j.mode === 'call' ? ' call' : '') }, [a.say]), h('div', { class: 'ax-row' }, [copyBtn(a.say, sl[1], j.mode === 'email' || j.mode === 'reply')].concat(withLink).concat([h('span', { class: 'ax-sp' })]).concat(other))], 'say'));
      }
      if (!a.say && j.found !== false && j.logId) card.appendChild(h('div', { class: 'ax-row ax-rechan' }, [h('span', { class: 'ax-pick-sub', text: 'Need a reply for the client?' })].concat(MODES.map(function (m) { return h('button', { type: 'button', class: 'ax-mini', title: 'Write it for ' + m[1].toLowerCase() + ', from what was already found', onclick: function () { if (S.busy) return; S.mode = m[0]; S.lockOnce = true; paintModes(); submit(q, false, j.logId); } }, [icon('refresh', 'sm'), 'For ' + m[1].toLowerCase()]); }))));
      if (a.note) card.appendChild(section('edit', 'Private note for Zoho Desk', [h('pre', { class: 'ax-note' }, [a.note]), h('div', { class: 'ax-row' }, [copyBtn(a.note, 'Copy private note', true)])], 'note'));
      if (a.owner) card.appendChild(section('user', 'Who owns it', [h('p', { class: 'ax-owner' }, [h('b', { text: a.owner.who || 'T1' }), a.owner.when ? h('span', { text: ' · ' + a.owner.when }) : null])], 'own'));
      if (j.rulesUsed && j.rulesUsed.length) card.appendChild(h('p', { class: 'ax-rules' }, [icon('rule', 'sm'), 'Team rule applied: ' + j.rulesUsed.join('; ')]));
      if (a.cautions && a.cautions.length) card.appendChild(section('warn', 'Heads up', [h('ul', null, a.cautions.map(function (c) { return h('li', { text: c }); }))], 'warn'));
      if (j.share) card.appendChild(h('div', { class: 'ax-share' }, [icon('link'), h('span', null, ['Send the client: ', h('a', { href: j.share.url, target: '_blank', rel: 'noopener', text: j.share.title })]), h('span', { class: 'ax-sp' }), copyBtn(j.share.url, 'Copy link')]));
      if (j.images && j.images.length) card.appendChild(shotsBox(j.images));
      if (j.sources && j.sources.length) card.appendChild(sourcesBox(j.sources));
      if ((j.trace && j.trace.length) || a.basis) card.appendChild(howBox(j, a));
      card = outer;
      if (a.follow_ups && a.follow_ups.length) card.appendChild(h('div', { class: 'ax-fu' }, a.follow_ups.map(function (f) { return h('button', { type: 'button', class: 'ax-chip', onclick: function () { input.value = f; submit(); } }, [f]); })));
      card.appendChild(feedbackRow(j, q));
      return card;
    }
    // Batch 189: the ticket review: where the ticket stands, what the client waits for, what to do better, the timeline and earlier tickets.
    function ticketBox(T, R) {
      if (T.error) return h('div', { class: 'ax-tk ax-tk-err', role: 'note' }, [icon('warn'), h('span', { text: 'Ticket #' + T.number + ' could not be read: ' + T.error })]);
      var M = T.meta || {}, when = function (iso) { if (!iso) return ''; var d = new Date(iso); return d.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); };
      var tk = function (n, txt) { return h('a', { href: '/guides/ticket/' + n, target: '_blank', rel: 'noopener', text: txt || '#' + n }); };
      var facts = [M.status, M.channel, M.owner ? 'Owner ' + M.owner : 'Unassigned', M.team, M.account, M.module, M.reopened ? 'Reopened ' + M.reopened + 'x' : '', 'Opened ' + when(M.created)].filter(Boolean);
      var box = h('section', { class: 'ax-tk' }, [h('div', { class: 'ax-tk-hd' }, [icon('ticket'), h('b', null, ['Ticket ', tk(M.number), ': ', M.subject || '']), h('span', { class: 'ax-sp' }),
        R && R.sentiment ? h('span', { class: 'ax-badge s-' + String(R.sentiment).toLowerCase().split(/\W/)[0], text: 'Client: ' + R.sentiment }) : null]),
        h('p', { class: 'ax-tk-facts', text: facts.join(' · ') })]);
      var C = T.crm;
      if (C) { var cf = [C.stage ? 'Stage ' + C.stage : '', C.csm ? 'CSM ' + C.csm : '', C.ob ? 'OB ' + C.ob : '', C.escalation && !/^none$/i.test(C.escalation) ? 'Escalation: ' + C.escalation : '', C.risk ? 'Risk ' + C.risk : '', C.contractEnd ? 'Contract ends ' + C.contractEnd : '', C.health ? 'Health ' + C.health : '', C.mood ? 'Mood ' + C.mood : '', C.fcr != null ? 'FCR ' + C.fcr + '%' : '', C.csat != null ? 'CSAT ' + C.csat + '%' : ''].filter(Boolean);
        if (cf.length) box.appendChild(h('p', { class: 'ax-tk-facts ax-tk-crm', text: 'CRM: ' + cf.join(' · ') })); }
      if (T.related && T.related.length) box.appendChild(h('p', { class: 'ax-tk-facts' }, ['Also read: '].concat(T.related.map(function (r, i) { return h('span', null, [i ? ', ' : '', tk(r.number), ' ' + (r.subject || '')]); }))));
      if (R) {
        // Batch 240 (from Aria): verdict, evidence-backed findings, the same problem at other practices, the fix check,
        // ranked actions and what the data could not show.
        if (R.verdict) box.appendChild(h('p', { class: 'ax-tk-verdict' }, [h('b', { text: R.verdict }), R.confidence ? h('span', { class: 'ax-badge conf-' + R.confidence, text: R.confidence.charAt(0).toUpperCase() + R.confidence.slice(1) + ' confidence' }) : null]));
        if (R.summary) box.appendChild(h('p', { class: 'ax-tk-sum', text: R.summary }));
        if (R.findings && R.findings.length) box.appendChild(h('div', { class: 'ax-fds' }, R.findings.map(function (f, i) {
          var row = function (k, v) { return v ? h('div', { class: 'ax-fd-r' }, [h('dt', { text: k }), h('dd', null, [linkTickets(v)])]) : null; };
          return h('section', { class: 'ax-fd' }, [h('h5', null, [h('span', { class: 'ax-fd-n', text: 'Finding ' + (i + 1) }), f.title]), h('dl', null, [row('Evidence', f.evidence), row('Likely cause', f.driver), row('Impact', f.impact), row('Do', f.recommendation), row('Confidence', f.confidence)])]);
        })));
        if (R.cluster && R.cluster.length) box.appendChild(h('div', { class: 'ax-cl' }, [h('h5', null, [icon('warn', 'sm'), 'Same problem at other practices (' + R.cluster.length + ')']),
          h('table', { class: 'ax-cl-t' }, [h('thead', null, [h('tr', null, ['Ticket', 'Practice', 'Status', 'Note'].map(function (x) { return h('th', { scope: 'col', text: x }); }))]),
            h('tbody', null, R.cluster.map(function (c) { return h('tr', null, [h('td', null, [tk(c.number)]), h('td', { text: c.account }), h('td', { text: c.status }), h('td', { text: c.note })]); }))])]));
        if (R.fix_check || R.classification) box.appendChild(h('dl', { class: 'ax-tk-kv' }, [['Fix check', R.fix_check], ['Classification', R.classification]].filter(function (x) { return x[1]; }).map(function (x) { return h('div', null, [h('dt', { text: x[0] }), h('dd', null, [linkTickets(x[1])])]); })));
        var rp = R.repeat && (R.repeat.note || R.repeat.same_issue) ? ('Same issue ' + (R.repeat.same_issue || '0') + ', same area ' + (R.repeat.same_area || '0') + ' in 12 months' + (R.repeat.note ? '. ' + R.repeat.note : '')) : '';
        var kv = [['Reply goes to', R.reply_to], ['Happened before?', rp], ['Waiting for', R.waiting], ['Stage', R.stage], ['Risk', R.risk]].filter(function (x) { return x[1]; });
        if (kv.length) box.appendChild(h('dl', { class: 'ax-tk-kv' }, kv.map(function (x) { return h('div', null, [h('dt', { text: x[0] }), h('dd', { text: x[1] })]); })));
        var KIND = { immediate: 'Now', investigate: 'Investigate', process: 'Process', coaching: 'Coaching' };
        var acts = (R.actions || []).map(function (a) { return (a.kind ? KIND[a.kind] + ': ' : '') + a.text + (a.who ? ' (' + a.who + ')' : ''); });
        var cols = [[acts.length ? 'Recommended actions' : 'Next best steps', acts.length ? acts : R.next, 'list', 'ol'], ['Do better', R.improve, 'warn', 'ul'], ['Went well', R.went_well, 'check', 'ul']].filter(function (x) { return x[1] && x[1].length; });
        if (cols.length) box.appendChild(h('div', { class: 'ax-tk-cols' }, cols.map(function (c) { return h('div', { class: 'ax-tk-col' }, [h('h5', null, [icon(c[2], 'sm'), c[0]]), h(c[3], null, c[1].map(function (x) { return h('li', { text: x }); }))]); })));
        if (R.limits && R.limits.length) box.appendChild(h('details', { class: 'ax-lim' }, [h('summary', { text: 'What the data could not show (' + R.limits.length + ')' }), h('ul', null, R.limits.map(function (x) { return h('li', { text: x }); }))]));
      }
      if (T.timeline && T.timeline.length) {
        var tl = h('details', { class: 'ax-tk-tl' }, [h('summary', { text: 'Timeline (' + (T.msgCount || 0) + ' message' + (T.msgCount === 1 ? '' : 's') + ', ' + (T.commentCount || 0) + ' internal note' + (T.commentCount === 1 ? '' : 's') + (T.images ? ', ' + T.images + ' screenshot' + (T.images === 1 ? '' : 's') + ' read' : '') + (!T.images && T.imageInfo && T.imageInfo.found ? ', screenshots could not be read' : '') + ')' })]);
        tl.appendChild(h('ol', null, T.timeline.map(function (e) { return h('li', { class: 'k-' + e.kind }, [h('time', { text: when(e.at) }), h('b', { text: e.kind === 'event' ? 'Update' : e.kind === 'comment' ? 'Note · ' + e.who : e.who + (e.channel ? ' · ' + String(e.channel).toLowerCase() : '') }), h('span', { text: e.text })]); })));
        box.appendChild(tl);
      }
      if (T.prior && T.prior.length) box.appendChild(h('details', { class: 'ax-tk-tl' }, [h('summary', { text: 'Earlier tickets from this client (' + T.prior.length + ')' }),
        h('ul', { class: 'ax-tk-prior' }, T.prior.map(function (p) { return h('li', null, [tk(p.number), h('span', { text: ' ' + p.subject }), h('em', { text: ' ' + [p.status, when(p.created)].filter(Boolean).join(' · ') })]); }))]));
      return box;
    }
    function liveBox(L) {
      var ago = function (iso) { var m = Math.round((Date.now() - Date.parse(iso)) / 60000); return m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
      return h('div', { class: 'ax-live', role: 'alert' }, [
        h('div', { class: 'ax-live-hd' }, [icon('warn'), h('b', { text: 'Possible outage: ' + L.today + ' similar ticket' + (L.today === 1 ? '' : 's') + ' in the last 24 hours' + (L.offices ? ' from ' + L.offices + ' offices' : '') }),
          h('span', { class: 'ax-muted', text: L.count + ' in 48 hours' })]),
        h('p', { text: 'Confirm with your lead or the incident channel whether there is a known issue before troubleshooting, and link this ticket to the ones below.' }),
        h('div', { class: 'ax-live-tk' }, L.tickets.map(function (t) { return h('a', { href: '/guides/ticket/' + t.number, target: '_blank', rel: 'noopener', title: t.subject }, [h('b', { text: '#' + t.number }), h('span', { text: t.subject }), h('em', { text: ago(t.at) })]); }))]);
    }
    function plain(a, j) {
      var out = [];
      if (a.brief) { var b = a.brief; out.push(b.bottom_line || ''); if (b.found && b.found.length) out.push('', 'What I found:', b.found.map(function (f) { return '- ' + f; }).join('\n')); if (b.reply) out.push('', (b.reply_label || 'Reply') + ':', b.reply); (b.replies || []).forEach(function (r) { out.push('', (r.label || 'Message') + ':', r.text); }); if (b.unknown && b.unknown.length) out.push('', 'Could not check: ' + b.unknown.join(' ')); return out.join('\n').trim(); }
      if (a.ticket) { out.push('Ticket #' + ((j.ticket && j.ticket.meta && j.ticket.meta.number) || '') + ': ' + (a.ticket.verdict ? a.ticket.verdict + ' ' : '') + a.ticket.summary);
        (a.ticket.findings || []).forEach(function (f, i) { out.push('Finding ' + (i + 1) + ': ' + f.title + (f.evidence ? ' Evidence: ' + f.evidence : '') + (f.recommendation ? ' Do: ' + f.recommendation : '')); });
        if (a.ticket.cluster && a.ticket.cluster.length) out.push('Same problem at other practices: ' + a.ticket.cluster.map(function (c) { return '#' + c.number + ' ' + c.account + ' (' + c.status + ')'; }).join('; ')); if (a.ticket.waiting) out.push('Waiting for: ' + a.ticket.waiting); if (a.ticket.next && a.ticket.next.length) out.push('Next: ' + a.ticket.next.join('; ')); if (a.ticket.improve && a.ticket.improve.length) out.push('Do better: ' + a.ticket.improve.join('; ')); out.push(''); }
      out.push(a.answer);
      if (a.checks && a.checks.length) out.push('', 'Check first:', a.checks.map(function (c) { return '- ' + c; }).join('\n'));
      if (a.steps && a.steps.length) out.push('', 'Steps:', a.steps.map(function (s, i) { return (i + 1) + '. ' + String(s).replace(/^\d+[.)]\s*/, ''); }).join('\n'));
      if (a.say) out.push('', 'To the client:', a.say);
      if (a.note) out.push('', 'Private note:', a.note);
      if (a.owner) out.push('', 'Owner: ' + a.owner.who + (a.owner.when ? ' (' + a.owner.when + ')' : ''));
      if (j.share) out.push('', 'Help Center: ' + j.share.url);
      return out.join('\n');
    }
    var TYPE = { kb: ['Help Center', 'book'], guide: ['Guide', 'book'], case: ['Solved ticket', 'ticket'], call: ['Support call', 'phone'], rule: ['Team rule', 'rule'], note: ['Team note', 'rule'], update: ['Update', 'news'], review: ['Reviewer decision', 'shield'], qa: ['QA rule', 'rule'], learned: ['Answered before', 'spark'] };
    // Batch 236: what Expert looked up itself, and how, so the agent can trust (and check) the facts.
    function invBox(inv, label) {
      var secs = Math.max(1, Math.round((inv.ms || 0) / 1000));
      var box = h('details', { class: 'ax-inv' }, [h('summary', null, [icon('search', 'sm'), h('span', { text: label ? label + ' (' + inv.steps.length + ' lookup' + (inv.steps.length === 1 ? '' : 's') + ', ' + secs + 's)' : inv.reused ? 'Expert used what it looked up earlier in Desk and CRM for this ticket' : 'Expert looked this up in Desk and CRM (' + inv.steps.length + ' lookup' + (inv.steps.length === 1 ? '' : 's') + ', ' + secs + 's)' })])]);
      if (inv.summary) box.appendChild(h('pre', { class: 'ax-inv-sum' }, [linkTickets(inv.summary)]));
      box.appendChild(h('ol', { class: 'ax-inv-steps' }, inv.steps.map(function (s) { return h('li', { class: s.ok ? '' : 'bad', text: s.what + (s.ok ? '' : ' (no result)') }); })));
      return box;
    }
    // Batch 244 (from Aria's reasoning panel): how the answer was worked out: what came straight from the record, what
    // is Expert's own inference, what it looked for and did not find, and each step it took with its time.
    function howBox(j, a) {
      var B = a.basis || {}, secs = function (ms) { return ms >= 1000 ? Math.round(ms / 100) / 10 + 's' : ms ? '<1s' : ''; };
      var box = h('details', { class: 'ax-how' }, [h('summary', null, [icon('search', 'sm'), h('span', { text: 'How Expert worked it out' + (j.ms ? ' · ' + secs(j.ms) : '') + (a.confidence ? ' · ' + a.confidence + ' confidence' : '') })])]);
      var grp = function (title, list) { return list && list.length ? h('div', { class: 'ax-how-g' }, [h('h5', { text: title }), h('ul', null, list.map(function (x) { return h('li', null, [linkTickets(x)]); }))]) : null; };
      [grp('Read straight from the record', B.from_record), grp('Expert\'s own inference', B.inferred), grp('Looked for and did not find', B.checked_empty)].forEach(function (g) { if (g) box.appendChild(g); });
      if (j.trace && j.trace.length) box.appendChild(h('div', { class: 'ax-how-g' }, [h('h5', { text: 'Steps' }), h('ol', { class: 'ax-how-steps' }, j.trace.map(function (t) { return h('li', null, [h('span', { text: t.step }), t.ms ? h('span', { class: 'ax-muted', text: secs(t.ms) }) : null]); }))]));
      return box;
    }
    // Batch 380: screenshots from the Help Center articles and team notes the answer used; click to see one full size.
    var shotLb = null;
    function closeShot() { if (!shotLb) return; var el = shotLb; shotLb = null; el.classList.remove('on'); setTimeout(function () { el.remove(); }, 180); }
    function openShot(src, alt, caption) {
      closeShot();
      var x = h('button', { type: 'button', class: 'ax-lc-lbx', 'aria-label': 'Close' }, [icon('x')]);
      shotLb = h('div', { class: 'ax-lc-lb', role: 'dialog', 'aria-modal': 'true', 'aria-label': alt || 'Screenshot' }, [h('figure', {}, [h('img', { src: src, alt: alt || '' }), caption ? h('figcaption', { text: caption }) : null]), x]);
      shotLb.addEventListener('click', function (e) { if (e.target === shotLb || e.target.closest('.ax-lc-lbx')) closeShot(); });
      document.body.appendChild(shotLb); requestAnimationFrame(function () { if (shotLb) shotLb.classList.add('on'); }); x.focus();
    }
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && shotLb) closeShot(); });
    function shotsBox(list) {
      var grid = h('div', { class: 'ax-shots' });
      list.forEach(function (m) {
        var cap = (m.alt ? m.alt + ' · ' : '') + (m.title || '');
        var img = h('img', { src: m.src, alt: m.alt || ('Screenshot from ' + (m.title || 'the Help Center')), loading: 'lazy' });
        var b = h('button', { type: 'button', class: 'ax-shotb', title: 'Open full size' }, [img]);
        img.addEventListener('error', function () { fig.remove(); if (!grid.children.length) wrap.remove(); });
        b.addEventListener('click', function () { openShot(m.src, m.alt || '', cap); });
        var fig = h('figure', null, [b, h('figcaption', null, [m.url ? h('a', { href: m.url, target: '_blank', rel: 'noopener', text: m.title || 'Help Center' }) : (m.title || '')])]);
        grid.appendChild(fig);
      });
      var wrap = section('image', 'Screenshots', [grid], 'shots');
      return wrap;
    }
    function sourcesBox(list) {
      var box = h('details', { class: 'ax-srcs' }, [h('summary', null, [h('span', { text: 'Sources (' + list.length + ')' }), h('span', { class: 'ax-src-types' }, uniq(list.map(function (s) { return s.type; })).map(function (t) { return h('span', { class: 'ax-st t-' + t, text: (TYPE[t] || [t])[0] }); }))])]);
      var ul = h('ul');
      list.forEach(function (s) {
        var t = TYPE[s.type] || [s.type, 'book'], main;
        if (s.type === 'kb') main = h('button', { type: 'button', class: 'ax-src-t', onclick: function () { ctx.openArticle(s.id); } }, [s.title + (s.section ? ' › ' + s.section : '')]);
        else if (s.type === 'guide') main = h('button', { type: 'button', class: 'ax-src-t', onclick: function () { ctx.go(s.doc, s.id); } }, [s.title]);
        else if ((s.type === 'case' || s.type === 'review') && s.number) main = h('a', { class: 'ax-src-t', href: '/guides/ticket/' + s.number, target: '_blank', rel: 'noopener', text: (s.type === 'case' ? '#' + s.number + ' ' : '') + s.title + (s.type === 'review' ? ' (#' + s.number + ')' : '') });
        else main = h('span', { class: 'ax-src-t', text: s.title });
        ul.appendChild(h('li', { class: 't-' + s.type }, [h('span', { class: 'ax-src-ic' }, [icon(t[1], 'sm')]), h('div', null, [main, h('span', { class: 'ax-src-m', text: [t[0], s.module, s.at, s.channel].filter(Boolean).join(' · ') }), s.snippet ? h('span', { class: 'ax-src-s', text: s.snippet }) : null]),
          s.url ? h('a', { class: 'ax-mini', href: s.url, target: '_blank', rel: 'noopener', title: 'Open on help.adit.com' }, [icon('ext', 'sm')]) : null]));
      });
      box.appendChild(ul); return box;
    }
    function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
    function feedbackRow(j, q) {
      var row = h('div', { class: 'ax-fb' }, [h('span', { text: 'Was this right?' })]);
      var up = h('button', { type: 'button', class: 'ax-mini', 'aria-label': 'Yes, this was right' }, [icon('up', 'sm'), 'Yes']);
      var dn = h('button', { type: 'button', class: 'ax-mini', 'aria-label': 'No, something is wrong' }, [icon('down', 'sm'), 'No']);
      row.appendChild(up); row.appendChild(dn);
      if (j.ms) row.appendChild(h('span', { class: 'ax-muted ax-ms', text: (j.cached ? 'Saved answer' : (Math.round(j.ms / 100) / 10) + 's') }));
      function sendFb(vote, corr, comment) { return ctx.api('/api/guides/expert/feedback', { logId: j.logId, vote: vote, correction: corr || '', comment: comment || '' }); }
      up.addEventListener('click', function () { sendFb(1).then(function () { clear(row); row.appendChild(h('span', { class: 'ax-thanks' }, [icon('check', 'sm'), 'Thanks. Good answers are reused for the team.'])); }).catch(function () {}); });
      dn.addEventListener('click', function () {
        clear(row);
        var ta = h('textarea', { rows: '3', placeholder: 'What is the right answer, or what was wrong? A reviewer turns it into a team note so ' + 'Adit Expert answers it right next time.' });
        var sb = h('button', { type: 'button', class: 'gd-btn primary' }, ['Send']);
        sb.addEventListener('click', function () { sb.disabled = true; sendFb(-1, ta.value.trim()).then(function () { clear(row); row.appendChild(h('span', { class: 'ax-thanks' }, [icon('check', 'sm'), 'Thanks. Sent to the reviewers.'])); }).catch(function (e) { sb.disabled = false; }); });
        row.appendChild(h('div', { class: 'ax-fb-form' }, [ta, h('div', { class: 'ax-row' }, [h('button', { type: 'button', class: 'gd-btn', text: 'Cancel', onclick: function () { clear(row); row.appendChild(h('span', { class: 'ax-muted', text: 'Feedback skipped.' })); } }), sb])]));
        ta.focus();
      });
      return row;
    }
    heroPaint(); paintMods(); paintRecent(); paintScope();
    ctx.api('/api/guides/expert/meta').then(function (m) {
      S.meta = m; paintMods(); heroPaint();
      clear(popBox); if (!m.popular.length) popBox.appendChild(h('p', { class: 'ax-muted', text: 'Not enough questions yet.' }));
      m.popular.forEach(function (q) { popBox.appendChild(h('button', { type: 'button', text: q, onclick: function () { input.value = q; submit(); } })); });
    }).catch(function () {});
    // Open a shared conversation: the same answers, and the person can carry on asking from there.
    function loadShare(id) {
      if (S.busy || S.sharedId === id) return; S.sharedId = id;
      ctx.api('/api/guides/expert/share/' + encodeURIComponent(id)).then(function (r) {
        reset(false); intro.hidden = true; setFold(true);
        thread.appendChild(h('p', { class: 'ax-newnote', text: 'Shared by ' + (r.by || 'a colleague') + (r.at ? ' on ' + String(r.at).slice(0, 16) + ' UTC' : '') + '. You can carry on asking below.' }));
        r.items.forEach(function (it) {
          var lab = (MODES.find(function (m) { return m[0] === it.mode; }) || [null, 'Question'])[1];
          thread.appendChild(h('div', { class: 'ax-me' }, [h('span', { class: 'ax-me-mode', text: lab }), h('p', { text: it.q })]));
          it.j.mode = it.mode; thread.appendChild(answerCard(it.j, it.q));
          S.thread.push({ role: 'user', content: it.q }, { role: 'assistant', content: [it.j.answer && it.j.answer.answer].concat((it.j.answer && it.j.answer.steps) || []).join('\n') });
          S.items.push(it); S.lastQ = it.q;
        });
        paintBar();
      }).catch(function (e) { ctx.toast && ctx.toast(e.message); });
    }
    return { focus: function () { input.focus(); }, prefill: function (t) { input.value = t; input.focus(); }, loadShare: loadShare };
  }

  // ── Help Center browser ──────────────────────────────────────────────
  function Kb(panel, ctx) {
    var root = h('div', { class: 'ax-kb' }); panel.appendChild(root);
    var side = h('aside', { class: 'ax-kb-side' }), view = h('div', { class: 'ax-kb-view' });
    var find = h('input', { type: 'search', placeholder: 'Filter articles', 'aria-label': 'Filter articles' });
    side.appendChild(h('div', { class: 'gd-find' }, [icon('search'), find]));
    var toc = h('div', { class: 'ax-kb-toc' }); side.appendChild(toc);
    root.appendChild(side); root.appendChild(view);
    var mods = [], cur = null;
    view.appendChild(h('div', { class: 'ax-kb-empty' }, [icon('book', 'lg'), h('b', { text: 'Adit Help Center' }), h('span', { text: 'Pick an article on the left. Every article has the link to send to the client.' })]));
    function paintToc() {
      clear(toc); var f = find.value.trim().toLowerCase();
      mods.forEach(function (m) {
        var list = m.articles.filter(function (a) { return !f || a.title.toLowerCase().indexOf(f) >= 0 || m.module.toLowerCase().indexOf(f) >= 0; });
        if (!list.length) return;
        var det = h('details', { class: 'ax-kb-mod', open: f || (cur && cur.module === m.module) ? true : null }, [h('summary', null, [h('span', { text: m.module }), h('em', { text: String(list.length) })])]);
        var ul = h('ul');
        list.forEach(function (a) { ul.appendChild(h('li', null, [h('button', { type: 'button', class: cur && cur.id === a.id ? 'on' : '', onclick: function () { open(a.id); } }, [a.title, a.kind && a.kind !== 'How To' ? h('span', { class: 'ax-kind', text: a.kind }) : null])])); });
        det.appendChild(ul); toc.appendChild(det);
      });
    }
    find.addEventListener('input', paintToc);
    function open(id) {
      clear(view); view.appendChild(h('p', { class: 'gd-empty', text: 'Loading...' }));
      ctx.api('/api/guides/expert/kb/' + encodeURIComponent(id)).then(function (j) {
        var a = j.article; cur = a; paintToc(); clear(view);
        var hd = h('header', { class: 'ax-art-hd' }, [h('span', { class: 'ax-eyebrow' }, [a.module]), h('h1', { text: a.title }),
          h('div', { class: 'ax-row' }, [a.kind ? h('span', { class: 'ax-badge mod', text: a.kind }) : null, a.updated ? h('span', { class: 'ax-muted', text: 'Updated ' + a.updated }) : null, h('span', { class: 'ax-sp' }),
            a.url ? copyLink(a.url) : null, a.url ? h('a', { class: 'gd-btn', href: a.url, target: '_blank', rel: 'noopener' }, [icon('ext', 'sm'), 'Help Center']) : null,
            h('button', { type: 'button', class: 'gd-btn primary', onclick: function () { ctx.askAbout('About "' + a.title + '": ') } }, [icon('spark', 'sm'), 'Ask about this'])])]);
        var body = h('div', { class: 'ax-art gd-doc' });
        var list = null;
        a.blocks.forEach(function (b) {
          if (b.t === 'img') { list = null; if (b.src) body.appendChild(h('figure', { class: 'ax-art-img' }, [h('img', { src: b.src, alt: b.alt || '', loading: 'lazy' })])); return; }
          if (b.t === 'li') { if (!list) { list = h('ul'); body.appendChild(list); } list.appendChild(h('li', { text: b.x })); return; }
          list = null;
          if (b.t === 'table') { body.appendChild(h('table', null, [h('tbody', null, b.rows.map(function (r, i) { return h('tr', null, r.map(function (c) { return h(i === 0 ? 'th' : 'td', { text: c }); })); }))])); return; }
          if (/^h\d$/.test(b.t)) { body.appendChild(h(b.t === 'h3' ? 'h2' : 'h3', { text: b.x })); return; }
          body.appendChild(h('p', { text: b.x }));
        });
        view.appendChild(hd); view.appendChild(body); view.appendChild(h('p', { class: 'ax-muted', text: 'Videos are on the Help Center page.' }));
        window.scrollTo(0, 0);
      }).catch(function (e) { clear(view); view.appendChild(h('div', { class: 'gd-note', text: e.message })); });
    }
    function copyLink(url) { var b = h('button', { type: 'button', class: 'gd-btn' }, [icon('link', 'sm'), 'Copy link']); b.addEventListener('click', function () { copy(url, b); }); return b; }
    ctx.api('/api/guides/expert/kb').then(function (j) { mods = j.modules; paintToc(); }).catch(function (e) { toc.appendChild(h('div', { class: 'gd-note', text: e.message })); });
    return { open: open };
  }

  // ── Teach (admins) ───────────────────────────────────────────────────
  function Teach(panel, ctx) {
    var root = h('div', { class: 'ax-teach' }); panel.appendChild(root);
    var modules = [], metaD = {};
    function load() {
      clear(root); root.appendChild(h('p', { class: 'gd-empty', text: 'Loading...' }));
      Promise.all([ctx.api('/api/guides/expert/admin'), ctx.api('/api/guides/expert/meta')]).then(function (rs) { metaD = rs[1] || {}; modules = metaD.modules || []; paint(rs[0]); }).catch(function (e) { clear(root); root.appendChild(h('div', { class: 'gd-note', text: e.message })); });
    }
    function stat(n, l, sub) { return h('div', { class: 'ax-stat' }, [h('b', { text: n == null ? '-' : String(n) }), h('span', { text: l }), sub ? h('em', { text: sub }) : null]); }
    function pct(a, b) { return b ? Math.round(a / b * 100) + '%' : '-'; }
    function paint(d) {
      clear(root);
      var L = d.insights.last30, K = d.insights.knowledge;
      root.appendChild(h('div', { class: 'ax-teach-hd' }, [h('div', null, [h('h1', { text: 'Teach Adit Expert' }), h('p', { class: 'ax-muted', text: 'Rules and notes you write here outrank everything else it reads. Corrections from agents land in the queue for you to approve.' })]),
        h('button', { type: 'button', class: 'gd-btn primary', onclick: function () { noteDialog(ctx, modules, load, null); } }, [icon('plus', 'sm'), 'New note'])]));
      root.appendChild(h('div', { class: 'ax-stats' }, [stat(L.asked, 'Questions, 30 days', L.people + ' people'), stat(pct(L.found, L.asked), 'Answered from sources'), stat(pct(L.verified, L.asked), 'Double-checked'),
        stat(L.up + ' / ' + L.down, 'Helpful / not'), stat(L.avgSec != null ? L.avgSec + 's' : '-', 'Average time')]));
      var syncB = h('button', { type: 'button', class: 'ax-mini' }, [icon('refresh', 'sm'), 'Learn from new calls now']);
      syncB.addEventListener('click', function () { syncB.disabled = true; ctx.api('/api/guides/expert/sync-calls', {}).then(function (r) { ctx.toast(r.added + ' call' + (r.added === 1 ? '' : 's') + ' learned'); load(); }).catch(function (e) { syncB.disabled = false; ctx.toast(e.message); }); });
      // Batch 274: learn team rules from how tickets were handled (also runs by itself once a week).
      var lrB = h('button', { type: 'button', class: 'ax-mini' }, [icon('refresh', 'sm'), 'Learn rules from past tickets now']);
      lrB.addEventListener('click', function () { lrB.disabled = true; ctx.toast('Reading reviewer decisions, audits and corrections...'); ctx.api('/api/guides/expert/learn', {}).then(function (r) { ctx.toast(r.added && r.added.length ? r.added.length + ' new rule' + (r.added.length === 1 ? '' : 's') + ' from ' + r.evidence + ' decisions: ' + r.added.map(function (x) { return x.title; }).join('; ') : (r.note || 'No new rules from ' + r.evidence + ' decisions')); load(); }).catch(function (e) { lrB.disabled = false; ctx.toast(e.message); }); });
      var kbB = h('button', { type: 'button', class: 'ax-mini' }, [icon('refresh', 'sm'), 'Read the Help Center now']);
      kbB.addEventListener('click', function () { kbB.disabled = true; ctx.toast('Reading help.adit.com...'); ctx.api('/api/guides/expert/kb-sync', {}).then(function (r) { ctx.toast(r.ok === false ? (r.error || 'Could not read the Help Center') : (r.fetched ? r.fetched + ' article' + (r.fetched === 1 ? '' : 's') + ' updated' : 'Already up to date') + (r.removed ? ', ' + r.removed + ' removed' : '')); load(); }).catch(function (e) { kbB.disabled = false; ctx.toast(e.message); }); });
      var kbSub = K.modules + ' product modules, ' + (metaD.kbLive ? 'read live from help.adit.com every 30 minutes' + (metaD.kbSyncedAt ? '. Last read ' + new Date(metaD.kbSyncedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '') : 'from the KB export until the first live read finishes');
      root.appendChild(h('section', { class: 'ax-card ax-know' }, [h('h2', { text: 'What it knows' }), h('div', { class: 'ax-know-g' }, [
        kn('book', K.articles + ' Help Center articles', kbSub, kbB), kn('book', 'VoIP guide and AI runbook', 'The support guides on this page'),
        kn('rule', K.notes + ' team rules and notes', 'Rule list and notes; highest authority. Rules marked learned come from reviewer decisions', lrB), kn('ticket', 'Solved tickets and chats', K.cases === 'live' ? 'Searched live in Desk data for every question' : 'Desk data not connected'),
        kn('phone', K.calls + ' support calls', K.callsLast ? 'Latest ' + String(K.callsLast).slice(0, 10) + '. Learns every 6 hours.' : 'Learns every 6 hours.', syncB), kn('news', (K.updates || 0) + ' product and process updates', 'Every update on the Adit Updates site, plus published QA updates; newest wins'),
        kn('shield', (K.reviews || 0) + ' reviewer decisions', 'Transfer reviews, AI and VoIP audits and reviews, QA audits. New ones are learned within 10 minutes.'), kn('rule', (K.qa || 0) + ' QA rules', 'From Ticket audits'), kn('spark', (K.learned || 0) + ' helpful answers', 'Answers agents marked helpful are reused for the same scenario')])]));
      // feedback
      var fb = h('section', { class: 'ax-card' }, [h('h2', { text: 'Corrections from agents (' + d.feedback.length + ')' })]);
      if (!d.feedback.length) fb.appendChild(h('p', { class: 'ax-muted', text: 'Nothing waiting.' }));
      d.feedback.forEach(function (f) {
        fb.appendChild(h('div', { class: 'ax-q' }, [h('div', { class: 'ax-q-hd' }, [h('b', { text: f.question || '(question)' }), h('span', { class: 'ax-muted', text: (f.email || '') + ' · ' + String(f.at || '').slice(0, 16) })]),
          f.answer ? h('p', { class: 'ax-q-a' }, [h('em', { text: 'It said: ' }), f.answer]) : null,
          f.correction || f.comment ? h('p', { class: 'ax-q-c' }, [h('em', { text: 'Agent says: ' }), f.correction || f.comment]) : null,
          h('div', { class: 'ax-row' }, [h('button', { type: 'button', class: 'gd-btn primary', onclick: function () { noteDialog(ctx, modules, load, null, { title: f.question ? f.question.slice(0, 120) : 'Correction', body: f.correction || f.comment || '', module: f.module || '' }, f.id); } }, [icon('check', 'sm'), 'Make it a note']),
            h('button', { type: 'button', class: 'gd-btn', onclick: function () { ctx.api('/api/guides/expert/feedback/' + f.id, { action: 'dismiss' }).then(load); } }, ['Dismiss'])])]));
      });
      root.appendChild(fb);
      // Batch 242 (from Aria's fixes): questions Expert could not answer, the search it ran, and the note it proposes.
      var fx = h('section', { class: 'ax-card' }, [h('h2', { text: 'Fixes Expert proposes' }), h('p', { class: 'ax-muted', text: 'When Expert cannot answer, it searches how the team solved it before and proposes a note (up to 5 a day). Approve it and Expert learns it, asks the question again and sends the new answer to whoever asked.' })]);
      root.appendChild(fx);
      ctx.api('/api/guides/expert/fixes').then(function (r) {
        var list = r.fixes || [];
        if (!list.length) { fx.appendChild(h('p', { class: 'ax-muted', text: 'Nothing yet.' })); return; }
        list.forEach(function (f) {
          var P = f.proposal || {}, st = { queued: 'Searching soon', proposed: P.fix ? 'Proposed note' : 'Needs a lead', failed: 'Search failed', approved: 'Approved', rejected: 'Rejected' }[f.status] || f.status;
          var tt = h('input', { type: 'text', value: P.title || '', 'aria-label': 'Note title' }), bb = h('textarea', { rows: '4', 'aria-label': 'Note' }); bb.value = P.body || '';
          var box = h('div', { class: 'ax-q' }, [h('div', { class: 'ax-q-hd' }, [h('b', { text: f.question }), h('span', { class: 'ax-badge mod', text: st }), h('span', { class: 'ax-muted', text: (f.email || '') + (f.others ? ' +' + f.others + ' more asked' : '') + ' · ' + f.gap })]),
            P.why_failed ? h('p', { class: 'ax-q-a' }, [h('em', { text: 'Why it failed: ' }), P.why_failed]) : null,
            P.evidence && P.evidence.length ? h('ul', { class: 'ax-muted' }, P.evidence.map(function (e) { return h('li', null, [linkTickets(e)]); })) : null,
            !P.fix && P.ask_lead ? h('p', { class: 'ax-q-c' }, [h('em', { text: 'A lead needs to answer: ' }), P.ask_lead]) : null,
            f.error ? h('p', { class: 'ax-muted', text: f.error }) : null]);
          if (f.status === 'proposed' && P.fix) { box.appendChild(h('label', null, ['Title', tt])); box.appendChild(h('label', null, ['Note', bb])); }
          var row = h('div', { class: 'ax-row' });
          if (f.status === 'proposed' && P.fix) row.appendChild(h('button', { type: 'button', class: 'gd-btn primary', onclick: function (ev) { ev.currentTarget.disabled = true; ctx.api('/api/guides/expert/fixes/' + f.id + '/approve', { title: tt.value, body: bb.value, module: P.module || '' }).then(function () { ctx.toast('Learned. Expert is asking it again and will message whoever asked.'); load(); }).catch(function (e) { ctx.toast(e.message); }); } }, ['Approve and teach']));
          if (f.status === 'proposed' && !P.fix) row.appendChild(h('button', { type: 'button', class: 'gd-btn primary', onclick: function () { noteDialog(ctx, modules, load, null, { title: f.question.slice(0, 120), body: '', module: P.module || '' }); } }, ['Write the note']));
          if (['proposed', 'failed'].includes(f.status)) row.appendChild(h('button', { type: 'button', class: 'gd-btn', onclick: function () { ctx.api('/api/guides/expert/fixes/' + f.id + '/retry', {}).then(load); } }, ['Search again']));
          if (['queued', 'proposed', 'failed'].includes(f.status)) row.appendChild(h('button', { type: 'button', class: 'gd-btn', onclick: function () { ctx.api('/api/guides/expert/fixes/' + f.id + '/reject', {}).then(load); } }, ['Reject']));
          if (f.rerunShare) row.appendChild(h('a', { class: 'gd-btn', href: '/guides#ask/share/' + f.rerunShare, target: '_blank', rel: 'noopener', text: 'New answer' }));
          if (row.children.length) box.appendChild(row);
          fx.appendChild(box);
        });
      }).catch(function () { /* section stays with its intro */ });
      // gaps
      var gp = h('section', { class: 'ax-card' }, [h('h2', { text: 'Gaps: questions it could not answer well' })]);
      if (!d.insights.gaps.length) gp.appendChild(h('p', { class: 'ax-muted', text: 'None in the last 30 days.' }));
      d.insights.gaps.slice(0, 20).forEach(function (g) {
        gp.appendChild(h('div', { class: 'ax-gap' }, [h('span', { class: 'ax-badge conf-' + (g.found ? g.confidence : 'low'), text: g.gap || (g.found ? g.confidence : 'not found') }), h('span', { class: 'ax-gap-q', text: g.question }),
          h('button', { type: 'button', class: 'ax-mini', onclick: function () { noteDialog(ctx, modules, load, null, { title: g.question.slice(0, 120), body: '', module: g.module || '' }); } }, [icon('edit', 'sm'), 'Answer it'])]));
      });
      root.appendChild(gp);
      // notes
      var notesOnly = d.notes.filter(function (n) { return n.kind !== 'rule'; });
      var nt = h('section', { class: 'ax-card' }, [h('h2', { text: 'Notes (' + notesOnly.length + ')' }), h('p', { class: 'ax-muted', style: 'margin:-6px 0 8px' }, ['Rules that apply to every answer are in ', h('button', { type: 'button', class: 'gd-link', text: 'Rule list', onclick: function () { ctx.go('rules'); } }), '.'])]);
      notesOnly.forEach(function (n) {
        nt.appendChild(h('div', { class: 'ax-note' + (n.status === 'off' ? ' off' : '') }, [h('span', { class: 'ax-badge ' + (n.kind === 'rule' ? 'rule' : 'mod'), text: n.kind === 'rule' ? 'Rule' : 'Note' }),
          h('div', null, [h('b', { text: n.title }), h('p', { text: n.body }), h('span', { class: 'ax-muted', text: [n.module, n.status === 'off' ? 'Off' : '', n.source === 'feedback' ? 'From agent feedback' : ''].filter(Boolean).join(' · ') })]),
          h('button', { type: 'button', class: 'ax-mini', onclick: function () { noteDialog(ctx, modules, load, n); } }, [icon('edit', 'sm'), 'Edit'])]));
      });
      root.appendChild(nt);
    }
    function kn(ic, t, s, extra) { return h('div', { class: 'ax-kn' }, [h('span', { class: 'ax-kn-ic' }, [icon(ic)]), h('div', null, [h('b', { text: t }), h('span', { text: s }), extra || null])]); }
    function lab(t, el) { return h('label', { class: 'ax-lab' }, [h('span', { text: t }), el]); }
    load();
    return { reload: load };
  }

  function dlab(t, el) { return h('label', { class: 'ax-lab' }, [h('span', { text: t }), el]); }
  // Batch 247 (from Aria): dictate instead of typing. Click to start, click again to stop; the words go into the box.
  // The audio goes to the transcription service and only the text comes back; nothing is kept.
  function micButton(ctx, target) {
    var rec = null, chunks = [], stream = null, timer = null;
    var b = h('button', { type: 'button', class: 'ax-mic', 'aria-pressed': 'false', 'aria-label': 'Dictate instead of typing', title: 'Dictate instead of typing' }, [icon('mic', 'sm')]);
    if (!(navigator.mediaDevices && window.MediaRecorder)) { b.hidden = true; return b; }
    function stopAll() { clearTimeout(timer); try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (e) {} }
    b.addEventListener('click', function () {
      if (rec && rec.state === 'recording') { stopAll(); return; }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (st) {
        stream = st; chunks = [];
        rec = new MediaRecorder(st);
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          stream.getTracks().forEach(function (t) { t.stop(); });
          b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); b.classList.add('busy'); b.title = 'Writing it down...';
          var blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
          fetch('/api/guides/expert/transcribe', { method: 'POST', credentials: 'include', headers: { 'Content-Type': blob.type }, body: blob }).then(function (r) { return r.json(); }).then(function (j) {
            if (!j.success) throw new Error(j.error || 'Dictation failed');
            if (j.text) { target.value = (target.value ? target.value.replace(/\s+$/, '') + ' ' : '') + j.text; target.dispatchEvent(new Event('input', { bubbles: true })); target.focus(); }
          }).catch(function (e) { ctx.toast && ctx.toast(e.message); }).then(function () { b.classList.remove('busy'); b.title = 'Dictate instead of typing'; });
        };
        rec.start(); b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); b.title = 'Listening. Click to stop';
        timer = setTimeout(stopAll, 10 * 60000);
      }).catch(function () { ctx.toast && ctx.toast('Allow the microphone in the browser to dictate.'); });
    });
    return b;
  }
function noteDialog(ctx, modules, done, n, pre, feedbackId) {
    var d = n || pre || {};
    var title = h('input', { class: 'ax-in', value: d.title || '', maxlength: '160', placeholder: 'e.g. Callback requests go to VoIP' });
    var body = h('textarea', { class: 'ax-in', rows: '6', placeholder: 'Write it the way you would explain it to a new agent: the rule, the steps, who owns it.' }); body.value = d.body || '';
    var mod = h('select', { class: 'ax-in' }, [h('option', { value: '', text: 'Any product' })].concat(modules.concat(['Process', 'VoIP', 'AI Front Desk']).map(function (m) { return h('option', { value: m, text: m }); }))); mod.value = d.module || '';
    var kind = h('select', { class: 'ax-in' }, [h('option', { value: 'note', text: 'Note: used when relevant' }), h('option', { value: 'rule', text: 'Rule: always applied' })]); kind.value = d.kind || 'note';
    var on = h('input', { type: 'checkbox', checked: d.status === 'off' ? null : true });
    var err = h('p', { class: 'ax-err-t' });
    // Batch 380: screenshots saved with the note; Expert shows them in answers that use it. Paste or pick up to 6.
    var imgs = ((n && n.images) || []).map(function (x) { return { src: x.src, alt: x.alt || '' }; }), imgsChanged = false;
    var imgRow = h('div', { class: 'ax-note-imgs' });
    var picker = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', multiple: true, hidden: true });
    function paintImgs() {
      clear(imgRow);
      imgs.forEach(function (x, i) {
        var rm = h('button', { type: 'button', 'aria-label': 'Remove image', text: '×' });
        rm.addEventListener('click', function () { imgs.splice(i, 1); imgsChanged = true; paintImgs(); });
        imgRow.appendChild(h('div', { class: 'ax-note-img' }, [h('img', { src: x.data || x.src, alt: x.alt || 'Screenshot' }), rm]));
      });
      if (imgs.length < 6) imgRow.appendChild(h('button', { type: 'button', class: 'gd-btn', onclick: function () { picker.click(); } }, [icon('image', 'sm'), imgs.length ? 'Add another' : 'Add screenshot']));
      imgRow.appendChild(h('span', { class: 'ax-muted', text: 'You can also paste a screenshot here. No patient details.' }));
    }
    function shrink(file) {
      return new Promise(function (res, rej) {
        var fr = new FileReader();
        fr.onload = function () {
          var url = fr.result; if (String(url).length < 1100000) return res(url);
          var im = new Image(); im.onload = function () {
            var sc = Math.min(1, 1600 / im.width), c = document.createElement('canvas'); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc);
            c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); var out = c.toDataURL('image/jpeg', 0.82);
            out.length < 1350000 ? res(out) : rej(new Error('That image is too large even after shrinking it'));
          }; im.onerror = function () { rej(new Error('Could not read that image')); }; im.src = url;
        };
        fr.onerror = function () { rej(new Error('Could not read that image')); }; fr.readAsDataURL(file);
      });
    }
    function addFiles(files) {
      Array.prototype.slice.call(files || []).filter(function (f) { return /^image\//.test(f.type); }).slice(0, 6 - imgs.length).forEach(function (f) {
        shrink(f).then(function (data) { if (imgs.length >= 6) return; imgs.push({ data: data, alt: (f.name || '').replace(/\.[a-z0-9]+$/i, '') }); imgsChanged = true; paintImgs(); }).catch(function (e) { err.textContent = e.message; });
      });
    }
    picker.addEventListener('change', function () { addFiles(picker.files); picker.value = ''; });
    paintImgs();
    var dlg = h('dialog', { class: 'ax-dlg', 'aria-label': n ? 'Edit note' : 'New note' });
    dlg.addEventListener('paste', function (e) { var f = e.clipboardData && e.clipboardData.files; if (f && f.length) { e.preventDefault(); addFiles(f); } });
    var save = h('button', { type: 'button', class: 'gd-btn primary' }, ['Save']);
    dlg.appendChild(h('div', { class: 'ax-dlg-in' }, [h('h2', { text: n ? 'Edit' : d.kind === 'rule' ? 'New rule' : 'New rule or note' }), dlab('Title', title), dlab('What Adit Expert should know', body), h('div', { class: 'ax-2' }, [dlab('Product', mod), dlab('Type', kind)]),
      h('div', { class: 'ax-lab' }, [h('span', { text: 'Screenshots (shown with answers that use this)' }), imgRow]), picker,
      h('label', { class: 'ax-tog' }, [on, h('span', { text: 'Active' })]), err,
      h('div', { class: 'ax-row' }, [n ? h('button', { type: 'button', class: 'gd-btn danger', onclick: function () { if (!confirm('Delete this note?')) return; ctx.api('/api/guides/expert/notes/' + n.id, null, 'DELETE').then(function () { dlg.close(); done(); }); } }, [icon('trash', 'sm'), 'Delete']) : null,
        h('span', { class: 'ax-sp' }), h('button', { type: 'button', class: 'gd-btn', text: 'Cancel', onclick: function () { dlg.close(); } }), save])]));
    save.addEventListener('click', function () {
      err.textContent = ''; save.disabled = true;
      var payload = { title: title.value, body: body.value, module: mod.value, kind: kind.value, status: on.checked ? 'active' : 'off' };
      var asData = function (x) { return x.data ? Promise.resolve(x.data) : fetch(x.src, { credentials: 'same-origin' }).then(function (r) { return r.blob(); }).then(function (b) { return new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.readAsDataURL(b); }); }); };
      var ready = imgsChanged ? Promise.all(imgs.map(asData)).then(function (list) { payload.images = list.map(function (d, i) { return { data: d, alt: imgs[i].alt || '' }; }); }) : Promise.resolve();
      ready.then(function () {
      var p = feedbackId ? ctx.api('/api/guides/expert/feedback/' + feedbackId, Object.assign({ action: 'apply' }, payload)) : n ? ctx.api('/api/guides/expert/notes/' + n.id, payload, 'PUT') : ctx.api('/api/guides/expert/notes', payload);
      return p.then(function () { dlg.close(); ctx.toast('Saved. Adit Expert uses it from now on.'); done(); });
      }).catch(function (e) { save.disabled = false; err.textContent = e.message; });
    });
    dlg.addEventListener('close', function () { dlg.remove(); });
    document.body.appendChild(dlg); dlg.showModal(); title.focus();
  }

  // ── Rule list (everyone reads, admins edit) ─────────────────────────
  function Rules(panel, ctx) {
    var root = h('div', { class: 'ax-teach' }); panel.appendChild(root);
    var modules = [];
    function load() {
      clear(root); root.appendChild(h('p', { class: 'gd-empty', text: 'Loading...' }));
      Promise.all([ctx.api('/api/guides/expert/rules'), ctx.api('/api/guides/expert/meta')]).then(function (rs) { modules = rs[1].modules || []; paint(rs[0]); })
        .catch(function (e) { clear(root); root.appendChild(h('div', { class: 'gd-note', text: e.message })); });
    }
    function paint(d) {
      clear(root);
      var admin = !!d.admin, act = d.rules.filter(function (r) { return r.status !== 'off'; }).length;
      root.appendChild(h('div', { class: 'ax-teach-hd' }, [h('div', null, [h('h1', { text: 'Rule list' }),
        h('p', { class: 'ax-muted', text: 'Adit Expert follows every active rule in every answer, ahead of the Help Center, the guides and past tickets. ' + (admin ? 'Add, edit or switch off a rule here; the next question uses the change.' : 'Only admins can change them; ask your lead if a rule looks wrong.') })]),
        admin ? h('button', { type: 'button', class: 'gd-btn primary', onclick: function () { noteDialog(ctx, modules, load, null, { kind: 'rule', module: 'Process' }); } }, [icon('plus', 'sm'), 'Add rule']) : null]));
      // Batch 247 (from Aria's Glossary): ask what Expert knows, answered only from what the team has written down.
      var gq = h('input', { class: 'ax-in', type: 'text', placeholder: 'For example: who handles port-outs? What counts as a valid transfer?', 'aria-label': 'Ask what Expert knows' });
      var gout = h('div', { class: 'ax-gl-out', 'aria-live': 'polite' }), gb = h('button', { type: 'submit', class: 'gd-btn primary' }, ['Ask']);
      var KN = { knows: ['Knows it', 'conf-high'], partly: ['Partly knows it', 'conf-medium'], 'no context': ['No context written down', 'conf-low'] };
      root.appendChild(h('section', { class: 'ax-card ax-gl' }, [h('h2', { text: 'Ask what Expert knows' }), h('p', { class: 'ax-muted', text: 'Answers only from the team rules and notes, the Who Does What sheet and the support guides, never from customer records. It says when something is not written down, so a lead can add it.' }),
        h('form', { class: 'ax-row ax-gl-f', onsubmit: function (ev) { ev.preventDefault(); var q = gq.value.trim(); if (!q) return; gb.disabled = true; clear(gout); gout.appendChild(h('p', { class: 'ax-muted', text: 'Reading the rules...' }));
          ctx.api('/api/guides/expert/glossary', { question: q }).then(function (r) { clear(gout); var k = KN[r.knows] || KN.partly;
            gout.appendChild(h('p', null, [h('span', { class: 'ax-badge ' + k[1], text: k[0] }), ' ', r.answer]));
            if (r.used && r.used.length) gout.appendChild(h('p', { class: 'ax-muted', text: 'From: ' + r.used.map(function (u) { return u.title; }).join('; ') }));
            if (r.add) gout.appendChild(h('p', { class: 'ax-gl-add' }, [h('b', { text: 'What a lead should add: ' }), r.add, admin ? ' ' : null, admin ? h('button', { type: 'button', class: 'ax-mini', onclick: function () { noteDialog(ctx, modules, load, null, { title: q.slice(0, 120), body: '', kind: 'note' }); } }, [icon('plus', 'sm'), 'Write it down']) : null]));
          }).catch(function (e) { clear(gout); gout.appendChild(h('p', { class: 'ax-muted', text: e.message })); }).then(function () { gb.disabled = false; }); } }, [gq, micButton(ctx, gq), gb]), gout]));
      var card = h('section', { class: 'ax-card' }, [h('h2', { text: act + ' active rule' + (act === 1 ? '' : 's') })]);
      if (!d.rules.length) card.appendChild(h('p', { class: 'ax-muted', text: 'No rules yet.' }));
      var ol = h('ol', { class: 'ax-rlist' });
      d.rules.forEach(function (r) {
        var tools = admin ? h('div', { class: 'ax-row' }, [
          h('button', { type: 'button', class: 'ax-mini', onclick: function () { noteDialog(ctx, modules, load, r); } }, [icon('edit', 'sm'), 'Edit']),
          h('button', { type: 'button', class: 'ax-mini', onclick: function () { ctx.api('/api/guides/expert/notes/' + r.id, { title: r.title, body: r.body, module: r.module || '', kind: 'rule', status: r.status === 'off' ? 'active' : 'off' }, 'PUT').then(function () { ctx.toast(r.status === 'off' ? 'Rule switched on' : 'Rule switched off'); load(); }).catch(function (e) { ctx.toast(e.message); }); } }, [r.status === 'off' ? 'Switch on' : 'Switch off'])]) : null;
        ol.appendChild(h('li', { class: 'ax-rule' + (r.status === 'off' ? ' off' : '') }, [h('div', { class: 'ax-rule-b' }, [h('b', { text: r.title }), h('p', { text: r.body }),
          h('span', { class: 'ax-muted', text: [r.module, r.status === 'off' ? 'Switched off' : '', r.updated_at ? 'Updated ' + String(r.updated_at).slice(0, 10) : ''].filter(Boolean).join(' · ') })]), tools]));
      });
      card.appendChild(ol); root.appendChild(card);
    }
    load();
    return { reload: load };
  }

  // ── Open tickets (Batch 197, admins) ────────────────────────────────
  // Every ticket in the T1 view of Desk with Adit Expert's suggestion: close, keep open, act now or hand over.
  var VERD = { act: 'Action needed', wait: 'OK to keep open', close: 'Close', handover: 'Hand over' };
  function Triage(panel, ctx) {
    var root = h('div', { class: 'ax-tri' }); panel.appendChild(root);
    var D = null, F = { v: 'all', q: '', owner: '', status: '', sort: 'fu' }, open = {}, poll = null, lastDone = -1;
    function ago(iso) { if (!iso) return 'never'; var m = Math.round((Date.now() - Date.parse(iso)) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; }
    function when(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
    function load(refresh) {
      if (!D) { clear(root); root.appendChild(h('p', { class: 'gd-empty', text: 'Reading the T1 view from Zoho Desk...' })); }
      return ctx.api('/api/guides/expert/triage' + (refresh ? '?refresh=1' : '')).then(function (j) { D = j; paint(); watch(); })
        .catch(function (e) { clear(root); root.appendChild(h('div', { class: 'gd-note', text: e.message })); });
    }
    function watch() {
      clearInterval(poll); poll = null;
      if (!D || !D.queue || !D.queue.running) return;
      lastDone = D.queue.done + D.queue.failed;
      poll = setInterval(function () {
        if (panel.hidden) return;
        ctx.api('/api/guides/expert/triage/status').then(function (j) {
          var q = j.queue, n = q.done + q.failed; D.queue = q;
          if (!q.running || n - lastDone >= 3) { lastDone = n; load(false); } else paintProgress();
        }).catch(function () {});
      }, 5000);
    }
    function act(path, body, msg) {
      return ctx.api('/api/guides/expert/triage/' + path, body || {}).then(function (j) { if (msg) ctx.toast(msg); if (j.queue) D.queue = j.queue; paint(); watch(); return j; }).catch(function (e) { ctx.toast(e.message); });
    }
    var progEl = null;
    function paintProgress() {
      if (!progEl) return; clear(progEl);
      var q = D.queue || {};
      if (q.running) {
        var pct = q.total ? Math.round((q.done + q.failed) / q.total * 100) : 0;
        progEl.appendChild(h('div', { class: 'ax-tri-prog', role: 'status' }, [h('span', { text: 'Reviewing ' + (q.done + q.failed) + ' of ' + q.total + (q.current ? ' (now #' + q.current + ')' : '') + (q.failed ? ', ' + q.failed + ' failed' : '') }),
          h('div', { class: 'ax-tri-bar', 'aria-hidden': 'true' }, [h('i', { style: 'width:' + pct + '%' })])]));
      }
    }
    function rowsShown() {
      var q = F.q.trim().toLowerCase();
      var list = D.rows.filter(function (r) {
        if (F.v === 'mine') { if (!r.verdict || r.reviewer) return false; }
        else if (F.v === 'fu') { if (!r.followup) return false; }
        else if (F.v === 'fail') { if (!(r.result && r.result.failure && r.result.failure.level !== 'low')) return false; }
        else if (F.v === 'none' ? r.verdict : F.v !== 'all' && r.verdict !== F.v) return false;
        if (F.owner && (r.owner || 'Unassigned') !== F.owner) return false;
        if (F.status && r.status !== F.status) return false;
        if (q && (r.number + ' ' + r.subject + ' ' + (r.owner || '') + ' ' + ((r.result && (r.result.action || r.result.headline)) || '')).toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
      var key = { fu: function (r) { var f = r.result && r.result.failure; return -((f && f.level === 'high' ? 100000 : f && f.level === 'medium' ? 50000 : 0) + (r.followup ? 1000 + r.followup.days : 0) + (r.idle || 0) / 1000); }, idle: function (r) { return -(r.idle || 0); }, age: function (r) { return -(r.age || 0); }, recent: function (r) { return r.idle || 0; } }[F.sort];
      return list.sort(function (a, b) { return key(a) - key(b); });
    }
    function csv() {
      var rows = rowsShown(), esc = function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      var out = [['Ticket', 'Subject', 'Status', 'Owner', 'Open days', 'Idle days', 'Follow-up', 'Handling failure', 'Suggestion', 'Reviewer call', 'Confidence', 'What to do', 'Why', 'Next steps', 'Asana', 'Desk link'].join(',')];
      rows.forEach(function (r) { var x = r.result || {}; out.push([r.number, r.subject, r.status, r.owner || 'Unassigned', r.age, r.idle, r.followup ? r.followup.text : '', x.failure ? x.failure.level + ': ' + (x.failure.who ? x.failure.who + ', ' : '') + x.failure.what : '', VERD[r.verdict] || 'Not reviewed', r.reviewer ? VERD[r.reviewer.verdict] : '', x.confidence || '', x.action || x.headline || '', x.short || x.why || '', (x.next || []).join(' | '), r.asana, r.url].map(esc).join(',')); });
      var a = h('a', { href: URL.createObjectURL(new Blob([out.join('\n')], { type: 'text/csv' })), download: 'open-t1-tickets-' + new Date().toISOString().slice(0, 10) + '.csv' });
      document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500);
    }
    function sel(label, val, opts, on) {
      var s = h('select', { class: 'ax-tri-sel', 'aria-label': label, onchange: function () { on(s.value); } }, opts.map(function (o) { return h('option', { value: o[0], text: o[1] }); }));
      s.value = val; return s;
    }
    var listEl = null;
    function paint() {
      clear(root);
      var rows = D.rows, n = { all: rows.length, none: 0 }; Object.keys(VERD).forEach(function (k) { n[k] = 0; });
      n.mine = 0; n.fu = 0; n.fail = 0; rows.forEach(function (r) { if (r.followup) n.fu++; if (r.result && r.result.failure && r.result.failure.level !== 'low') n.fail++; if (r.verdict) n[r.verdict] = (n[r.verdict] || 0) + 1; else n.none++; if (r.verdict && !r.reviewer) n.mine++; });
      var q = D.queue || {}, withAsana = rows.filter(function (r) { return r.asana; }).length;
      root.appendChild(h('div', { class: 'ax-teach-hd ax-tri-hd' }, [
        h('div', {}, [h('h2', { text: 'Open T1 tickets' }), h('p', { class: 'ax-muted', text: 'Every ticket in the T1 view of Zoho Desk (team T1 - Customer Support, status not Closed). Adit Expert reads the whole ticket, the private notes, screenshots and attachments, the client\'s earlier tickets, the CRM, the Help Center and the Asana task, then suggests what to do. Suggestions only: nothing is changed in Desk.' })]),
        h('div', { class: 'ax-row ax-tri-tools' }, [
          q.running ? h('button', { type: 'button', class: 'gd-btn', onclick: function () { act('stop', {}, 'Stopping after the current ticket'); } }, [icon('x', 'sm'), 'Stop'])
            : h('button', { type: 'button', class: 'gd-btn primary', onclick: function () { act('run', {}, 'Updating the reviews that are due'); } }, [icon('spark', 'sm'), 'Update now']),
          q.running ? null : h('button', { type: 'button', class: 'gd-btn', onclick: function () { if (confirm('Review all ' + rows.length + ' tickets again? This takes a while.')) act('run', { all: true }, 'Reviewing every ticket'); } }, ['Review all again']),
          h('button', { type: 'button', class: 'gd-btn', onclick: function () { load(true).then(function () { ctx.toast('List read from Desk'); }); } }, [icon('refresh', 'sm'), 'Refresh list']),
          h('button', { type: 'button', class: 'gd-btn', onclick: csv }, ['Download CSV'])])]));
      root.appendChild(h('p', { class: 'ax-muted ax-tri-meta', text: rows.length + ' open tickets. List read from Desk ' + ago(D.listedAt) + '. ' + (rows.length - n.none) + ' reviewed' + (D.runAt ? ', last full run ' + ago(D.runAt) : '') + (D.asanaStatus && D.asanaStatus.ok ? '. Asana connected' + (D.asanaStatus.name ? ' as ' + D.asanaStatus.name : '') : '') + '. Reviews keep themselves ready: the list is read every 15 minutes, a ticket that changes in Desk or Asana is reviewed again within minutes, and every review is refreshed daily.' }));
      if (D.listErr) root.appendChild(h('div', { class: 'gd-note', text: 'Could not read the list from Desk just now (' + D.listErr + '). Showing the last list.' }));
      var AS = D.asanaStatus || {};
      if (!AS.ok && withAsana) root.appendChild(h('div', { class: 'ax-tri-asana' }, [icon('link', 'sm'), h('span', { text: 'Asana is not being read: ' + (AS.err || 'unknown reason') + '. Tickets with an Asana link are judged without the task status until this is fixed.' })]));
      progEl = h('div'); root.appendChild(progEl); paintProgress();
      var chips = h('div', { class: 'ax-tri-chips', role: 'group', 'aria-label': 'Filter by suggestion' });
      [['all', 'All'], ['fail', 'Handling failures'], ['fu', 'No follow-up'], ['act', VERD.act], ['close', VERD.close], ['handover', VERD.handover], ['wait', VERD.wait], ['none', 'Not reviewed'], ['mine', 'Needs your call']].forEach(function (c) {
        chips.appendChild(h('button', { type: 'button', class: 'ax-tri-chip v-' + c[0], 'aria-pressed': F.v === c[0] ? 'true' : 'false', onclick: function () { F.v = c[0]; paint(); } }, [h('span', { text: c[1] }), h('b', { text: String(n[c[0]] || 0) })]));
      });
      root.appendChild(chips);
      var owners = {}, stats = {}; rows.forEach(function (r) { owners[r.owner || 'Unassigned'] = 1; stats[r.status] = 1; });
      var search = h('input', { type: 'search', class: 'ax-tri-q', placeholder: 'Search ticket, subject, owner', 'aria-label': 'Search tickets', value: F.q });
      search.addEventListener('input', function () { F.q = search.value; paintList(); });
      root.appendChild(h('div', { class: 'ax-row ax-tri-filters' }, [search,
        sel('Owner', F.owner, [['', 'All owners']].concat(Object.keys(owners).sort().map(function (o) { return [o, o]; })), function (v) { F.owner = v; paintList(); }),
        sel('Status', F.status, [['', 'All statuses']].concat(Object.keys(stats).sort().map(function (o) { return [o, o]; })), function (v) { F.status = v; paintList(); }),
        sel('Sort', F.sort, [['fu', 'Failures and no follow-up first'], ['idle', 'Longest without a change'], ['age', 'Oldest ticket first'], ['recent', 'Changed most recently']], function (v) { F.sort = v; paintList(); })]));
      listEl = h('ol', { class: 'ax-tri-list' }); root.appendChild(listEl); paintList();
      var L = D.lessons || [];
      var lp = h('details', { class: 'ax-tri-lessons' }, [h('summary', { text: 'What the review has learned from reviewers (' + L.filter(function (l) { return l.status === 'active'; }).length + ')' })]);
      if (!L.length) lp.appendChild(h('p', { class: 'ax-muted', text: 'Nothing yet. Agree or disagree with a suggestion and say why; Expert checks your point and keeps the lesson for the next reviews.' }));
      L.forEach(function (l) {
        lp.appendChild(h('div', { class: 'ax-tri-lesson' + (l.status === 'disputed' ? ' dispute' : '') }, [h('div', {}, [
          h('p', { text: l.lesson || l.comment }),
          h('span', { class: 'ax-muted', text: '#' + l.number + ': Expert said ' + (VERD[l.ai_verdict] || l.ai_verdict) + ', reviewer said ' + (VERD[l.reviewer_verdict] || l.reviewer_verdict) + (l.by_email ? ' (' + l.by_email.split('@')[0] + ')' : '') + (l.status === 'disputed' ? '. Disputed: not used until a reviewer keeps it.' : '') })]),
          l.status === 'disputed' ? h('button', { type: 'button', class: 'ax-mini', onclick: function () { settle(l.id, 'keep', 'Lesson kept'); } }, ['Keep']) : null,
          h('button', { type: 'button', class: 'ax-mini', onclick: function () { settle(l.id, 'remove', 'Lesson removed'); } }, ['Remove'])]));
      });
      root.appendChild(lp);
    }
    function paintList() {
      clear(listEl);
      var rows = rowsShown();
      if (!rows.length) { listEl.appendChild(h('li', { class: 'ax-muted ax-tri-empty', text: 'No tickets match.' })); return; }
      rows.forEach(function (r) { listEl.appendChild(item(r)); });
    }
    function item(r) {
      var x = r.result, isOpen = !!open[r.id], rv = r.reviewer;
      var pill = h('span', { class: 'ax-tri-v v-' + (r.verdict || 'none'), text: VERD[r.verdict] || 'Not reviewed' });
      var meta = [r.status, r.owner || 'Unassigned', 'open ' + r.age + ' d', 'no change ' + r.idle + ' d', r.asana ? 'Asana' : ''].filter(Boolean).join(' · ');
      var fu = r.followup ? h('span', { class: 'ax-tri-fu', title: 'No follow-up from the agent', text: r.followup.text }) : null;
      var tag = rv ? h('span', { class: 'ax-tri-you ' + (rv.verdict === r.verdict ? 'same' : 'diff'), text: rv.verdict === r.verdict ? 'Confirmed' : 'Reviewer: ' + VERD[rv.verdict] }) : null;
      var head = h('button', { type: 'button', class: 'ax-tri-head', 'aria-expanded': isOpen ? 'true' : 'false', onclick: function () { open[r.id] = !open[r.id]; li.replaceWith(item(r)); } }, [
        h('span', { class: 'ax-tri-pills' }, [pill, fu, tag]), h('span', { class: 'ax-tri-main' }, [h('b', { text: '#' + r.number + ' ' + r.subject }), h('span', { class: 'ax-muted', text: meta }),
          x ? h('span', { class: 'ax-tri-do', text: x.action || x.headline || '' }) : r.error ? h('span', { class: 'ax-tri-err', text: 'Review failed: ' + r.error }) : null,
          x && x.failure && x.failure.level !== 'low' ? h('span', { class: 'ax-tri-fail ' + x.failure.level }, [h('b', { text: (x.failure.level === 'high' ? 'High priority failure' : 'Handling issue') + (x.failure.who ? ' (' + x.failure.who + '): ' : ': ') }), x.failure.what]) : null,
          x && (x.asana_short || (x.meta && x.meta.asanaErr)) ? h('span', { class: 'ax-tri-asl' }, [h('b', { text: 'Asana: ' }), x.asana_short || ('not read, ' + x.meta.asanaErr)]) : null,
          x && x.short ? h('span', { class: 'ax-tri-hl', text: x.short }) : null])]);
      var li = h('li', { class: 'ax-tri-item' + (isOpen ? ' open' : '') }, [h('div', { class: 'ax-tri-top' }, [head, r.url ? h('a', { class: 'ax-mini', href: r.url, target: '_blank', rel: 'noopener', 'aria-label': 'Open ticket ' + r.number + ' in Desk' }, [icon('ext', 'sm'), 'Desk']) : null])]);
      if (isOpen) li.appendChild(detail(r));
      return li;
    }
    // The reviewer's call: agree, or disagree with the right call and why. Expert checks it and answers.
    function verdictOpts(sel) { return Object.keys(VERD).map(function (k) { var o = h('option', { value: k, text: VERD[k] }); if (k === sel) o.selected = true; return o; }); }
    function callBox(r) {
      var x = r.result, rv = r.reviewer, box = h('div', { class: 'ax-tri-call' });
      function reply(fb) {
        if (!fb || !fb.reply) return null;
        var kids = [h('b', { text: fb.status === 'disputed' ? 'Expert sees it differently' : 'Expert' }), h('p', { text: fb.reply })];
        if (fb.lesson && fb.status !== 'disputed') kids.push(h('p', { class: 'ax-muted', text: 'Learned: ' + fb.lesson }));
        if (fb.status === 'disputed') kids.push(h('div', { class: 'ax-row' }, [
          h('button', { type: 'button', class: 'ax-mini', onclick: function () { settle(fb.id, 'keep', 'Kept your call. Expert will follow it next time.'); } }, ['Keep my call']),
          h('button', { type: 'button', class: 'ax-mini', onclick: function () { settle(fb.id, 'accept_ai', 'Expert\'s suggestion stands'); } }, ['Expert is right'])]));
        return h('div', { class: 'ax-tri-reply' + (fb.status === 'disputed' ? ' dispute' : '') }, kids);
      }
      if (rv && !box._edit) {
        box.appendChild(h('div', { class: 'ax-tri-callhd' }, [h('span', {}, [h('b', { text: rv.verdict === r.verdict ? 'You confirmed: ' : 'Your call: ' }), VERD[rv.verdict] + (rv.comment ? '. ' + rv.comment : '')]),
          h('button', { type: 'button', class: 'ax-mini', onclick: function () { r.reviewer = null; var nb = callBox(r); box.replaceWith(nb); } }, ['Change'])]));
        var rp = reply(rv.fb); if (rp) box.appendChild(rp);
        return box;
      }
      var ta = h('textarea', { class: 'ax-tri-ta', rows: '2', placeholder: 'Why? Expert learns from this for the next tickets (optional when you agree)', 'aria-label': 'Reviewer comment' });
      var sel = h('select', { class: 'ax-tri-sel', 'aria-label': 'The right call' }, verdictOpts(x.verdict === 'act' ? 'wait' : 'act'));
      var dis = h('div', { class: 'ax-row ax-tri-dis', hidden: true }, [h('label', { class: 'ax-muted', text: 'Right call' }), sel]);
      var status = h('div', { role: 'status', class: 'ax-muted' });
      function send(agree) {
        if (!agree && dis.hidden) { dis.hidden = false; sel.focus(); return; }
        if (!agree && !ta.value.trim()) { status.textContent = 'Say why, so Expert can learn.'; ta.focus(); return; }
        bA.disabled = bD.disabled = true; status.textContent = ta.value.trim() ? 'Expert is checking your point against the ticket...' : 'Saving...';
        ctx.api('/api/guides/expert/triage/' + encodeURIComponent(r.id) + '/feedback', { agree: agree, verdict: agree ? r.verdict : sel.value, comment: ta.value.trim() }).then(function (j) {
          r.reviewer = { verdict: agree ? r.verdict : sel.value, comment: ta.value.trim(), fb: { id: j.id, status: j.status, reply: j.reply, lesson: j.lesson } };
          var nb = callBox(r); box.replaceWith(nb); updateCounts();
        }).catch(function (e) { status.textContent = e.message; bA.disabled = bD.disabled = false; });
      }
      var bA = h('button', { type: 'button', class: 'gd-btn', onclick: function () { send(true); } }, [icon('check', 'sm'), 'Agree']);
      var bD = h('button', { type: 'button', class: 'gd-btn', onclick: function () { send(false); } }, [icon('x', 'sm'), 'Disagree']);
      box.appendChild(h('b', { class: 'ax-tri-callt', text: 'Your call' }));
      box.appendChild(ta); box.appendChild(dis); box.appendChild(h('div', { class: 'ax-row' }, [bA, bD])); box.appendChild(status);
      return box;
    }
    function settle(id, action, msg) {
      ctx.api('/api/guides/expert/triage/lessons/' + id, { action: action }).then(function () { ctx.toast(msg); load(false); }).catch(function (e) { ctx.toast(e.message); });
    }
    function updateCounts() { /* counts follow on the next load */ }
    function block(title, kids) { return h('div', { class: 'ax-tri-b' }, [h('h4', { text: title })].concat(kids)); }
    function copyBtn(text, label) { var b = h('button', { type: 'button', class: 'ax-mini' }, [icon('copy', 'sm'), label]); b.addEventListener('click', function () { copyRich(text, b); }); return b; }
    function detail(r) {
      var x = r.result, box = h('div', { class: 'ax-tri-d' });
      var again = h('button', { type: 'button', class: 'ax-mini', onclick: function () {
        again.disabled = true; again.textContent = 'Reviewing...';
        ctx.api('/api/guides/expert/triage/' + encodeURIComponent(r.id) + '/analyse', {}).then(function (j) { r.result = j.result; r.verdict = j.result.verdict; r.error = null; r.stale = false; r.analysedAt = new Date().toISOString(); ctx.toast('Ticket #' + r.number + ' reviewed'); paint(); })
          .catch(function (e) { ctx.toast(e.message); again.disabled = false; again.textContent = 'Review again'; });
      } }, [icon('refresh', 'sm'), x ? 'Review again' : 'Review now']);
      if (!x) { box.appendChild(h('p', { class: 'ax-muted', text: r.error ? 'The last review failed (' + r.error + ').' : 'Not reviewed yet.' })); box.appendChild(again); return box; }
      if (x.unverified && x.unverified.length) box.appendChild(h('p', { class: 'ax-unv', role: 'note' }, [icon('warn', 'sm'), 'Not found in what the review read, so treat as unverified: ' + x.unverified.map(function (n) { return '#' + n; }).join(', ')]));
      if (x.client_message) box.appendChild(h('div', { class: 'ax-tri-cm' }, [h('b', { class: 'ax-tri-callt', text: x.reply_to ? 'Response to ' + x.reply_to : 'Response to the client' }), h('pre', { class: 'ax-tri-msg', text: x.client_message }), copyBtn(x.client_message, 'Copy response')]));
      if (x.failure && x.failure.level !== 'low' && r.toAgents && r.toAgents.length) box.appendChild(h('p', { class: 'ax-muted ax-tri-sent', text: 'On the My fixes list (My Stats) of ' + r.toAgents.map(function (e) { return e.split('@')[0]; }).join(', ') + (r.agentDone ? '. Marked handled ' + when(r.agentDone.at) + (r.agentDone.note ? ': ' + r.agentDone.note : '') : '. Not marked handled yet.') }));
      box.appendChild(callBox(r));
      var more = h('details', { class: 'ax-tri-more' }, [h('summary', { text: 'Full analysis' })]);
      more.appendChild(h('p', { class: 'ax-tri-why', text: x.why }));
      var cols = h('div', { class: 'ax-tri-cols' });
      var left = h('div'), right = h('div');
      if (x.timeline && x.timeline.length) left.appendChild(block('What happened', [h('ol', { class: 'ax-tri-tl' }, x.timeline.map(function (s) { return h('li', { text: s }); }))]));
      if (x.next && x.next.length) left.appendChild(block('Next steps', [h('ol', {}, x.next.map(function (s) { return h('li', { text: s }); }))]));
      if (x.internal_note) left.appendChild(block('Private note for Desk', [h('p', { text: x.internal_note }), copyBtn(x.internal_note, 'Copy note')]));
      var kv = [['Waiting on', x.waiting_on], ['Status', /^ok\b/i.test(x.status_now || '') ? 'Correct as it is' : x.status_now], ['Asana', (x.meta && x.meta.asanaErr ? 'Could not read the task (' + x.meta.asanaErr + '). ' : '') + (x.asana || '')], ['Risk', x.risk], ['Help Center', x.kb], ['CSM', x.meta && x.meta.csm]].filter(function (p) { return p[1]; });
      if (kv.length) right.appendChild(block('At a glance', [h('dl', { class: 'ax-tri-kv' }, [].concat.apply([], kv.map(function (p) { return [h('dt', { text: p[0] }), h('dd', { text: p[1] })]; })))]));
      if (x.files && x.files.length) right.appendChild(block('Files and screenshots', [h('ul', {}, x.files.map(function (s) { return h('li', { text: s }); }))]));
      if (x.promises && x.promises.length) right.appendChild(block('Promises to the client', [h('ul', {}, x.promises.map(function (s) { return h('li', { text: s }); }))]));
      if (x.evidence && x.evidence.length) right.appendChild(block('Evidence', [h('ul', {}, x.evidence.map(function (s) { return h('li', { text: s }); }))]));
      if (x.inferred && x.inferred.length) right.appendChild(block('The review\'s own inference', [h('ul', {}, x.inferred.map(function (s) { return h('li', { text: s }); }))]));
      if (x.limits && x.limits.length) right.appendChild(block('What the record could not show', [h('ul', {}, x.limits.map(function (s) { return h('li', { text: s }); }))]));
      cols.appendChild(left); cols.appendChild(right); more.appendChild(cols); box.appendChild(more);
      var m = x.meta || {};
      box.appendChild(h('div', { class: 'ax-tri-foot' }, [h('span', { class: 'ax-muted', text: 'Reviewed ' + when(r.analysedAt) + (r.stale ? '. Changed in Desk since then.' : '.') + ' Read ' + (m.messages || 0) + ((m.messages === 1) ? ' message, ' : ' messages, ') + (m.notes || 0) + (m.notes === 1 ? ' private note' : ' private notes') + (m.images ? ', ' + m.images + (m.images === 1 ? ' screenshot' : ' screenshots') : '') + (m.files ? ', ' + m.files + (m.files === 1 ? ' file' : ' files') : '') + (m.crm ? ', the CRM' : '') + (m.asanaRead ? ', the Asana task' : '') + '.' }), again]));
      return box;
    }
    load(false);
    return { reload: function () { load(false); } };
  }


  // Batch 215: Live chats. The agent's open SalesIQ chats (and any chat added by its number), the live transcript,
  // and Expert's next reply with Help Center links and screenshot spots, ready to copy into SalesIQ. Nothing is sent from here.
  // Batch 216: a workspace (chat list, conversation, reply) with the client's account review.
  // Batch 217: full width. A fourth "Insight" column (a slide-over panel on smaller screens) holds the account review, the
  // account's recent tickets, similar solved cases and the client's screenshots (shown in the chat and read by the AI).
  function LiveChats(panel, ctx) {
    var root = h('div', { class: 'ax-lc' }); panel.appendChild(root);
    var acFocus = false, drawer = false, isAll = false, view = 'all';
    try { view = localStorage.getItem('axLiveChatsView') || 'all'; } catch (e) {}
    var tabs = [], active = null, any = false, tMine = null, tChat = null, tTick = null, err = '', lastSync = 0;
    var KEY = 'axLiveChats';
    var QUICK = ['Shorter', 'Friendlier', 'Add the steps', 'Add a screenshot spot', 'Add the Help Center link', 'More formal'];
    try { (JSON.parse(localStorage.getItem(KEY) || '[]') || []).forEach(function (r) { if (/^\d{3,8}$/.test(r)) tabs.push(tab(r, true)); }); } catch (e) {}
    function tab(ref, manual) { return { ref: String(ref), own: true, manual: !!manual, acct: '', account: null, similar: [], chat: null, msgs: [], shown: {}, last: null, sugg: null, prev: null, busy: false, unread: false, error: '', edit: false, ask: '', edited: false, fresh: false }; }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(tabs.filter(function (t) { return t.manual; }).map(function (t) { return t.ref; }))); } catch (e) {} }
    function find(ref) { for (var i = 0; i < tabs.length; i++) if (tabs[i].ref === String(ref)) return tabs[i]; return null; }
    function time(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
    function mins(iso) { var t = Date.parse(iso); return isNaN(t) ? null : Math.max(0, Math.floor((Date.now() - t) / 60000)); }
    function dur(m) { return m == null ? '' : m < 1 ? 'just now' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; }
    function initials(n) { var w = String(n || '?').replace(/[^A-Za-z ]/g, ' ').trim().split(/\s+/).filter(function (x) { return x && !/^(dr|mr|mrs|ms)$/i.test(x); }); return (((w[0] || '?')[0]) + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase(); }
    function turn(t) {
      for (var i = t.msgs.length - 1; i >= 0; i--) { var m = t.msgs[i]; if (m.who === 'client') return { client: true, at: m.at, text: m.file ? (m.file.image ? 'Sent a screenshot' : 'Sent a file') : m.text }; if (m.who === 'agent') return { client: false, at: m.at, text: m.file ? 'Sent a file' : m.text }; }
      return null;
    }
    function imgUrl(t, m) { return '/api/livechat/' + encodeURIComponent(t.ref) + '/image/' + encodeURIComponent(m.id) + '?id=' + encodeURIComponent((t.chat && t.chat.id) || ''); }

    // ── frame ──
    var sync = h('span', { class: 'ax-lc-sync', role: 'status' });
    root.appendChild(h('header', { class: 'ax-lc-hd' }, [
      h('div', {}, [h('h2', { text: 'Live chats' }), h('p', { class: 'ax-muted', text: 'Expert reads the chat, the screenshots, the account and its history, and writes your next reply when the client writes. Copy it into SalesIQ; nothing is sent from here.' })]),
      sync]));
    var note = h('div', { class: 'ax-lc-note' }); root.appendChild(note);
    var numIn = h('input', { class: 'ax-lc-num', type: 'text', inputmode: 'numeric', placeholder: 'Open chat by number', 'aria-label': 'Chat number', maxlength: '8', autocomplete: 'off' });
    var addForm = h('form', { class: 'ax-lc-add' }, [icon('search', 'sm'), numIn, h('button', { type: 'submit', class: 'ax-lc-go', 'aria-label': 'Open chat' }, [icon('plus', 'sm')])]);
    addForm.addEventListener('submit', function (e) { e.preventDefault(); var r = numIn.value.replace(/\D/g, ''); if (!r) { numIn.focus(); return; } numIn.value = ''; var t = find(r); if (!t) { t = tab(r, true); tabs.push(t); save(); } select(t.ref); });
    var list = h('div', { class: 'ax-lc-list', role: 'tablist', 'aria-label': 'Chats', 'aria-orientation': 'vertical' });
    var countEl = h('span', { class: 'ax-lc-count' });
    var viewEl = h('div', { class: 'ax-lc-view', role: 'group', 'aria-label': 'Which chats', hidden: true });
    var rail = h('aside', { class: 'ax-lc-rail' }, [h('div', { class: 'ax-lc-railhd' }, [h('h3', { text: 'Chats' }), countEl]), viewEl, addForm, list]);
    // Admins see every open chat; the filter narrows to their own.
    function shown(t) { return !isAll || view === 'all' || t.own || t.manual || t.ref === active; }
    function paintView() {
      viewEl.hidden = !isAll; if (!isAll) return; clear(viewEl);
      var openAll = tabs.filter(function (t) { return !t.chat || t.chat.open; }).length, openMine = tabs.filter(function (t) { return t.own && (!t.chat || t.chat.open); }).length;
      [['all', 'All chats', openAll], ['mine', 'Mine', openMine]].forEach(function (v) {
        viewEl.appendChild(h('button', { type: 'button', class: 'ax-lc-vb', 'aria-pressed': view === v[0] ? 'true' : 'false', onclick: function () { view = v[0]; try { localStorage.setItem('axLiveChatsView', view); } catch (e) {} paintList(); } }, [v[1], h('b', { text: String(v[2]) })]));
      });
    }
    var convo = h('section', { class: 'ax-lc-convo', role: 'tabpanel', 'aria-label': 'Conversation' });
    var side = h('section', { class: 'ax-lc-side', 'aria-label': 'Next reply' });
    var insight = h('aside', { class: 'ax-lc-ins', 'aria-label': 'Account and history' });
    var scrim = h('div', { class: 'ax-lc-scrim', 'aria-hidden': 'true' }); scrim.addEventListener('click', function () { setDrawer(false); });
    var ws = h('div', { class: 'ax-lc-ws' }, [rail, convo, side, insight, scrim]); root.appendChild(ws);
    var lb = null;
    function setDrawer(on) { drawer = !!on; ws.classList.toggle('drawer', drawer); var b = convo.querySelector('.ax-lc-insb'); if (b) b.setAttribute('aria-expanded', drawer ? 'true' : 'false'); if (drawer) { var x = insight.querySelector('.ax-lc-insx'); if (x) x.focus(); } }
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (lb) closeLb(); else if (drawer) setDrawer(false); } });
    function openLb(src, alt, caption) {
      closeLb();
      var x = h('button', { type: 'button', class: 'ax-lc-lbx', 'aria-label': 'Close' }, [icon('x')]);
      lb = h('div', { class: 'ax-lc-lb', role: 'dialog', 'aria-modal': 'true', 'aria-label': alt }, [h('figure', {}, [h('img', { src: src, alt: alt }), caption ? h('figcaption', { text: caption }) : null]), x]);
      lb.addEventListener('click', function (e) { if (e.target === lb || e.target.closest('.ax-lc-lbx')) closeLb(); });
      document.body.appendChild(lb); requestAnimationFrame(function () { lb.classList.add('on'); }); x.focus();
    }
    function closeLb() { if (!lb) return; var el = lb; lb = null; el.classList.remove('on'); setTimeout(function () { el.remove(); }, 180); }

    var syncDot = h('i', { class: 'ax-lc-live' }), syncTxt = document.createTextNode('');
    function paintSync() {
      if (!lastSync) return; if (!syncDot.parentNode) { sync.appendChild(syncDot); sync.appendChild(syncTxt); }
      var s = Math.round((Date.now() - lastSync) / 1000), txt = s > 45 ? 'Reconnecting' : 'Live, updated ' + (s < 10 ? 'now' : Math.round(s / 5) * 5 + ' s ago');
      syncDot.className = 'ax-lc-live' + (s > 45 ? ' stale' : ''); if (syncTxt.nodeValue !== txt) syncTxt.nodeValue = txt;
    }
    function paintNote() { clear(note); if (err) note.appendChild(h('div', { class: 'gd-note', text: err })); }
    var listSig = '';
    function paintList() {
      // Batch 219: rebuilt only when something on it changed (it used to redraw every few seconds and flash).
      var sig = JSON.stringify([view, isAll, active, any, tabs.map(function (t) { var c = t.chat, tn = c ? turn(t) : null;
        return [t.ref, t.own, t.manual, t.unread, t.busy, t.error, c && c.open, c && c.visitor, c && c.agent, c && c.question, t.account && t.account.name, tn && [tn.client, tn.at, tn.text], tn && tn.client ? mins(tn.at) : null]; })]);
      if (sig === listSig) return; listSig = sig;
      var hadFocus = list.contains(document.activeElement) && document.activeElement.getAttribute('role') === 'tab';
      clear(list);
      paintView();
      var open = tabs.filter(function (t) { return shown(t) && (!t.chat || t.chat.open); }).length;
      countEl.textContent = open ? open + ' open' : '';
      tabs.filter(shown).forEach(function (t) {
        var c = t.chat, on = active === t.ref, ended = c && !c.open, tn = c ? turn(t) : null, w = tn && tn.client && !ended ? mins(tn.at) : null;
        var b = h('button', { type: 'button', role: 'tab', class: 'ax-lc-item' + (on ? ' on' : '') + (ended ? ' ended' : '') + (t.error ? ' bad' : ''), 'aria-selected': on ? 'true' : 'false', tabindex: on ? '0' : '-1' }, [
          h('span', { class: 'ax-lc-av', 'aria-hidden': 'true', text: c ? initials(c.visitor) : '#' }),
          h('span', { class: 'ax-lc-iv' }, [
            h('span', { class: 'ax-lc-l1' }, [h('b', { text: c ? c.visitor : t.error ? 'Chat #' + t.ref : 'Loading #' + t.ref }), h('time', { text: tn && tn.at ? time(tn.at) : '' })]),
            h('span', { class: 'ax-lc-l2', text: t.error ? (/not found/i.test(t.error) ? 'Not found' : 'Reconnecting...') : tn ? (tn.client ? '' : (t.own ? 'You: ' : (c.agent || 'Agent') + ': ')) + tn.text : c ? (c.question || c.company || 'No messages yet') : '' }),
            h('span', { class: 'ax-lc-l3' }, [h('span', { class: 'ax-lc-ref', text: '#' + t.ref }),
              isAll && !t.own && c && c.agent ? h('span', { class: 'ax-lc-tag who' }, [icon('user', 'sm'), c.agent]) : null,
              t.account && t.account.found ? h('span', { class: 'ax-lc-ref ax-lc-acn', text: t.account.name }) : null,
              ended ? h('span', { class: 'ax-lc-tag', text: 'Ended' }) : w != null ? h('span', { class: 'ax-lc-tag wait' + (w >= 3 ? ' late' : ''), text: 'Waiting ' + dur(w) }) : null,
              t.busy ? h('span', { class: 'ax-lc-tag ai' }, ['Writing', h('span', { class: 'ax-lc-dots', 'aria-hidden': 'true' }, [h('i'), h('i'), h('i')])]) : null])]),
          t.unread ? h('span', { class: 'ax-lc-dot' + (t.dotShown ? '' : ' pop'), 'aria-label': 'New message' }) : null]);
        t.dotShown = !!t.unread;
        b.addEventListener('click', function () { select(t.ref); });
        b.addEventListener('keydown', function (e) { var i = tabs.indexOf(t), k = e.key; if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); var vis = tabs.filter(shown); i = vis.indexOf(t); var n = vis[(i + (k === 'ArrowDown' || k === 'ArrowRight' ? 1 : vis.length - 1)) % vis.length]; select(n.ref); var el = list.querySelector('[aria-selected="true"]'); if (el) el.focus(); } });
        var x = (t.manual || ended || t.error) ? h('button', { type: 'button', class: 'ax-lc-x', 'aria-label': 'Close chat ' + t.ref, title: 'Close' }, [icon('x', 'sm')]) : null;
        if (x) x.addEventListener('click', function () { close(t.ref); });
        list.appendChild(h('div', { class: 'ax-lc-itemw' + (t.listed ? '' : ' new') }, [b, x])); t.listed = true;
      });
      if (hadFocus) { var f = list.querySelector('[aria-selected="true"]'); if (f) f.focus(); }
      if (!tabs.filter(shown).length) list.appendChild(h('p', { class: 'ax-lc-none', text: any ? 'No chats assigned to you right now. Open any chat by its number.' : 'No chats assigned to you right now. New chats appear here on their own.' }));
    }
    function close(ref) { tabs = tabs.filter(function (t) { return t.ref !== ref; }); if (active === ref) active = tabs.length ? tabs[0].ref : null; save(); paint(); }
    function select(ref) { var prev = active && find(active); if (prev && !prev.manual && prev.endedAt && prev.ref !== String(ref) && Date.now() - prev.endedAt > 2 * 60000) tabs = tabs.filter(function (x) { return x !== prev; }); var changed = active !== String(ref); active = String(ref); var t = find(ref); if (t) t.unread = false; if (changed) { root.classList.remove('swap'); void root.offsetWidth; root.classList.add('swap'); } paint(); if (t && !t.loaded) loadChat(t); }
    function paint() { paintSync(); paintNote(); paintList(); paintConvo(); paintSide(); paintInsight(); }

    function empty(el, title, text) { el.appendChild(h('div', { class: 'ax-lc-empty' }, [icon('chat'), h('b', { text: title }), text ? h('p', { text: text }) : null])); }
    // ── the conversation ──
    function paintConvo() {
      acFocus = !!(document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('ax-lc-acin'));
      var keep = convo.querySelector('.ax-lc-tx'), atEnd = !keep || keep.scrollHeight - keep.scrollTop - keep.clientHeight < 80, top = keep ? keep.scrollTop : 0;
      clear(convo);
      var t = find(active);
      if (!t) return empty(convo, tabs.length ? 'Pick a chat' : 'No open chats', tabs.length ? '' : 'When SalesIQ assigns you a chat it opens here.');
      if (t.error) return empty(convo, 'Chat #' + t.ref + ' could not be opened', t.error);
      if (!t.chat) { convo.appendChild(h('div', { class: 'ax-lc-skelc', 'aria-hidden': 'true' }, [h('i'), h('i', { class: 'r' }), h('i'), h('i', { class: 'r' })])); return; }
      var c = t.chat, tn = turn(t), w = tn && tn.client && c.open ? mins(tn.at) : null;
      var refBtn = h('button', { type: 'button', class: 'ax-lc-refb', title: 'Copy chat number' }, [h('span', { text: '#' + c.ref })]);
      refBtn.addEventListener('click', function () { copy(c.ref, refBtn); });
      var insB = h('button', { type: 'button', class: 'ax-lc-insb', 'aria-expanded': drawer ? 'true' : 'false', 'aria-controls': 'ax-lc-ins' }, [icon('layers', 'sm'), 'Account & history']);
      insB.addEventListener('click', function () { setDrawer(!drawer); });
      convo.appendChild(h('div', { class: 'ax-lc-chd' }, [
        h('span', { class: 'ax-lc-av lg', 'aria-hidden': 'true', text: initials(c.visitor) }),
        h('div', { class: 'ax-lc-who2' }, [h('b', { text: c.visitor }), h('span', { class: 'ax-muted', text: [c.company, c.department, c.agent ? 'with ' + c.agent : '', c.start ? 'started ' + time(c.start) : ''].filter(Boolean).join(' · ') })]),
        h('span', { class: 'ax-lc-state' + (c.open ? ' on' : ''), text: c.open ? 'Live' : 'Ended' }), insB, refBtn]));
      convo.appendChild(acctStrip(t));
      var ol = h('ol', { class: 'ax-lc-tx', 'aria-label': 'Transcript', tabindex: '0' });
      if (c.question) ol.appendChild(h('li', { class: 'ax-lc-m sys' }, [h('div', { class: 'ax-lc-say', text: 'Question: ' + c.question })]));
      if (!t.msgs.length) ol.appendChild(h('li', { class: 'ax-lc-m sys' }, [h('div', { class: 'ax-lc-say', text: 'No messages yet.' })]));
      var prev = null, firstPaint = !t.painted;
      t.msgs.forEach(function (m) {
        var k = m.who === 'client' ? 'cl' : m.who === 'agent' ? 'ag' : m.who === 'bot' ? 'bot' : 'sys';
        var cont = prev && prev.who === m.who && prev.name === m.name && m.who !== 'system' && Math.abs(Date.parse(m.at) - Date.parse(prev.at)) < 180000;
        var isNew = !firstPaint && !t.shown[m.id]; t.shown[m.id] = 1;
        var bubble;
        if (m.file && m.file.image) {
          var img = h('img', { src: imgUrl(t, m), alt: 'Screenshot from ' + (m.who === 'client' ? 'the client' : 'the agent') + ': ' + m.file.name, loading: 'lazy' });
          var fig = h('button', { type: 'button', class: 'ax-lc-img', title: 'Open ' + m.file.name }, [img]);
          img.addEventListener('error', function () { fig.replaceWith(h('span', { class: 'ax-lc-file bad' }, [icon('image', 'sm'), h('span', { text: m.file.name + ' (could not be loaded from SalesIQ)' })])); });
          fig.addEventListener('click', function () { openLb(img.src, img.alt, m.seen || ''); });
          bubble = h('div', { class: 'ax-lc-media' }, [fig, m.seen ? h('p', { class: 'ax-lc-seen' }, [icon('spark', 'sm'), h('span', { text: m.seen })]) : null]);
        } else if (m.file) bubble = h('span', { class: 'ax-lc-file' }, [icon('book', 'sm'), h('span', { text: m.file.name })]);
        else bubble = h('div', { class: 'ax-lc-say' }, [linky(m.text)]);
        ol.appendChild(h('li', { class: 'ax-lc-m ' + k + (cont ? ' cont' : '') + (isNew ? ' new' : '') }, [
          m.who === 'system' || cont ? null : h('span', { class: 'ax-lc-mw', text: (m.who === 'client' ? (m.name || 'Client') : m.who === 'bot' ? 'Bot' : (m.name || 'Agent')) + (m.at ? '  ' + time(m.at) : '') }), bubble]));
        prev = m;
      });
      t.painted = true;
      if (t.busy && c.open) ol.appendChild(h('li', { class: 'ax-lc-m ag ax-lc-typing', 'aria-label': 'Expert is writing' }, [h('span', { class: 'ax-lc-mw', text: 'Adit Expert' }), h('div', { class: 'ax-lc-say' }, [h('span', { class: 'ax-lc-dots' }, [h('i'), h('i'), h('i')])])]));
      convo.appendChild(ol);
      convo.appendChild(h('div', { class: 'ax-lc-foot' + (w != null && w >= 3 ? ' late' : '') }, w != null ? [icon('warn', 'sm'), 'Client waiting ' + dur(w) + ' for ' + (t.own ? 'your' : (c.agent ? c.agent + '\'s' : 'a')) + ' reply'] : tn && !tn.client && c.open ? [icon('check', 'sm'), (t.own ? 'You' : (c.agent || 'The agent')) + ' replied last, waiting on the client'] : !c.open ? ['This chat has ended'] : ['Waiting for the client to write']));
      ol.scrollTop = atEnd ? ol.scrollHeight : top;
    }
    function linky(text) {
      var frag = document.createDocumentFragment(), re = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]])/g, at = 0, m; text = String(text || '');
      while ((m = re.exec(text))) { frag.appendChild(document.createTextNode(text.slice(at, m.index))); frag.appendChild(h('a', { href: m[1], target: '_blank', rel: 'noopener', text: m[1] })); at = m.index + m[1].length; }
      frag.appendChild(document.createTextNode(text.slice(at))); return frag;
    }
    function tkLink(n, cls) { return n ? h('a', { class: cls || 'ax-lc-tk', href: '/guides/ticket/' + n, target: '_blank', rel: 'noopener', title: 'Open ticket #' + n + ' in Zoho Desk', text: '#' + n }) : null; }

    // ── account (compact strip in the conversation, full review in Insight) ──
    var ESC_PAST = /never|de-?escalat|earlier|past|none|^no\b|resolved|closed/i;
    function tone(v) { v = String(v || '').toLowerCase(); return /poor|bad|red|critical|at risk|high|angry|frustrat|escalat|churn/.test(v) ? 'bad' : /good|healthy|green|happy|calm|low|positive/.test(v) ? 'ok' : v ? 'warn' : ''; }
    function chip(label, value, cls) { return value || value === 0 ? h('span', { class: 'ax-lc-ac ' + (cls || '') }, [h('i', { text: label }), h('b', { text: String(value) })]) : null; }
    function acctForm(t) {
      var inp = h('input', { type: 'text', inputmode: 'numeric', class: 'ax-lc-acin', placeholder: 'Account #', 'aria-label': 'Adit account number', maxlength: '7' }); inp.value = t.acctDraft != null ? t.acctDraft : (t.acct || '');
      inp.addEventListener('input', function () { t.acctDraft = inp.value; });
      if (acFocus) setTimeout(function () { inp.focus(); var n = inp.value.length; try { inp.setSelectionRange(n, n); } catch (e) {} }, 0);
      var f = h('form', { class: 'ax-lc-acf' }, [inp, h('button', { type: 'submit', class: 'ax-mini', text: 'Load' })]);
      f.addEventListener('submit', function (e) { e.preventDefault(); var v = inp.value.replace(/\D/g, ''); t.acct = v; t.acctDraft = null; acFocus = false; t.account = v ? { number: v, loading: true } : null; t.editAcct = false; paintConvo(); paintInsight(); loadChat(t); });
      return f;
    }
    function escOf(a) { var active = !!(a.escalation && !ESC_PAST.test(a.escalation)); return { active: active, past: a.escalation && !active && !/never|none/i.test(a.escalation) ? a.escalation : '' }; }
    function acctStrip(t) {
      var a = t.account;
      if (t.editAcct || !a) return h('div', { class: 'ax-lc-acct none' }, [icon('building', 'sm'), h('span', { class: 'ax-muted', text: t.editAcct ? 'Type the Adit account number' : 'No account number yet. It loads when the client shares it, or type it here.' }), acctForm(t)]);
      if (a.loading) return h('div', { class: 'ax-lc-acct none' }, [h('span', { class: 'ax-lc-spin', 'aria-hidden': 'true' }), h('span', { class: 'ax-muted', text: (a.via === 'number' || !a.via ? 'Reading account #' + a.number : 'Finding the account from the client\'s ' + a.via) + ', its tickets and history...' })]);
      var edit = h('button', { type: 'button', class: 'ax-lc-acedit', title: 'Change account number', 'aria-label': 'Change account number' }, [icon('edit', 'sm')]);
      edit.addEventListener('click', function () { t.editAcct = true; paintConvo(); });
      if (!a.found) return h('div', { class: 'ax-lc-acct none' }, [icon('warn', 'sm'), h('span', { class: 'ax-muted', text: a.error || (a.number ? 'Account #' + a.number + ' was not found in the CRM. Check the number with the client.' : 'No account matched the client\'s ' + a.via + '. Ask for the account number, or type it here.') }), a.number ? edit : acctForm(t)]);
      var e = escOf(a);
      return h('div', { class: 'ax-lc-acct strip' + (e.active ? ' esc' : '') }, [icon('building', 'sm'), h('b', { text: a.name }), h('span', { class: 'ax-muted', text: (a.number ? '#' + a.number : '') + (a.via && a.via !== 'number' ? (a.number ? ' · ' : '') + 'matched by ' + a.via : '') }),
        e.active ? h('span', { class: 'ax-lc-ac bad strong' }, [icon('warn', 'sm'), h('b', { text: 'Escalated: ' + a.escalation })]) : null,
        chip('Stage', a.stage, /churn|cancel|escalat/i.test(a.stage || '') ? 'bad' : ''), chip('Health', a.health, tone(a.health)), chip('Mood', a.mood, tone(a.mood)), edit]);
    }

    // ── Insight: account review, its tickets, similar solved cases, screenshots ──
    function sec(title, ic, kids, extra) { return h('section', { class: 'ax-lc-is' }, [h('h4', {}, [icon(ic, 'sm'), title, extra || null])].concat(kids)); }
    var insSig = '';
    function paintInsight() {
      var tt = find(active), sig = JSON.stringify([active, tt && tt.chat && tt.chat.ref, tt && tt.account, tt && tt.similar, tt && tt.reviewOpen, tt && tt.msgs.filter(function (m) { return m.file; }).map(function (m) { return [m.id, m.seen]; })]);
      if (sig === insSig) return; insSig = sig;
      var keepTop = insight.scrollTop;
      clear(insight); insight.id = 'ax-lc-ins';
      var x = h('button', { type: 'button', class: 'ax-lc-insx', 'aria-label': 'Close account and history' }, [icon('x', 'sm')]); x.addEventListener('click', function () { setDrawer(false); });
      insight.appendChild(h('div', { class: 'ax-lc-inshd' }, [h('h3', {}, [icon('layers', 'sm'), 'Account & history']), x]));
      var t = find(active), body = h('div', { class: 'ax-lc-insb2' }); insight.appendChild(body);
      if (!t || !t.chat) { body.appendChild(h('p', { class: 'ax-lc-hint', text: 'Open a chat to see the account and its history.' })); return; }
      var a = t.account;
      if (!a || !a.found) body.appendChild(sec('Account review', 'building', [h('p', { class: 'ax-lc-hint', text: a && a.loading ? (a.number ? 'Reading account #' + a.number + '...' : 'Finding the account from the client\'s ' + a.via + '...') : a && !a.number ? 'No account matched the client\'s ' + a.via + '. Ask for the account number, or type it next to the chat header.' : a ? 'Account #' + a.number + ' was not found.' : 'Loads when the client shares their Adit account number, or type it next to the chat header.' })]));
      else {
        var an = a.analysis || {}, e = escOf(a);
        var watch = (an.issues || []).filter(function (i) { return !/resolved|closed|fixed/i.test(i.status || ''); }).slice(0, 3).map(function (i) { return i.text + (i.times > 1 ? ' (raised ' + i.times + 'x)' : ''); })
          .concat((an.open || []).slice(0, 2).map(function (o) { return 'Open: ' + o.text; }));
        var kids = [h('div', { class: 'ax-lc-acname' }, [h('b', { text: a.name }), h('span', { class: 'ax-muted', text: [a.number ? '#' + a.number : '', a.via && a.via !== 'number' ? 'matched by ' + a.via : '', a.city, a.ehr, a.locations ? a.locations + ' location' + (a.locations == 1 ? '' : 's') : ''].filter(Boolean).join(' · ') })]),
          e.active ? h('div', { class: 'ax-lc-escb' }, [icon('warn', 'sm'), h('span', { text: 'Escalated: ' + a.escalation + (a.escalationOwner ? ' (owner ' + a.escalationOwner + ')' : '') + '. Hand anything beyond a Help Center fix to the CSM or escalation manager.' })]) : null,
          h('div', { class: 'ax-lc-acchips' }, [chip('Stage', a.stage, /churn|cancel|escalat/i.test(a.stage || '') ? 'bad' : ''), chip('CSM', a.csm), chip('Onboarding', a.ob), chip('Health', a.health, tone(a.health)), chip('Mood', a.mood, tone(a.mood)), chip('Risk', a.risk, tone(a.risk)), chip('Escalation', e.past, 'warn'), chip('Contract ends', a.contractEnd), chip('Tickets', a.tickets), chip('FCR', a.fcr != null ? a.fcr + '%' : null)])];
        if (watch.length) kids.push(h('ul', { class: 'ax-lc-watch', 'aria-label': 'Watch for' }, watch.map(function (w) { return h('li', {}, [icon('bulb', 'sm'), h('span', { text: w })]); })));
        if (an.headline) { var d = h('details', { class: 'ax-lc-acmore' }, [h('summary', { text: 'Full review' + (an.at ? ' (' + an.at + ')' : '') }), h('p', { text: an.headline }), an.healthWhy ? h('p', { class: 'ax-muted', text: 'Health: ' + an.healthWhy }) : null, an.moodWhy ? h('p', { class: 'ax-muted', text: 'Mood: ' + an.moodWhy }) : null]); if (t.reviewOpen) d.open = true; d.addEventListener('toggle', function () { t.reviewOpen = d.open; }); kids.push(d); }
        body.appendChild(sec('Account review', 'building', kids));
        var rec = a.recent || [];
        body.appendChild(sec('Recent tickets', 'clock', rec.length ? [h('ol', { class: 'ax-lc-hist' }, rec.map(function (r) {
          return h('li', {}, [h('div', { class: 'ax-lc-h1' }, [tkLink(r.number), h('span', { class: 'ax-lc-hs ' + (/closed|resolved/i.test(r.status) ? 'ok' : 'open'), text: r.status || '' }), h('time', { text: r.at })]), h('p', { text: r.subject }), r.fix ? h('p', { class: 'ax-lc-fix', text: 'Fixed by: ' + r.fix }) : null]);
        }))] : [h('p', { class: 'ax-lc-hint', text: 'No tickets on this account.' })], rec.length ? h('span', { class: 'ax-lc-cnt', text: String(rec.length) }) : null));
      }
      var sim = t.similar || [];
      body.appendChild(sec('Similar solved cases', 'book', sim.length ? [h('ol', { class: 'ax-lc-hist' }, sim.map(function (r) {
        return h('li', {}, [h('div', { class: 'ax-lc-h1' }, [tkLink(r.number), r.module ? h('span', { class: 'ax-lc-hs', text: r.module }) : null, h('time', { text: r.at || '' })]), h('p', { text: r.title }), r.fix ? h('p', { class: 'ax-lc-fix', text: 'What fixed it: ' + r.fix }) : null]);
      }))] : [h('p', { class: 'ax-lc-hint', text: t.sugg ? 'No close match in solved tickets and chats.' : 'Found when Expert writes the reply.' })]));
      var shots = t.msgs.filter(function (m) { return m.file && m.file.image && m.who === 'client'; });
      if (shots.length) body.appendChild(sec('Screenshots from the client', 'image', [h('div', { class: 'ax-lc-shots' }, shots.map(function (m) {
        var img = h('img', { src: imgUrl(t, m), alt: m.file.name, loading: 'lazy' }), b = h('button', { type: 'button', class: 'ax-lc-shotb', title: m.file.name }, [img]);
        img.addEventListener('error', function () { b.classList.add('bad'); b.replaceChildren(icon('image', 'sm'), h('span', { text: 'Not loaded' })); });
        b.addEventListener('click', function () { if (!b.classList.contains('bad')) openLb(img.src, m.file.name, m.seen || ''); });
        return h('figure', {}, [b, m.seen ? h('figcaption', { text: m.seen }) : h('figcaption', { class: 'ax-muted', text: m.file.name })]);
      }))]));
      insight.scrollTop = keepTop;
    }

    var SHOT = /^\s*\[Screenshot: ([^\]]+)\]\s*$/;
    function parts(reply) {
      var out = [];
      String(reply || '').split(/\n\s*\n/).forEach(function (block) {
        var txt = [];
        block.split('\n').forEach(function (line) { var s = SHOT.exec(line); if (s) { if (txt.length) { out.push({ text: txt.join('\n').trim() }); txt = []; } out.push({ shot: s[1].trim() }); } else txt.push(line); });
        if (txt.join('').trim()) out.push({ text: txt.join('\n').trim() });
      });
      return out;
    }
    function plain(reply) { return parts(reply).filter(function (p) { return p.text; }).map(function (p) { return p.text; }).join('\n\n'); }
    function copyIcon(text, label) { var b = h('button', { type: 'button', class: 'ax-lc-cp', 'aria-label': label, title: label }, [icon('copy', 'sm'), h('span', { text: 'Copy' })]); b.addEventListener('click', function () { copy(text, b); }); return b; }
    function mini(ic, label, fn, dis) { return h('button', { type: 'button', class: 'ax-mini', disabled: dis ? true : null, onclick: fn }, [icon(ic, 'sm'), label]); }
    // ── Client gone quiet (Batch 223): 2, 5 and 7 minute follow-ups, in the team's own words learned from past chats ──
    var FU_AT = [2, 5, 7], FU_NAME = ['Follow-up 1', 'Follow-up 2', 'Close the chat'];
    function quietState(t) {
      var si = t.silence; if (!si || !si.since || !t.chat || !t.chat.open) return null;
      var mins = Math.max(0, (Date.now() - Date.parse(si.since)) / 60000), due = 0;
      FU_AT.forEach(function (m, i) { if (mins >= m) due = i + 1; });
      return { mins: Math.floor(mins), sent: si.sent || 0, due: due > (si.sent || 0) ? due : 0, key: (due > (si.sent || 0) ? due : 0) + ':' + si.lastAgent };
    }
    function wantFollowup(t) {
      var q = quietState(t); if (!q || !q.due || t.fuKey === q.key || t.fuBusy) return;
      t.fuBusy = true; t.fuKey = q.key; t.fu = null; t.fuErr = '';
      if (active === t.ref) paintSide();
      ctx.api('/api/livechat/' + encodeURIComponent(t.ref) + '/followup', { acct: t.acct || '', id: (t.chat && t.chat.id) || '' })
        .then(function (j) { t.fu = j.followup; if (j.silence) t.silence = j.silence; })
        .catch(function (e) { t.fuErr = e.message; }).then(function () { t.fuBusy = false; if (active === t.ref) paintSide(); });
    }
    function quietCard(t) {
      var q = quietState(t); if (!q) return null;
      var steps = h('ol', { class: 'ax-lc-fusteps', 'aria-label': 'Follow-up steps' }, FU_AT.map(function (m, i) {
        var n = i + 1, st = n <= q.sent ? 'done' : n === q.due ? 'due' : n < q.due ? 'skip' : 'next';
        return h('li', { class: 'ax-lc-fus ' + st }, [h('span', { class: 'ax-lc-fun', text: st === 'done' ? '' : String(n) }, st === 'done' ? [icon('check', 'sm')] : null), h('b', { text: FU_NAME[i] }), h('span', { text: st === 'done' ? 'Sent' : st === 'due' ? 'Due now' : m + ' min' })]);
      }));
      var kids = [h('div', { class: 'ax-lc-fuhd' }, [icon('clock', 'sm'), h('b', { text: 'Client quiet for ' + (q.mins < 1 ? 'under a minute' : q.mins + ' min') }), h('span', { class: 'ax-muted', text: q.sent ? q.sent + ' follow-up' + (q.sent > 1 ? 's' : '') + ' sent' : '' })]), steps];
      if (q.due) {
        if (t.fuBusy && !t.fu) kids.push(h('div', { class: 'ax-lc-skel', 'aria-hidden': 'true' }, [h('i'), h('i')]));
        else if (t.fuErr) kids.push(h('div', { class: 'gd-note', text: t.fuErr }));
        else if (t.fu && t.fu.reply) {
          var f = t.fu, cp = h('button', { type: 'button', class: 'gd-btn primary ax-lc-wide' }, [icon('copy', 'sm'), 'Copy ' + FU_NAME[f.stage - 1].toLowerCase()]);
          cp.addEventListener('click', function () { copy(f.reply, cp); });
          kids.push(h('div', { class: 'ax-lc-bub fu' }, [h('div', { class: 'ax-lc-btx' }, [linky(f.reply)])]));
          if (f.blanks && f.blanks.length) kids.push(h('p', { class: 'ax-lc-hint' }, ['Fill in before sending: ' + f.blanks.join(', ')]));
          kids.push(cp);
          kids.push(h('p', { class: 'ax-lc-fusrc' }, [icon(f.source === 'learned' ? 'book' : 'spark', 'sm'), f.source === 'learned' ? 'Your team\'s usual follow-up, learned from past chats and filled in for this client' : (f.note || 'Written by Expert in your team\'s usual style')]));
        }
      } else if (q.sent < 3) kids.push(h('p', { class: 'ax-lc-hint', text: FU_NAME[q.sent] + ' is due at ' + FU_AT[q.sent] + ' min if the client stays quiet.' }));
      return h('div', { class: 'ax-lc-quiet' + (q.due ? ' due' : '') }, kids);
    }
    function replied(t, basis) { var i = -1; for (var k = 0; k < t.msgs.length; k++) if (t.msgs[k].id === basis) i = k; return i >= 0 && t.msgs.slice(i + 1).some(function (m) { return m.who === 'agent'; }); }

    // ── Expert's reply ──
    function paintSide() {
      var fEl = document.activeElement, keepAsk = fEl && fEl.classList && fEl.classList.contains('ax-lc-ask');
      clear(side);
      var t = find(active);
      if (!t || !t.chat) { side.appendChild(h('div', { class: 'ax-lc-shd' }, [h('h3', {}, [icon('spark', 'sm'), 'Next reply'])])); side.appendChild(h('p', { class: 'ax-lc-hint pad', text: "Open a chat to see Expert's reply." })); return; }
      var s = t.sugg, stale = s && t.last && s.basis !== t.last, sent = s && !stale && replied(t, s.basis);
      var state = t.busy ? ['Writing', 'ai'] : stale ? ['Out of date', 'warn'] : sent ? ['You replied', ''] : s ? (t.edited ? ['Edited', ''] : s.improved ? ['Improved', 'ok'] : ['Ready', 'ok']) : null;
      side.appendChild(h('div', { class: 'ax-lc-shd' }, [h('h3', {}, [icon('spark', 'sm'), 'Next reply']),
        state ? h('span', { class: 'ax-lc-pill ' + state[1] }, [state[0] + (s && !t.busy ? ' ' + time(s.at) : ''), t.busy ? h('span', { class: 'ax-lc-dots', 'aria-hidden': 'true' }, [h('i'), h('i'), h('i')]) : null]) : null]));
      var bodyEl = h('div', { class: 'ax-lc-sbody' }); side.appendChild(bodyEl);
      var quiet = quietCard(t); if (quiet) bodyEl.appendChild(quiet);
      if (s && (stale || t.busy)) bodyEl.appendChild(h('div', { class: 'ax-lc-stale', role: 'status' }, [icon(t.busy ? 'spark' : 'warn', 'sm'), h('span', { text: t.busy ? 'Reading the whole chat, the screenshots and the account history...' : 'The client wrote again. This reply is for an earlier message.' }),
        !t.busy ? h('button', { type: 'button', class: 'ax-mini', onclick: function () { suggest(t, true); } }, [icon('refresh', 'sm'), 'Write for the latest']) : null]));
      else if (sent) bodyEl.appendChild(h('div', { class: 'ax-lc-stale soft' }, [icon('check', 'sm'), h('span', { text: 'You have replied since. A new reply is written when the client writes again.' })]));
      if (t.sError) bodyEl.appendChild(h('div', { class: 'gd-note', text: t.sError }));
      if (!s) {
        if (t.busy) { bodyEl.appendChild(h('p', { class: 'ax-lc-hint', text: 'Reading the whole chat, the screenshots and the account history...' })); bodyEl.appendChild(h('div', { class: 'ax-lc-skel', 'aria-hidden': 'true' }, [h('i'), h('i'), h('i')])); }
        else if (t.last && !quietState(t)) bodyEl.appendChild(h('button', { type: 'button', class: 'gd-btn primary ax-lc-wide', onclick: function () { suggest(t, true); } }, [icon('spark', 'sm'), 'Write the next reply']));
        else bodyEl.appendChild(h('p', { class: 'ax-lc-hint', text: 'Expert writes a reply as soon as the client sends a message.' }));
        return;
      }
      if (s.situation) bodyEl.appendChild(h('div', { class: 'ax-lc-read' }, [h('b', { text: "Expert's read" }), h('p', { text: s.situation })]));
      if (t.edit) {
        var ta = h('textarea', { class: 'ax-lc-ta', rows: '10', 'aria-label': 'Edit the reply' }); ta.value = s.reply;
        bodyEl.appendChild(h('p', { class: 'ax-lc-hint', text: 'Leave a blank line between messages. Keep [Screenshot: ...] on its own line.' }));
        bodyEl.appendChild(ta);
        bodyEl.appendChild(h('div', { class: 'ax-lc-row' }, [
          h('button', { type: 'button', class: 'gd-btn primary', text: 'Save', onclick: function () { t.prev = s; t.sugg = Object.assign({}, s, { reply: ta.value.trim(), at: new Date().toISOString() }); t.edit = false; t.edited = true; paintSide(); } }),
          h('button', { type: 'button', class: 'gd-btn', text: 'Cancel', onclick: function () { t.edit = false; paintSide(); } })]));
        setTimeout(function () { ta.focus(); }, 20);
        return;
      }
      var ps = parts(s.reply), texts = ps.filter(function (x) { return x.text; }).length, n = 0, anim = t.fresh;
      var ol = h('ol', { class: 'ax-lc-out' + (t.busy || stale || sent ? ' dim' : '') + (anim ? ' in' : ''), 'aria-label': 'Messages to send, in order' });
      ps.forEach(function (p, i) {
        var li;
        if (p.shot) li = h('li', { class: 'ax-lc-shot' }, [icon('image', 'sm'), h('div', {}, [h('b', { text: 'Send a screenshot' }), h('span', { text: p.shot })])]);
        else { n++; li = h('li', { class: 'ax-lc-bub' }, [texts > 1 ? h('span', { class: 'ax-lc-n', text: String(n) }) : null, h('div', { class: 'ax-lc-btx' }, [linky(p.text)]), copyIcon(p.text, 'Copy message ' + n)]); }
        li.style.setProperty('--i', i); ol.appendChild(li);
      });
      t.fresh = false;
      bodyEl.appendChild(ol);
      var all = h('button', { type: 'button', class: 'gd-btn primary ax-lc-wide' }, [icon('copy', 'sm'), h('span', { text: texts > 1 ? 'Copy all ' + texts + ' messages' : 'Copy reply' })]);
      all.addEventListener('click', function () { copy(plain(s.reply), all); });
      bodyEl.appendChild(all);
      bodyEl.appendChild(h('div', { class: 'ax-lc-row ax-lc-tools' }, [
        mini('edit', 'Edit', function () { t.edit = true; paintSide(); }),
        mini('refresh', 'Write again', function () { suggest(t, true); }, t.busy),
        t.prev ? mini('refresh', 'Undo', function () { var x = t.sugg; t.sugg = t.prev; t.prev = x; t.edited = false; paintSide(); }) : null]));
      if (s.handover) bodyEl.appendChild(h('div', { class: 'ax-lc-hand' }, [icon('warn', 'sm'), h('div', {}, [h('b', { text: 'Hand over' }), h('span', { text: s.handover })])]));
      var notes = [];
      if (s.why) notes.push(h('p', { class: 'ax-lc-why', text: s.why }));
      if (s.cases && s.cases.length) notes.push(h('p', { class: 'ax-lc-used' }, ['Based on '].concat(s.cases.map(function (c, i) { return h('span', {}, [i ? ', ' : '', tkLink(c)]); }))));
      if (s.checks && s.checks.length) notes.push(h('ul', { class: 'ax-lc-checks' }, s.checks.map(function (x) { return h('li', {}, [icon('check', 'sm'), h('span', { text: x })]); })));
      if (s.kbUrl) notes.push(h('div', { class: 'ax-lc-kb' }, [icon('book', 'sm'), h('a', { href: s.kbUrl, target: '_blank', rel: 'noopener', text: s.kb || 'Help Center article' }), copyIcon(s.kbUrl, 'Copy article link')]));
      if (notes.length) bodyEl.appendChild(h('div', { class: 'ax-lc-notes' }, [h('h4', { text: 'Before you send' })].concat(notes)));
      side.appendChild(improveBox(t));
      if (keepAsk) { var a = side.querySelector('.ax-lc-ask'); if (a) a.focus(); }
    }
    function improveBox(t) {
      var inp = h('input', { type: 'text', class: 'ax-lc-ask', placeholder: 'Tell Expert what to change', 'aria-label': 'Tell Expert what to change', maxlength: '400' }); inp.value = t.ask || '';
      inp.addEventListener('input', function () { t.ask = inp.value; });
      var go = h('button', { type: 'submit', class: 'ax-lc-go', 'aria-label': 'Improve the reply', disabled: t.busy ? true : null }, [icon('send', 'sm')]);
      var f = h('form', { class: 'ax-lc-imp' }, [h('h4', {}, [icon('spark', 'sm'), 'Improve with AI']),
        h('div', { class: 'ax-lc-chips' }, QUICK.map(function (q) { return h('button', { type: 'button', class: 'ax-lc-chip', text: q, disabled: t.busy ? true : null, onclick: function () { inp.value = t.ask = q; improve(t); } }); })),
        h('div', { class: 'ax-lc-askw' }, [inp, go])]);
      f.addEventListener('submit', function (e) { e.preventDefault(); improve(t); });
      return f;
    }

    function loadChat(t) {
      return ctx.api('/api/livechat/' + encodeURIComponent(t.ref) + '?id=' + encodeURIComponent((t.chat && t.chat.id) || '') + (t.acct ? '&acct=' + encodeURIComponent(t.acct) : '')).then(function (j) {
        t.loaded = true; var was = t.last, before = JSON.stringify([t.msgs.length, t.account, t.similar, t.msgs.map(function (m) { return m.seen ? 1 : 0; })]);
        t.chat = j.chat; t.msgs = j.messages || []; t.error = ''; lastSync = Date.now();
        t.silence = j.silence || null;
        t.account = j.account || null; t.similar = j.similar && j.similar.length ? j.similar : t.similar;
        if (j.suggestion && (!t.sugg || t.sugg.basis !== j.suggestion.basis)) { t.sugg = j.suggestion; t.edited = false; t.fresh = true; }
        t.last = j.lastClientId;
        if (t.last && was && t.last !== was && active !== t.ref) t.unread = true;
        if (t.own || t.ref === active) wantFollowup(t);
        if (t.last && t.chat.open && (t.own || t.ref === active) && !t.busy && t.failed !== t.last && (!t.sugg || t.sugg.basis !== t.last)) suggest(t, false);
        t._changed = was !== t.last || before !== JSON.stringify([t.msgs.length, t.account, t.similar, t.msgs.map(function (m) { return m.seen ? 1 : 0; })]);
      }).catch(function (e) {
        t.error = e.message; t._changed = true;
        // Batch 221: a chat that moved to another agent (offered to you, then given to someone else) leaves your list.
        if (!t.manual && /not one of your chats/i.test(e.message)) { tabs = tabs.filter(function (x) { return x !== t; }); if (active === t.ref) { active = tabs.length ? tabs[0].ref : null; paint(); } }
      }).then(function () { paintList(); paintSync(); if (active === t.ref && t._changed !== false) { paintConvo(); paintInsight(); if (!t.edit) paintSide(); } });
    }
    function suggest(t, force) {
      if (t.busy && !force) return; t.busy = true; t.sError = ''; if (active === t.ref) { paintSide(); paintConvo(); } paintList();
      var basis = t.last;
      return ctx.api('/api/livechat/' + encodeURIComponent(t.ref) + '/suggest', { force: !!force, acct: t.acct || '', id: (t.chat && t.chat.id) || '' }).then(function (j) { if (t.sugg && t.sugg.reply) t.prev = t.sugg; t.sugg = j.suggestion; t.edit = false; t.edited = false; t.failed = null; t.fresh = true; })
        .catch(function (e) { t.sError = e.message; t.failed = basis; }).then(function () { t.busy = false; if (active === t.ref) { paintSide(); paintConvo(); } paintList(); loadChat(t); });
    }
    function improve(t) {
      var ask = String(t.ask || '').trim(); if (!ask || !t.sugg || t.busy) return;
      t.busy = true; t.sError = ''; paintSide();
      return ctx.api('/api/livechat/' + encodeURIComponent(t.ref) + '/improve', { instruction: ask, current: t.sugg.reply, acct: t.acct || '', id: (t.chat && t.chat.id) || '' }).then(function (j) { t.prev = t.sugg; t.sugg = j.suggestion; t.ask = ''; t.edited = false; t.fresh = true; ctx.toast('Reply improved'); })
        .catch(function (e) { t.sError = e.message; }).then(function () { t.busy = false; paintSide(); });
    }
    function loadMine() {
      return ctx.api('/api/livechat/mine').then(function (j) {
        err = ''; any = !!j.any; isAll = !!j.all; lastSync = Date.now();
        var live = {};
        (j.chats || []).forEach(function (c) {
          live[c.ref] = 1; var t = find(c.ref);
          if (!t) { t = tab(c.ref, false); t.own = c.own !== false; t.chat = c; tabs.push(t); if (t.own && active && active !== c.ref) t.unread = true; if (t.own) loadChat(t); }
          else { t.own = c.own !== false || t.own; if (!t.msgs.length) t.chat = c; }
        });
        // Someone else's chat that has ended leaves the list on its own (admins); your own stay until you close them.
        // Batch 243: an ended chat leaves the list by itself 2 minutes after it ends (the one you are reading stays until
        // you move to another chat, or 15 minutes). Chats you added by number stay until you close them.
        var now = Date.now();
        tabs.forEach(function (t) { var ended = !live[t.ref] && t.chat && t.chat.open === false; if (ended && !t.endedAt) t.endedAt = now; if (!ended) t.endedAt = 0; });
        var gone = function (t) { return !t.manual && t.endedAt && now - t.endedAt > (t.ref === active ? 15 * 60000 : 2 * 60000); };
        tabs = tabs.filter(function (t) { return !gone(t) && (live[t.ref] || t.manual || (t.own && !t.error) || (t.ref === active && !t.error) || (!t.chat && !t.error)); });
        if (active && !find(active)) active = null;
        if (!active && tabs.length) select(tabs[0].ref); else { paintSync(); paintNote(); paintList(); }
      }).catch(function (e) { err = e.message; paint(); });
    }
    // Agents keep SalesIQ in another browser tab, so this page keeps listening while it is in the background.
    function start() {
      clearInterval(tMine); clearInterval(tChat); clearInterval(tTick);
      tMine = setInterval(loadMine, 10000);
      var tick = 0;
      tChat = setInterval(function () { tick++; tabs.forEach(function (t) { if (t.ref === active ? true : t.own && tick % 3 === 0 && (!t.chat || t.chat.open)) if (!t.loading) { t.loading = true; loadChat(t).then(function () { t.loading = false; }); } }); }, 4000);
      tTick = setInterval(function () {
        paintSync(); paintList();
        var t = find(active); if (!t) return; var q = quietState(t), k = q ? q.mins + ':' + q.due : '';
        if (k !== t.quietKey) { t.quietKey = k; if (!t.edit) paintSide(); wantFollowup(t); }
      }, 5000);
      document.addEventListener('visibilitychange', function () { if (document.visibilityState !== 'visible') return; loadMine(); if (active) { var t = find(active); if (t) loadChat(t); } }); // Batch 397: the chat list too, so a chat that came in while the tab was hidden shows at once
    }
    paint(); loadMine().then(function () { tabs.forEach(function (t) { if (!t.chat && !t.error) loadChat(t); }); }); start();
    return { reload: function () { loadMine(); if (active) { var t = find(active); if (t) loadChat(t); } }, open: function (ref) { var t = find(ref); if (!t) { t = tab(ref, true); tabs.push(t); save(); } select(t.ref); } };
  }

  // Batch 247 (from Aria's Deep research and Strategise): admins plan a bigger question, check the plan, run it in the
  // background and read the report (or get a Google Chat message when it is ready).
  function Research(panel, ctx) {
    var root = h('div', { class: 'ax-teach ax-rs' }); panel.appendChild(root);
    var S = { kind: 'deep', runs: [], cur: null, poll: null };
    var listBox = h('div', { class: 'ax-rs-list' }), main = h('div', { class: 'ax-rs-main' });
    var q = h('textarea', { class: 'ax-in', rows: '3', 'aria-label': 'What do you want researched?' });
    var kindBox = h('div', { class: 'ax-seg', role: 'radiogroup', 'aria-label': 'Kind' });
    var KINDS = [['deep', 'Deep research', 'A bigger question answered in parts, with a report'], ['strategy', 'Strategise', 'A goal turned into levers, causes and ranked actions']];
    function paintKind() { clear(kindBox); KINDS.forEach(function (k) { kindBox.appendChild(h('button', { type: 'button', role: 'radio', 'aria-checked': String(S.kind === k[0]), title: k[2], onclick: function () { S.kind = k[0]; paintKind(); q.placeholder = S.kind === 'deep' ? 'For example: why did T1 transfers to VoIP rise in October, by reason and by agent?' : 'For example: how can T1 cut transfers that were not needed by 30% by the end of the quarter?'; } }, [k[1]])); }); }
    paintKind(); q.placeholder = 'For example: why did T1 transfers to VoIP rise in October, by reason and by agent?';
    var planB = h('button', { type: 'submit', class: 'gd-btn primary' }, ['Plan it']), msg = h('p', { class: 'ax-err-t', role: 'status' });
    root.appendChild(h('div', { class: 'ax-teach-hd' }, [h('div', null, [h('h1', { text: 'Research' }), h('p', { class: 'ax-muted', text: 'For questions that need several analyses. Expert plans the parts first; you check the plan, then it researches each part from the Desk, CRM, call and Aria data and writes a report with its confidence and what it could not answer. Usually 5 to 15 minutes; you can leave the page.' })])]));
    root.appendChild(h('form', { class: 'ax-card ax-rs-new', onsubmit: function (ev) { ev.preventDefault(); var t = q.value.trim(); if (t.length < 10) { msg.textContent = 'Write the question you want researched.'; return; }
      planB.disabled = true; planB.textContent = 'Planning...'; msg.textContent = '';
      ctx.api('/api/guides/expert/research/plan', { question: t, kind: S.kind }).then(function (r) { q.value = ''; openRun(r.run); loadList(); }).catch(function (e) { msg.textContent = e.message; }).then(function () { planB.disabled = false; planB.textContent = 'Plan it'; }); } },
      [kindBox, q, h('div', { class: 'ax-row' }, [micButton(ctx, q), h('span', { class: 'ax-sp' }), planB]), msg]));
    root.appendChild(h('div', { class: 'ax-rs-grid' }, [h('aside', null, [h('h3', { text: 'Your runs' }), listBox]), main]));
    var ST = { planned: 'Plan ready', running: 'Running', done: 'Report ready', failed: 'Failed', stopped: 'Stopped' };
    function loadList() {
      ctx.api('/api/guides/expert/research').then(function (r) { S.runs = r.runs || []; clear(listBox);
        if (!S.runs.length) listBox.appendChild(h('p', { class: 'ax-muted', text: 'None yet.' }));
        S.runs.forEach(function (x) { listBox.appendChild(h('button', { type: 'button', class: 'ax-rs-item' + (S.cur && S.cur.id === x.id ? ' on' : ''), onclick: function () { load(x.id); } }, [h('b', { text: x.title || x.question.slice(0, 70) }), h('span', { class: 'ax-muted', text: (x.kind === 'strategy' ? 'Strategise' : 'Deep research') + ' · ' + (ST[x.status] || x.status) })])); });
      }).catch(function () {});
    }
    function load(id) { ctx.api('/api/guides/expert/research/' + id).then(function (r) { openRun(r.run); }).catch(function (e) { ctx.toast && ctx.toast(e.message); }); }
    function openRun(x) {
      S.cur = x; clearTimeout(S.poll); clear(main);
      try { if (location.hash !== '#research/' + x.id) history.replaceState(null, '', '#research/' + x.id); } catch (e) {}
      var P = x.plan || {};
      main.appendChild(h('div', { class: 'ax-rs-hd' }, [h('h2', { text: P.title || x.question }), h('span', { class: 'ax-badge mod', text: (x.kind === 'strategy' ? 'Strategise' : 'Deep research') + ' · ' + (ST[x.status] || x.status) })]));
      main.appendChild(h('p', { class: 'ax-muted', text: x.question }));
      if (P.goal) main.appendChild(h('p', null, [h('b', { text: 'Goal: ' }), P.goal]));
      if (P.assumptions && P.assumptions.length) main.appendChild(h('details', { class: 'ax-lim', open: x.status === 'planned' ? 'open' : null }, [h('summary', { text: 'Assumptions (' + P.assumptions.length + ')' }), h('ul', null, P.assumptions.map(function (a) { return h('li', { text: a }); }))]));
      if (P.levers && P.levers.length) main.appendChild(h('details', { class: 'ax-lim', open: x.status === 'planned' ? 'open' : null }, [h('summary', { text: 'Driver tree (' + P.levers.length + ' levers)' }), h('ul', null, P.levers.map(function (l) { return h('li', null, [h('b', { text: l.lever }), ': ' + l.how + (l.measure ? ' (' + l.measure + ')' : '')]); }))]));
      var boxes = [];
      var partsEl = h('ol', { class: 'ax-rs-parts' }, x.parts.map(function (p) {
        var cb = h('input', { type: 'checkbox', checked: p.on ? 'checked' : null, disabled: x.status === 'running' || x.status === 'done' ? 'disabled' : null, 'aria-label': 'Include ' + p.title }); boxes.push(cb);
        var st = p.status === 'done' ? 'Answered' + (p.lookups ? ', ' + p.lookups + ' lookups' : '') + (p.ms ? ', ' + Math.round(p.ms / 1000) + 's' : '') : p.status === 'running' ? 'Researching...' : p.status === 'failed' ? 'Could not answer' + (p.error ? ': ' + p.error : '') : '';
        return h('li', { class: 'ax-rs-part ' + (p.status || '') }, [h('label', { class: 'ax-row' }, [cb, h('b', { text: p.title })]), h('p', { class: 'ax-muted', text: p.question }), p.limits ? h('p', { class: 'ax-rs-lim', text: 'Known limits: ' + p.limits }) : null, st ? h('p', { class: 'ax-rs-st', text: st }) : null,
          p.answer ? h('details', null, [h('summary', { text: 'What this part found' }), h('pre', { class: 'ax-inv-sum' }, [linkTickets(p.answer)])]) : null]);
      }));
      main.appendChild(h('h3', { text: 'Parts' })); main.appendChild(partsEl);
      var note = h('input', { class: 'ax-in', type: 'text', placeholder: 'Anything to steer it (optional), for example: ignore October 1 to 3, the outage week', value: x.note || '' });
      var on = function () { return boxes.map(function (b, i) { return b.checked ? i : -1; }).filter(function (i) { return i >= 0; }); };
      var act = function (notify) { ctx.api('/api/guides/expert/research/' + x.id + '/run', { on: on(), notify: notify, note: note.value }).then(function (r) { openRun(r.run); loadList(); }).catch(function (e) { ctx.toast && ctx.toast(e.message); }); };
      if (x.status === 'planned' || x.status === 'stopped' || x.status === 'failed') {
        main.appendChild(dlab('Steer it', note));
        main.appendChild(h('div', { class: 'ax-row' }, [h('button', { type: 'button', class: 'gd-btn primary', onclick: function () { act(false); } }, [x.status === 'planned' ? 'Run' : 'Resume']),
          h('button', { type: 'button', class: 'gd-btn', onclick: function () { act(true); } }, [(x.status === 'planned' ? 'Run' : 'Resume') + ' and message me when done']),
          h('button', { type: 'button', class: 'gd-btn', onclick: function () { q.value = x.question; S.kind = x.kind; paintKind(); q.focus(); } }, ['Edit question'])]));
        if (x.error) main.appendChild(h('p', { class: 'ax-muted', text: x.error }));
      }
      if (x.status === 'running') {
        main.appendChild(h('div', { class: 'ax-row' }, [h('span', { class: 'ax-muted', text: 'Working on it. You can leave this page.' }), h('button', { type: 'button', class: 'gd-btn', onclick: function () { ctx.api('/api/guides/expert/research/' + x.id + '/stop', {}).then(function (r) { openRun(r.run); loadList(); }); } }, ['Stop'])]));
        S.poll = setTimeout(function () { if (S.cur && S.cur.id === x.id && !panel.hidden) load(x.id); }, 6000);
      }
      if (x.status === 'done' && x.report) main.appendChild(report(x));
    }
    function report(x) {
      var R = x.report || {}, box = h('section', { class: 'ax-card ax-rs-rep' });
      var TAG = { Strength: 'conf-high', Problem: 'conf-low', Watch: 'conf-medium', Mixed: 'mod' };
      if (x.kind === 'strategy') {
        if (R.goal) box.appendChild(h('p', null, [h('b', { text: 'Goal: ' }), R.goal]));
        box.appendChild(h('h3', { text: 'Recommendations' }));
        (R.recommendations || []).forEach(function (rc, i) {
          var sec = h('section', { class: 'ax-fd' }, [h('h5', null, [h('span', { class: 'ax-fd-n', text: String(i + 1) }), rc.title, rc.confidence ? h('span', { class: 'ax-badge conf-' + rc.confidence, text: rc.confidence + ' confidence' }) : null])]);
          if (rc.impact) sec.appendChild(h('p', null, [h('b', { text: 'Impact: ' }), rc.impact]));
          if (rc.where) sec.appendChild(h('p', null, [h('b', { text: 'Where: ' }), linkTickets(rc.where)]));
          if (rc.why && rc.why.length) sec.appendChild(h('div', null, [h('b', { text: 'Why' }), h('ul', null, rc.why.map(function (w) { return h('li', null, [linkTickets(w)]); }))]));
          (rc.actions || []).forEach(function (a) { sec.appendChild(h('div', { class: 'ax-rs-act' }, [h('p', null, [h('span', { class: 'ax-badge ' + (a.when === 'Now' ? 'conf-high' : a.when === 'Next quarter' ? 'conf-medium' : 'mod'), text: a.when || '' }), ' ', h('b', { text: a.text })]),
            h('p', { class: 'ax-muted', text: [a.owner ? 'Owner: ' + a.owner : '', a.deadline ? 'By: ' + a.deadline : '', a.lift ? 'Lift: ' + a.lift : ''].filter(Boolean).join(' · ') }),
            a.steps && a.steps.length ? h('ol', null, a.steps.map(function (st) { return h('li', { text: st }); })) : null])); });
          box.appendChild(sec);
        });
        if (R.levers && R.levers.length) box.appendChild(h('details', { class: 'ax-lim' }, [h('summary', { text: 'Levers: today and realistic' }), h('ul', null, R.levers.map(function (l) { return h('li', null, [h('b', { text: l.lever + ': ' }), (l.today || '') + ' → ' + (l.realistic || '') + (l.kept === false ? ' (ruled out: ' + (l.why || '') + ')' : l.why ? ' (' + l.why + ')' : '')]); }))]));
        [['Options considered', R.options_considered], ['Risks', R.risks]].forEach(function (g) { if (g[1] && g[1].length) box.appendChild(h('details', { class: 'ax-lim' }, [h('summary', { text: g[0] }), h('ul', null, g[1].map(function (t) { return h('li', { text: t }); }))])); });
      } else {
        box.appendChild(h('h3', { text: 'Summary' }));
        box.appendChild(h('ul', { class: 'ax-rs-sum' }, (R.summary || []).map(function (p) { return h('li', null, [h('span', { class: 'ax-badge ' + (TAG[p.tag] || 'mod'), text: p.tag || '' }), ' ', linkTickets(p.point || ''), p.do ? h('p', { class: 'ax-muted' }, [h('b', { text: 'What to do: ' }), p.do]) : null]); })));
        (R.sections || []).forEach(function (sc) { box.appendChild(h('section', { class: 'ax-rs-sec' }, [h('h4', { text: sc.title }), h('pre', { class: 'ax-inv-sum' }, [linkTickets(sc.body || '')])])); });
      }
      box.appendChild(h('p', { class: 'ax-muted' }, [h('b', { text: 'Confidence: ' }), (R.confidence || '') + (R.confidence_why ? '. ' + R.confidence_why : '') + (R.figures ? '. Figures traced to a part: ' + R.figures : '')]));
      if (R.could_not_answer && R.could_not_answer.length) box.appendChild(h('details', { class: 'ax-lim', open: 'open' }, [h('summary', { text: 'What this could not answer' }), h('ul', null, R.could_not_answer.map(function (t) { return h('li', { text: t }); }))]));
      return box;
    }
    loadList();
    return { open: function (id) { if (id) load(id); }, reload: function () { loadList(); if (S.cur) load(S.cur.id); } };
  }
  window.AditExpert = { Ask: Ask, Kb: Kb, Teach: Teach, Rules: Rules, Triage: Triage, LiveChats: LiveChats, Research: Research };
})();
