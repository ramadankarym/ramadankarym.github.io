(function () {
  'use strict';
  const node = document.querySelector('[data-days-left]');
  if (!node || !window.RK || typeof RK.daysLeft !== 'function') return;
  const label = node.parentNode;
  const link = document.querySelector('[data-clock-fallback]');
  const localize = new Intl.NumberFormat(document.documentElement.lang === 'ar' ? 'ar-EG' : 'en-GB');
  function refresh() {
    const n = RK.daysLeft();
    if (!Number.isFinite(n)) return;
    // Match the homepage's gold-dot treatment for Arabic zero.
    node.dataset.zero = String(n === 0);
    node.textContent = localize.format(n);
    label.hidden = false;
    if (link) link.hidden = true;
  }
  refresh();
  window.setInterval(refresh, 1000);
  window.addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', refresh);
})();
