// الطور الفلكي الحقيقي للقمر — حساب مباشر في الصفحة، بدون API خارجي.
// الطريقة: Meeus, Astronomical Algorithms (الفصل ٢٥ للشمس، ٤٧ للقمر) بنسخة
// مبسّطة: خط الطول الظاهري للشمس والقمر بالمدار الجيومركزي، والاستطالة بينهم.
//   k = (1 − cos الاستطالة) / 2   ·   متزايد لو الاستطالة < ١٨٠°
// الدقة ±٠.٣° في خط الطول ≈ ±١٪ في نسبة الإضاءة — كافية لرسم ١٢٠ بكسل.
// الملف بيشتغل في المتصفح (window.RKMoonAstro) وفي Node (module.exports) عشان
// الفحص يقدر يشغّل نفس الكود اللي الصفحة بتشغله.
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.RKMoonAstro = api;
})(typeof self !== 'undefined' ? self : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
  'use strict';
  var RAD = Math.PI / 180;
  var SYNODIC = 29.530588853; // الشهر القمري المتوسط بالأيام

  function norm360(x) { x = x % 360; return x < 0 ? x + 360 : x; }
  function toJD(ms) { return ms / 86400000 + 2440587.5; }
  function century(ms) { return (toJD(ms) - 2451545) / 36525; }

  // خط طول الشمس الظاهري (بالدرجات) — Meeus 25.2 + 25.4
  function sunLongitude(T) {
    var L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    var M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
    var C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M * RAD) +
            (0.019993 - 0.000101 * T) * Math.sin(2 * M * RAD) +
            0.000289 * Math.sin(3 * M * RAD);
    return norm360(L0 + C);
  }

  // خط طول القمر (بالدرجات) — Meeus 47.2 مع أهم الحدود الدورية (الدقة ~٠.٠١°)
  function moonLongitude(T) {
    var Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T * T +
             T * T * T / 538841 - T * T * T * T / 65194000;
    var D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T * T +
            T * T * T / 545868 - T * T * T * T / 113065000;
    var M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T * T + T * T * T / 24490000;
    var Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T * T +
             T * T * T / 69699 - T * T * T * T / 14712000;
    var F = 93.2720950 + 483202.0175233 * T - 0.0036539 * T * T -
            T * T * T / 3526000 + T * T * T * T / 863310000;
    var E = 1 - 0.002516 * T - 0.0000074 * T * T;
    var E2 = E * E;
    function s(deg) { return Math.sin(deg * RAD); }
    var sum =
      6288774 * s(Mp) +
      1274027 * s(2 * D - Mp) +
      658314 * s(2 * D) +
      213618 * s(2 * Mp) -
      185116 * E * s(M) -
      114332 * s(2 * F) +
      58793 * s(2 * D - 2 * Mp) +
      57066 * E * s(2 * D - M - Mp) +
      53322 * s(2 * D + Mp) +
      45758 * E * s(2 * D - M) -
      40923 * E * s(M - Mp) -
      34720 * s(D) -
      30383 * E * s(M + Mp) +
      15327 * s(2 * D - 2 * F) -
      12528 * s(Mp + 2 * F) +
      10980 * s(Mp - 2 * F) +
      10675 * s(4 * D - Mp) +
      10034 * s(3 * Mp) +
      8548 * s(4 * D - 2 * Mp) -
      7888 * E * s(2 * D + M - Mp) -
      6766 * E * s(2 * D + M) -
      5163 * s(D - Mp) +
      4987 * E * s(D + M) +
      4036 * E * s(2 * D - M + Mp) +
      3994 * s(2 * D + 2 * Mp) +
      3861 * s(4 * D) +
      3665 * s(2 * D - 3 * Mp) -
      2689 * E * s(M - 2 * Mp) -
      2602 * s(2 * D - Mp + 2 * F) +
      2390 * E * s(2 * D - M - 2 * Mp) -
      2348 * s(D + Mp) +
      2236 * E2 * s(2 * D - 2 * M) -
      2120 * E * s(M + 2 * Mp) -
      2069 * E2 * s(2 * M) +
      2048 * E2 * s(2 * D - 2 * M - Mp) -
      1773 * s(2 * D + Mp - 2 * F) -
      1595 * s(2 * D + 2 * F) +
      1215 * E * s(4 * D - M - Mp) -
      1110 * s(2 * Mp + 2 * F) -
      892 * s(3 * D - Mp) -
      810 * E * s(2 * D + M + Mp) +
      759 * E * s(4 * D - M - 2 * Mp) -
      713 * E2 * s(2 * M - Mp) -
      700 * E2 * s(2 * D + 2 * M - Mp) +
      691 * E * s(2 * D + M - 2 * Mp) +
      596 * E * s(2 * D - M - 2 * F) +
      549 * s(4 * D + Mp) +
      537 * s(4 * Mp) +
      520 * E * s(4 * D - M) -
      487 * s(D - 2 * Mp) -
      399 * E * s(2 * D + M - 2 * F) -
      381 * s(2 * Mp - 2 * F) +
      351 * E * s(D + M + Mp) -
      340 * s(3 * D - 2 * Mp) +
      330 * s(4 * D - 3 * Mp) +
      327 * E * s(2 * D - M + 2 * Mp) -
      323 * E2 * s(2 * M + Mp) +
      299 * E * s(D + M - Mp) +
      294 * s(2 * D + 3 * Mp);
    return norm360(Lp + sum / 1000000);
  }

  function phaseName(k, waxing) {
    if (k < 0.02) return 'new';
    if (k > 0.98) return 'full';
    if (Math.abs(k - 0.5) < 0.03) return waxing ? 'first-quarter' : 'last-quarter';
    if (k < 0.5) return waxing ? 'waxing-crescent' : 'waning-crescent';
    return waxing ? 'waxing-gibbous' : 'waning-gibbous';
  }

  var AR = {
    'new': 'محاق',
    'full': 'بدر',
    'first-quarter': 'تربيع أول',
    'last-quarter': 'تربيع أخير',
    'waxing-crescent': 'هلال متزايد',
    'waning-crescent': 'هلال متناقص',
    'waxing-gibbous': 'أحدب متزايد',
    'waning-gibbous': 'أحدب متناقص'
  };

  // الحالة الفلكية في لحظة معينة (ms من epoch)
  function state(ms) {
    var T = century(ms);
    var sun = sunLongitude(T);
    var moon = moonLongitude(T);
    var elong = norm360(moon - sun);
    var k = (1 - Math.cos(elong * RAD)) / 2;
    var waxing = elong < 180;
    return {
      ms: ms,
      sunLongitude: sun,
      moonLongitude: moon,
      elongation: elong,
      illumination: k,
      waxing: waxing,
      ageDays: (elong / 360) * SYNODIC,
      phase: phaseName(k, waxing),
      phaseAr: AR[phaseName(k, waxing)]
    };
  }

  return { state: state, sunLongitude: sunLongitude, moonLongitude: moonLongitude, phaseName: phaseName, SYNODIC: SYNODIC };
});
