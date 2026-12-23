// حركة الصفحة الرئيسية: نبضة العدّاد، بارالاكس خفيف للفوانيس، ودخول متدرج للأقسام مع السكرول.
// كل الحركة CSS transforms/opacity، وبتتوقف بالكامل لو الزائر طالب حركة أقل.
(function () {
  var root = document.documentElement;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!('IntersectionObserver' in window)) return;
  root.classList.add('mv');

  /* ١) نبضة العدّاد مع كل ثانية */
  var vals = document.querySelectorAll('.time-value');
  for (var v = 0; v < vals.length; v++) {
    (function (el) {
      var obs = new MutationObserver(function () {
        el.classList.remove('is-tick');
        void el.offsetWidth;
        el.classList.add('is-tick');
      });
      obs.observe(el, { childList: true, characterData: true, subtree: true });
    })(vals[v]);
  }

  /* ٢) بارالاكس بسيط: الفوانيس والقمر بيتحركوا شوية مع السكرول */
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      root.style.setProperty('--mv-scroll', String(window.pageYOffset || 0));
      ticking = false;
    });
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ٣) دخول متدرج: كل قسم بيدخل أجزاؤه واحدة ورا التانية */
  var skip = { hero: 1, 'ibt-sheet': 1 };
  var io = new IntersectionObserver(function (entries) {
    for (var k = 0; k < entries.length; k++) {
      if (!entries[k].isIntersecting) continue;
      entries[k].target.classList.add('is-in');
      io.unobserve(entries[k].target);
    }
  }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });

  var sections = document.querySelectorAll('section');
  for (var i = 0; i < sections.length; i++) {
    var s = sections[i];
    if (s.hasAttribute('hidden') || skip[s.id] || s.classList.contains('hero') || s.classList.contains('ibt-sheet')) continue;
    var kids = [];
    for (var c = 0; c < s.children.length; c++) {
      var el = s.children[c];
      if (el.hasAttribute('hidden') || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') continue;
      kids.push(el);
      if (kids.length === 6) break;
    }
    if (kids.length < 2) {
      s.setAttribute('data-mv', '');
      io.observe(s);
      continue;
    }
    for (var n = 0; n < kids.length; n++) {
      kids[n].setAttribute('data-mv', '');
      kids[n].style.setProperty('--mv-d', (n * 0.07).toFixed(2) + 's');
      io.observe(kids[n]);
    }
  }
})();
