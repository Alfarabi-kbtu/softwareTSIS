/* Runs before first paint (not deferred). It marks that JavaScript is available and
   hides the main content briefly so visitors who chose Kazakh or Russian do not see an
   English flash. If app.js never runs (blocked, failed to load), the safety timer shows
   the English content anyway — graceful failure instead of a blank page. */
(function () {
  'use strict';
  var root = document.documentElement;
  root.className += ' js i18n-pending';
  window.setTimeout(function () {
    root.className = root.className.replace(/\s*i18n-pending/g, '');
  }, 1200);
})();
