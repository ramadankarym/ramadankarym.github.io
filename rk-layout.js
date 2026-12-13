/* Ramadan Kareem - maker page layout.
   Preview sits directly under the template grid and stays in the page flow on phones, so it
   never covers the format pills, the font-size rows or the text inputs. Desktop (>=760px)
   keeps the sticky preview column (rk-layout.css).
   Revert = delete this file and the two lines that load it in index.html / en/index.html. */
(function () {
  var isAR = (document.documentElement.lang || 'ar').toLowerCase().indexOf('ar') === 0;

  function init(panel, stage, controls, tplEl, result) {
    var tplField = tplEl.closest('.rk-field');
    if (!tplField) return false;
    panel.dataset.rkNew = '1';

    tplField.classList.add('rk-tpl-field');
    tplField.setAttribute('dir', controls.getAttribute('dir') || (isAR ? 'rtl' : 'ltr'));
    panel.insertBefore(tplField, panel.firstChild);

    var slot = document.createElement('div');
    slot.className = 'rk-stage-slot';
    panel.insertBefore(slot, stage);
    slot.appendChild(stage);

    var scrim = document.createElement('div');
    scrim.className = 'rk-preview-scrim';
    document.body.appendChild(scrim);

    var head = document.querySelector('.topbar, .site-header, header');
    var hh = 0;
    if (head) {
      var hp = getComputedStyle(head).position;
      if (hp === 'fixed' || hp === 'sticky') hh = Math.round(head.getBoundingClientRect().height);
    }
    document.documentElement.style.setProperty('--rk-dock-top', (hh + 8) + 'px');

    var docked = false, expanded = false, raf = 0;

    // Phones: the floating mini preview used to sit over the المقاس pills, the حجم الخط rows
    // and the text inputs while the visitor scrolled the form. The preview now scrolls with
    // the page instead, so no control is ever covered. Set to true to bring the dock back.
    var DOCK_ON_PHONES = false;

    function setExpanded(v) {
      expanded = v;
      if (v && stage.parentNode !== document.body) document.body.appendChild(stage);
      if (!v && stage.parentNode !== slot) slot.appendChild(stage);
      stage.classList.toggle('rk-expanded', v);
      scrim.classList.toggle('on', v);
    }

    function apply(v) {
      if (v === docked) return;
      if (v) slot.style.height = slot.offsetHeight + 'px';
      docked = v;
      panel.classList.toggle('rk-dock-open', v);
      stage.classList.toggle('rk-docked', v);
      if (v) {
        stage.setAttribute('role', 'button');
        stage.setAttribute('aria-label', isAR ? 'معاينة الفيديو' : 'Video preview');
      } else {
        stage.removeAttribute('role');
        stage.removeAttribute('aria-label');
      }
      if (!v) setExpanded(false);
    }

    function measure() {
      raf = 0;
      if (!DOCK_ON_PHONES || window.innerWidth >= 760) { apply(false); return; }
      var resOn = !result.hidden && result.getBoundingClientRect().top < window.innerHeight;
      var inSection = panel.getBoundingClientRect().bottom > 60;
      apply(slot.getBoundingClientRect().bottom < 6 && inSection && !resOn);
    }

    function onScroll() { if (!raf) raf = requestAnimationFrame(measure); }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    stage.addEventListener('click', function () { if (docked) setExpanded(!expanded); });
    scrim.addEventListener('click', function () { setExpanded(false); });
    measure();
    return true;
  }

  function tryInit() {
    var panel = document.querySelector('#creator .creator-panel');
    var stage = panel && panel.querySelector('.creator-stage');
    var controls = document.getElementById('rk-controls');
    var tplEl = document.getElementById('rk-templates');
    var result = document.getElementById('rk-result');
    if (!panel || !stage || !controls || !tplEl || !result) return false;
    return init(panel, stage, controls, tplEl, result);
  }

  var tries = 0;
  function tick() {
    if (tryInit()) return;
    if (++tries > 80) {
      var host = document.getElementById('creator');
      if (host && window.MutationObserver) {
        var mo = new MutationObserver(function () { if (tryInit()) mo.disconnect(); });
        mo.observe(host, { childList: true, subtree: true });
      }
      return;
    }
    setTimeout(tick, 50);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tick);
  else tick();
})();
