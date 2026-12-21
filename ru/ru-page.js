/* Русские страницы: счётчик до магриба вечера 1 Рамадана в этом городе,
   время намаза на сегодня и подсветка сегодняшней строки в расписании.
   Всё считается на устройстве, ничего не отправляется. */
(function () {
  'use strict';
  var S = window.RKSalat;
  if (!S) return;
  var b = document.body.dataset || {};
  var lat = parseFloat(b.lat), lon = parseFloat(b.lon), tz = parseInt(b.tz, 10), tzName = b.tzname, city = b.city || '';
  var method = S.METHODS[b.method] || S.METHODS.ru;
  if (!isFinite(lat) || !isFinite(lon) || !isFinite(tz) || !tzName) return;

  var el = function (id) { return document.getElementById(id); };
  var daysEl = el('rk-days'), hoursEl = el('rk-hours'), minsEl = el('rk-mins'), secsEl = el('rk-secs');
  var flipEl = el('rk-flip'), badgeEl = el('rk-tc-badge'), dayEl = el('rk-tc-day');
  var fajrEl = el('rk-tc-fajr'), dhuhrEl = el('rk-tc-dhuhr'), maghribEl = el('rk-tc-maghrib');
  var fastEl = el('rk-tc-fast');
  var rows = document.querySelectorAll('#rk-imsak tbody tr');

  /* цель: магриб вечера 1 Рамадана (7 февраля 2027) в этом городе */
  var t0 = S.times(2027, 2, 7, lat, lon, tz, method);
  var target = Date.UTC(2027, 1, 7) + (t0.maghrib - tz * 60) * 60000;
  var RAMADAN_START = Math.round(Date.UTC(2027, 1, 8) / 86400000);

  var fmtDate = new Intl.DateTimeFormat('ru-RU', { timeZone: tzName, weekday: 'long', day: 'numeric', month: 'long' });
  var pad = function (n) { return n < 10 ? '0' + n : String(n); };
  var lastDay = '';

  function set(el2, v) { if (el2) el2.textContent = v; }

  function tick() {
    var now = Date.now();
    var left = Math.max(0, target - now);
    set(daysEl, Math.floor(left / 86400000));
    set(hoursEl, pad(Math.floor(left % 86400000 / 3600000)));
    set(minsEl, pad(Math.floor(left % 3600000 / 60000)));
    set(secsEl, pad(Math.floor(left % 60000 / 1000)));

    var t = S.today(now, tzName);
    var key = t.y + '-' + t.m + '-' + t.d;
    if (key !== lastDay) {
      lastDay = key;
      var times = S.times(t.y, t.m, t.d, lat, lon, tz, method);
      set(fajrEl, S.hhmm(times.fajr));
      set(dhuhrEl, S.hhmm(times.dhuhr));
      set(maghribEl, S.hhmm(times.maghrib));
      set(fastEl, S.hhmm(times.fast));
      set(dayEl, fmtDate.format(new Date(now)));
      var idx = Math.round(Date.UTC(t.y, t.m - 1, t.d) / 86400000);
      var n = idx - RAMADAN_START + 1;
      set(badgeEl, n >= 1 && n <= 30 ? 'День ' + n : 'Сегодня');
      var iso = t.y + '-' + pad(t.m) + '-' + pad(t.d);
      rows.forEach(function (tr) { tr.classList.toggle('is-today', tr.getAttribute('data-date') === iso); });
      if (flipEl && city) set(flipEl, 'Счётчик переключается на магрибе в городе ' + city);
    }
  }

  tick();
  setInterval(tick, 1000);
})();
