/* Halaman Indonesia: hitung mundur, jadwal hari ini, dan penanda baris hari ini.
   Semua waktu dihitung di perangkat; tidak ada yang dikirim. */
(function () {
  'use strict';
  var S = window.RKSalat;
  if (!S) return;
  var b = document.body.dataset || {};
  var lat = parseFloat(b.lat), lon = parseFloat(b.lon), tz = parseInt(b.tz, 10), tzName = b.tzname;
  if (!isFinite(lat) || !isFinite(lon) || !isFinite(tz) || !tzName) return;

  var daysEl = document.getElementById('rk-days');
  var todayEl = document.getElementById('rk-today');
  var slots = document.querySelectorAll('[data-t]');
  var rows = document.querySelectorAll('#rk-imsak tbody tr');
  var fmtDate = new Intl.DateTimeFormat('id-ID', { timeZone: tzName, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  var lastKey = '';

  function paint() {
    var now = Date.now();
    var t = S.today(now, tzName);
    var key = t.y + '-' + t.m + '-' + t.d;

    if (daysEl) daysEl.textContent = S.daysLeft(now, lat, lon, tz, tzName);
    if (todayEl) todayEl.textContent = fmtDate.format(new Date(now));

    if (key !== lastKey) {
      lastKey = key;
      var times = S.times(t.y, t.m, t.d, lat, lon, tz);
      slots.forEach(function (el) {
        var v = times[el.getAttribute('data-t')];
        if (v !== undefined) el.textContent = S.hhmm(v);
      });
      var iso = t.y + '-' + String(t.m).padStart(2, '0') + '-' + String(t.d).padStart(2, '0');
      rows.forEach(function (tr) {
        tr.classList.toggle('is-today', tr.getAttribute('data-date') === iso);
      });
    }
  }

  paint();
  setInterval(paint, 30000);
})();
