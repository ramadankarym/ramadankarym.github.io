/* Waktu salat untuk halaman Indonesia — satu sumber hitungan.
   Metode Kemenag: Subuh 20°, Isya 18°, Asar Syafi'i (bayangan 1×), ihtiyat 2 menit
   seperti jadwal resmi Kementerian Agama, imsak 10 menit sebelum Subuh.
   Dipakai dua tempat: saat build (Node) dan di browser. Tidak ada data yang dikirim. */
(function (root) {
  'use strict';
  var D2R = Math.PI / 180, R2D = 180 / Math.PI;
  function sin(d) { return Math.sin(d * D2R); }
  function cos(d) { return Math.cos(d * D2R); }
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

  /* jam lokal (belum dibulatkan) untuk sudut tertentu; dir -1 = sebelum tengah hari */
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

  function asr(y, m, d, lat, lon) {
    var s0 = sun(julian(y, m, d) + 0.5);
    var angle = -Math.atan(1 / (1 + Math.tan(Math.abs(lat - s0.decl) * D2R))) * R2D;
    return atAngle(y, m, d, lat, lon, angle, 1);
  }

  var IHTIYAT = 2;      /* menit, sama dengan jadwal resmi Kemenag */
  var IMSAK_GAP = 10;   /* menit sebelum Subuh */

  function minutes(hours, tz, ihtiyat) {
    if (isNaN(hours)) return null;
    return Math.round(hours * 60 + tz * 60) + ihtiyat;
  }

  /* y, m (1-12), d; lat/lon derajat; tz = offset jam (7 WIB, 8 WITA, 9 WIT) */
  function times(y, m, d, lat, lon, tz) {
    var fajr = minutes(atAngle(y, m, d, lat, lon, 20, -1), tz, IHTIYAT);
    var sunrise = minutes(atAngle(y, m, d, lat, lon, 0.833, -1), tz, -IHTIYAT);
    var dhuhr = minutes(noon(y, m, d, lon), tz, IHTIYAT);
    var asrT = minutes(asr(y, m, d, lat, lon), tz, IHTIYAT);
    var maghrib = minutes(atAngle(y, m, d, lat, lon, 0.833, 1), tz, IHTIYAT);
    var isha = minutes(atAngle(y, m, d, lat, lon, 18, 1), tz, IHTIYAT);
    return {
      imsak: fajr === null ? null : fajr - IMSAK_GAP,
      fajr: fajr, sunrise: sunrise, dhuhr: dhuhr,
      asr: asrT, maghrib: maghrib, isha: isha,
      /* lama puasa: dari Subuh ke Magrib, sama seperti halaman Arab
         (bukan dari imsak). Dihitung di sini supaya bangunan halaman dan
         peramban memakai satu sumber waktu yang sama. */
      fast: (fajr === null || maghrib === null) ? null : maghrib - fajr
    };
  }

  /* tanggal hari ini di zona waktu kota, tanpa bergantung pada zona perangkat */
  function today(nowMs, tzName) {
    var p = new Intl.DateTimeFormat('en-US', {
      timeZone: tzName, year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', hour12: false
    }).formatToParts(new Date(nowMs));
    var o = {};
    p.forEach(function (x) { o[x.type] = x.value; });
    return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, min: +o.minute };
  }

  /* sisa hari menuju 1 Ramadan 1448 H (malam 7 Februari 2027),
     berkurang satu setiap magrib di kota itu */
  function daysLeft(nowMs, lat, lon, tz, tzName) {
    var t = today(nowMs, tzName);
    var idx = Math.round(Date.UTC(t.y, t.m - 1, t.d) / 86400000);
    var maghrib = times(t.y, t.m, t.d, lat, lon, tz).maghrib;
    if (maghrib !== null && t.h * 60 + t.min >= maghrib) idx += 1;
    var target = Math.round(Date.UTC(2027, 1, 7) / 86400000);
    return Math.max(0, target - idx);
  }

  function hhmm(mins) {
    if (mins === null || isNaN(mins)) return '—';
    var m = ((mins % 1440) + 1440) % 1440;
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  }

  var api = { times: times, daysLeft: daysLeft, today: today, hhmm: hhmm, IHTIYAT: IHTIYAT, IMSAK_GAP: IMSAK_GAP };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RKSalat = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
