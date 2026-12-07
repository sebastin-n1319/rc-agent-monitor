/**
 * adit-reset.js
 * Nuclear CSS reset, disables ALL inline <style> blocks (except auth-gate-css)
 * and ALL external stylesheets (except Google Fonts, Chart.js, adit-theme.css).
 * Then adit-theme.css becomes the sole design source with a clean slate.
 *
 * Run this as the FIRST script in <head> so it fires before paint.
 */
(function () {
  'use strict';

  var KEEP_STYLE_IDS = { 'auth-gate-css': true, 'ui-engine-css': true, 'a11y-css': true, 'rx-injected-css': true, 'brain-injected-css': true, 'expert-widget-css': true, 'ob-css2': true, 'ws-css': true, 'ws-base': true, 'aph-css': true, 'rck-css': true, 'pfc-css': true, 'obt-css': true }; // Batch 422: roster check and patient forms styles kept too // Batch 352: outage banner styles are kept
  var KEEP_HREF_FRAGMENTS = [
    'fonts.googleapis.com',
    'fonts.gstatic.com',
    'adit-theme.css',
    'agent-view-v2.css',
    'alert-center.css',
    'schedule-admin.css',
    'anomaly-center.css',
    'offline-bridge.css',
    'bulk-actions.css',
    'predict-center.css',
    'roster-admin.css',
    'settings-admin.css',
    'desk-lifecycle-admin.css',
    'desk-lifecycle-agent.css',
    'desk-lifecycle-verify.css',
    'live-floor.css', // Session 45
    'cf1025.css', // Batch 187
    'breaks-v2.css', // Session 47
    'chat-reports.css', // Session 50
    'custom-reports.css', // Batch 225: Tickets > Reports
    't1-alerts.css', // Session 51
    't1-report.css', // Batch 466: T1 report panel
    'next-agent.css', // Batch 469: next agent panel
    'alert-hub.css', // Session 53
    'access-control.css', // Session 58
    'illus.css', // Session 63
    'notice-center.css', // Session 68
    'app-header.css', // Batch 159: new header and profile menu
    'online-now.css', // Batch 391: Online now in the header
    'voip-project.css', // Batch 250: T1 CS VoIP
    'call-qa.css', // Batch 265: Call QA
    'ticket-hygiene.css', // Batch 260: T1 CS ticket hygiene
    'call-qa-teach.css', // Batch 266: Teach the AI
    'bonus-calc.css', // Batch 166: T1 CS bonus calculator
    'appraisal.css', // Batch 193: agent appraisals
    'updates.css', // process and product updates
    'ticket-audits.css', // ticket audits
    'dark-fix.css', // Session 51
    'nx-icons.css', // Session 51
    'loading-anim.css',
    'chart.umd',
    'cdnjs.cloudflare.com'
  ];

  function shouldKeepLink(href) {
    if (!href) return false;
    for (var i = 0; i < KEEP_HREF_FRAGMENTS.length; i++) {
      if (href.indexOf(KEEP_HREF_FRAGMENTS[i]) !== -1) return true;
    }
    return false;
  }

  function disableConflictingStyles() {
    /* Disable all <style> tags except auth-gate-css */
    var styles = document.querySelectorAll('style');
    for (var i = 0; i < styles.length; i++) {
      var el = styles[i];
      if (!KEEP_STYLE_IDS[el.id]) {
        el.disabled = true;
        el.setAttribute('media', 'not all'); /* belt + braces */
      }
    }

    /* Disable external <link rel="stylesheet"> except Google Fonts / CDN / adit-theme */
    var links = document.querySelectorAll('link[rel="stylesheet"]');
    for (var j = 0; j < links.length; j++) {
      var link = links[j];
      if (!shouldKeepLink(link.getAttribute('href') || link.href)) {
        link.disabled = true;
      }
    }
  }

  /* Run immediately if DOM is ready, otherwise wait */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', disableConflictingStyles);
  } else {
    disableConflictingStyles();
  }

  /* Watch for dynamically injected <style> blocks and disable them too */
  if (window.MutationObserver) {
    var observer = new MutationObserver(function (mutations) {
      for (var m = 0; m < mutations.length; m++) {
        var added = mutations[m].addedNodes;
        for (var n = 0; n < added.length; n++) {
          var node = added[n];
          if (node.tagName === 'STYLE' && !KEEP_STYLE_IDS[node.id]) {
            node.disabled = true;
            node.setAttribute('media', 'not all');
          }
        }
      }
    });
    /* Start observing as early as possible */
    var target = document.documentElement || document.head || document.body;
    if (target) {
      observer.observe(target, { childList: true, subtree: true });
    }
  }
})();
