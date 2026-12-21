/* Время намаза для русских страниц — один источник расчёта.
   Метод муфтиятов России: Фаджр 16°, Иша 15°; Аср по Шафии (тень 1×).
   Татарстан: Фаджр 18°, Иша 15°, Аср по Ханафи (тень 2×).
   Ихтият не добавляем: таблицы муфтиятов публикуют время без дополнительных минут.
   Используется в двух местах: при сборке (Node) и в браузере. Данные никуда не отправляются. */
(function (root) {
  'use strict';
  var D2R = Math.PI / 180, R2D = 180 / Math.PI;
  function sin(d) { return Math.sin(d * D2R); }
  function cos(d) { return Math.cos(d * D2R); }
  function tan(d) { return Math.tan(d * D2R); }
  function norm(a, n) { a -= n * Math.floor(a / n); return a < 0 ? a + n : a; }

  function sun(jd) {
    var d = jd - 2451545.0;
    var g = norm(357.529 + 0.98560028 * d, 360);
    var q = norm(280.459 + 0.98564736 * d, 360);
    var L = norm(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360);
    var e = 23.439 - 0.00000036 * d;
    var ra = Math.atan2(cos(e) * sin(L), cos(L)) * R2D / 15;
    return { decl: Math.asin(sin(e) * sin(L)) * R2D, eqt: q / 15 - norm(ra, 24) };
  }

  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }

  /* час по местному времени (без округления) для заданного угла; dir -1 = до полудня */
  function atAngle(y, m, d, lat, lon, angle, dir) {
    var jd = julian(y, m, d), t = 6, i, s, c;
    for (i = 0; i < 2; i++) {
      s = sun(jd + t / 24);
      c = (-sin(angle) - sin(s.decl) * sin(lat)) / (cos(s.decl) * cos(lat));
      if (c < -1 || c > 1) return NaN;
      t = 12 - s.eqt - lon / 15 + dir * Math.acos(c) * R2D / 15;
    }
    return t;
  }

  function noon(y, m, d, lon) {
    var s = sun(julian(y, m, d) + 0.5);
    return 12 - s.eqt - lon / 15;
  }

  /* shadow = 1 (Шафии) или 2 (Ханафи) */
  function asr(y, m, d, lat, lon, shadow) {
    var s0 = sun(julian(y, m, d) + 0.5);
    var angle = -Math.atan(1 / (shadow + tan(Math.abs(lat - s0.decl)))) * R2D;
    return atAngle(y, m, d, lat, lon, angle, 1);
  }

  var METHODS = {
    ru: { fajr: 16, isha: 15, shadow: 1, ihtiyat: 0 },
    tatarstan: { fajr: 18, isha: 15, shadow: 2, ihtiyat: 0 }
  };

  function minutes(hours, tz, ihtiyat) {
    if (isNaN(hours)) return null;
    return Math.round(hours * 60 + tz * 60) + ihtiyat;
  }

  /* y, m (1-12), d; lat/lon в градусах; tz = смещение в часах; method = METHODS[...] */
  function times(y, m, d, lat, lon, tz, method) {
    var M = method || METHODS.ru;
    var fajr = minutes(atAngle(y, m, d, lat, lon, M.fajr, -1), tz, M.ihtiyat);
    var sunrise = minutes(atAngle(y, m, d, lat, lon, 0.833, -1), tz, -M.ihtiyat);
    var dhuhr = minutes(noon(y, m, d, lon), tz, M.ihtiyat);
    var asrT = minutes(asr(y, m, d, lat, lon, M.shadow), tz, M.ihtiyat);
    var maghrib = minutes(atAngle(y, m, d, lat, lon, 0.833, 1), tz, M.ihtiyat);
    var isha = minutes(atAngle(y, m, d, lat, lon, M.isha, 1), tz, M.ihtiyat);
    return {
      fajr: fajr, sunrise: sunrise, dhuhr: dhuhr,
      asr: asrT, maghrib: maghrib, isha: isha,
      /* длительность поста: от Фаджра до Магриба, как на арабской странице */
      fast: (fajr === null || maghrib === null) ? null : maghrib - fajr
    };
  }

  /* сегодняшняя дата в часовом поясе города, без зависимости от пояса устройства */
  function today(nowMs, tzName) {
    var p = new Intl.DateTimeFormat('en-US', {
      timeZone: tzName, year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', hour12: false
    }).formatToParts(new Date(nowMs));
    var o = {};
    p.forEach(function (x) { o[x.type] = x.value; });
    return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, min: +o.minute };
  }

  /* сколько дней осталось до 1 Рамадана 1448 (вечер 7 февраля 2027),
     уменьшается на единицу на магрибе в этом городе */
  function daysLeft(nowMs, lat, lon, tz, tzName, method) {
    var t = today(nowMs, tzName);
    var idx = Math.round(Date.UTC(t.y, t.m - 1, t.d) / 86400000);
    var maghrib = times(t.y, t.m, t.d, lat, lon, tz, method).maghrib;
    if (maghrib !== null && t.h * 60 + t.min >= maghrib) idx += 1;
    var target = Math.round(Date.UTC(2027, 1, 7) / 86400000);
    return Math.max(0, target - idx);
  }

  function hhmm(mins) {
    if (mins === null || isNaN(mins)) return '—';
    var m = ((mins % 1440) + 1440) % 1440;
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  }

  var api = { times: times, daysLeft: daysLeft, today: today, hhmm: hhmm, METHODS: METHODS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RKSalat = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
