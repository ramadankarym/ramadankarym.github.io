(function () {
  'use strict';
  const LANG = (document.documentElement.lang || 'ar').toLowerCase().indexOf('en') === 0 ? 'en' : 'ar';
  const localize = new Intl.NumberFormat(LANG === 'ar' ? 'ar-EG' : 'en-GB', { useGrouping: false });

  // ---- days left until Ramadan ----
  const node = document.querySelector('[data-days-left]');
  if (node && window.RK && typeof RK.daysLeft === 'function') {
    const label = node.parentNode;
    const link = document.querySelector('[data-clock-fallback]');
    const refresh = function () {
      const n = RK.daysLeft();
      if (!Number.isFinite(n)) return;
      // Match the homepage's gold-dot treatment for Arabic zero.
      node.dataset.zero = String(n === 0);
      node.textContent = localize.format(n);
      label.hidden = false;
      if (link) link.hidden = true;
    };
    refresh();
    window.setInterval(refresh, 1000);
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', refresh);
  }

  // ---- which reading is today ----
  // Day 1 of the series is 1 Rajab 1448 = 10 December 2026 (Dar al-Ifta). Readers reach a day
  // page from search or a shared link, so every page says which day is actually today instead
  // of leaving them on the wrong day.
  try {
    const SERIES_START = Date.UTC(2026, 11, 10);
    const match = location.pathname.match(/\/days\/(\d{2})\/?$/);
    const head = document.querySelector('.head');
    if (match && head && !head.querySelector('.today-line') && window.RK && typeof RK.cairoToday === 'function') {
      const pageDay = parseInt(match[1], 10);
      const today = RK.cairoToday();
      const todayDay = Math.round((Date.UTC(today.year, today.month, today.day) - SERIES_START) / 86400000) + 1;
      if (pageDay >= 1 && pageDay <= 60 && todayDay >= 1 && todayDay <= 60) {
        const p = document.createElement('p');
        p.className = 'note today-line';
        p.style.marginTop = '12px';
        if (todayDay === pageDay) {
          p.innerHTML = LANG === 'ar'
            ? '<span class="pill">قراءة النهاردة</span>'
            : '<span class="pill">Today\u2019s reading</span>';
        } else {
          const num = localize.format(todayDay);
          const href = '../' + String(todayDay).padStart(2, '0') + '/';
          p.innerHTML = LANG === 'ar'
            ? '<a class="pill" href="' + href + '">النهاردة قراءة اليوم ' + num + ' \u2190</a>'
            : '<a class="pill" href="' + href + '">Today is day ' + num + ' \u2192</a>';
        }
        head.appendChild(p);
      }
    }
  } catch (error) {}

  // ---- ختم السلسلة ----
  // الزائر بيختم القراءة اللي خلصها، والختم بيتحفظ على جهازه بس (localStorage).
  // مفيش حساب، مفيش سيرفر، ولو الذاكرة اتمسحت بيبدأ من صفر من غير أي غلط.
  try {
    const CAP = 60;                       // أيام السلسلة
    const KEY = 'rk-days-stamps';
    const page = (location.pathname.match(/\/days\/(\d{2})\/?$/) || [])[1];
    const dayNum = page ? parseInt(page, 10) : 0;
    const anchor = document.querySelector('section.action');
    if (dayNum >= 1 && dayNum <= CAP && anchor && !document.querySelector('.stamp-card')) {
      const read = function () {
        try {
          const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
          if (!Array.isArray(raw)) return [];
          return raw.filter(function (n) { return Number.isInteger(n) && n >= 1 && n <= CAP; });
        } catch (e) { return []; }
      };
      const save = function (list) {
        try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {}
      };
      let stamps = read();

      const box = document.createElement('section');
      box.className = 'action stamp-card';
      box.setAttribute('aria-live', 'polite');
      anchor.parentNode.insertBefore(box, anchor.nextSibling);

      const paint = function () {
        const count = Math.min(new Set(stamps).size, CAP);
        const done = stamps.indexOf(dayNum) !== -1;
        box.innerHTML = '';
        const kicker = document.createElement('h2');
        kicker.className = 'kicker';
        kicker.textContent = LANG === 'ar' ? 'ختم السلسلة' : 'Your series stamp';
        const line = document.createElement('p');
        line.className = 'stamp-count';
        line.innerHTML = '<b>' + localize.format(count) + '</b>'
          + ' <span>' + (LANG === 'ar' ? '/ ' + localize.format(CAP) + ' يوم مختوم' : '/ ' + CAP + ' days stamped') + '</span>';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pill stamp-btn';
        btn.textContent = done
          ? (LANG === 'ar' ? 'مختوم ✓' : 'Stamped ✓')
          : (LANG === 'ar' ? 'اختم قراءة النهارده' : 'Stamp today\u2019s reading');
        btn.disabled = done;
        btn.addEventListener('click', function () {
          if (stamps.indexOf(dayNum) === -1) stamps = stamps.concat([dayNum]).slice(0, CAP);
          save(stamps);
          paint();
        });
        box.appendChild(kicker);
        box.appendChild(line);
        box.appendChild(btn);
      };
      paint();
    }
  } catch (error) {}
})();
