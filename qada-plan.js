/* qada-plan.js — خطة قضاء الصيام. كل الحساب في متصفح الزائر: مفيش إرسال بيانات ولا تتبع.
   التاريخ الهجري بيتحسب بنفس طريقة index.html: جدول بدايات الشهور اللي تعلنها دار الإفتاء،
   وأي شهر مش في الجدول بيتحسب بالتقويم (تقديري). */
(function (global) {
  'use strict';

  var DAY = 86400000;

  // بدايات الشهور الهجرية كما تعلنها دار الإفتاء المصرية.
  // ضيف شعبان (٨) هنا أول ما تعلنه الدار، زي ما بنعمل في index.html.
  var IFTA_1448 = { 7: '2026-12-10' };

  var IFTA_STARTS = (function () {
    var out = [];
    for (var k in IFTA_1448) {
      var p = IFTA_1448[k].split('-');
      out.push({ ms: Date.UTC(+p[0], +p[1] - 1, +p[2], 12), y: 1448, m: +k });
    }
    out.sort(function (a, b) { return a.ms - b.ms; });
    return out;
  })();

  var hijriParts = new Intl.DateTimeFormat('en-u-ca-islamic', {
    timeZone: 'UTC', day: 'numeric', month: 'numeric', year: 'numeric'
  });

  function hijriFallback(ms) {
    var o = {};
    hijriParts.formatToParts(new Date(ms - DAY)).forEach(function (p) {
      if (p.type !== 'literal') o[p.type] = Number(p.value);
    });
    return { y: o.year, m: o.month, d: o.day };
  }

  function hijriFromIfta(ms) {
    var hit = null;
    for (var i = 0; i < IFTA_STARTS.length; i++) if (IFTA_STARTS[i].ms <= ms) hit = IFTA_STARTS[i];
    if (!hit) return null;
    var d = Math.round((ms - hit.ms) / DAY) + 1;
    if (d < 1 || d > 30) return null;
    return { y: hit.y, m: hit.m, d: d };
  }

  function hijriOf(ms) { return hijriFromIfta(ms) || hijriFallback(ms); }

  // أيام مينفعش يتصام فيها: أول شوال (عيد الفطر)، وعيد الأضحى وأيام التشريق (١٠–١٣ ذي الحجة).
  function forbidden(ms) {
    var h = hijriOf(ms);
    if (h.m === 10 && h.d === 1) return true;
    if (h.m === 12 && h.d >= 10 && h.d <= 13) return true;
    return false;
  }

  // الأيام البيض: ١٣ و١٤ و١٥ من كل شهر هجري (فتوى دار الإفتاء ١٢٤٢٠).
  function isWhite(ms) {
    var d = hijriOf(ms).d;
    return d === 13 || d === 14 || d === 15;
  }

  // بدايات رمضان التقديرية المستخدمة على الموقع (تقديري لحد ما دار الإفتاء تعلن).
  var RAMADANS = [
    { year: 1448, start: '2027-02-08' },
    { year: 1449, start: '2028-01-28' },
    { year: 1450, start: '2029-01-16' }
  ];

  function civil(iso) {
    var p = iso.split('-');
    return Date.UTC(+p[0], +p[1] - 1, +p[2], 12);
  }

  function targetFor(startMs) {
    for (var i = 0; i < RAMADANS.length; i++) {
      if (civil(RAMADANS[i].start) > startMs) {
        return { year: RAMADANS[i].year, start: civil(RAMADANS[i].start) };
      }
    }
    var last = RAMADANS[RAMADANS.length - 1];
    return { year: last.year, start: civil(last.start) };
  }

  function collect(startMs, endMs, weekdays, white) {
    var out = [];
    for (var ms = startMs; ms < endMs; ms += DAY) {
      if (forbidden(ms)) continue;
      var wd = new Date(ms).getUTCDay();
      if ((weekdays && weekdays.indexOf(wd) !== -1) || (white && isWhite(ms))) out.push(ms);
    }
    return out;
  }

  /* o = { days, weekdays: [0..6], white: bool, startMs } */
  function plan(o) {
    var startMs = o.startMs;
    var target = targetFor(startMs);
    var endMs = target.start;                 // آخر يوم للقضاء = اليوم اللي قبل رمضان
    var weekdays = o.weekdays || [];
    var white = !!o.white;
    var days = Math.max(0, Math.floor(o.days || 0));

    var chosen = collect(startMs, endMs, weekdays, white);
    var everything = collect(startMs, endMs, [0, 1, 2, 3, 4, 5, 6], true);
    var weeks = Math.max(1, (endMs - startMs) / DAY / 7);

    var enough = days > 0 && chosen.length >= days;
    var completion = enough ? chosen[days - 1] : null;

    return {
      startMs: startMs,
      ramadanStart: target.start,
      ramadanYear: target.year,
      lastDay: endMs - DAY,
      days: days,
      available: chosen.length,
      dates: chosen.slice(0, days),
      completion: completion,
      enough: enough,
      weeks: weeks,
      neededPerWeek: days / weeks,
      pacePerWeek: completion ? days / Math.max(1, (completion - startMs) / DAY / 7) : 0,
      allAvailable: everything.length,
      allCompletion: days > 0 && everything.length >= days ? everything[days - 1] : null,
      spare: enough ? chosen.length - days : 0
    };
  }

  global.QadaPlan = {
    DAY: DAY,
    RAMADANS: RAMADANS,
    plan: plan,
    hijriOf: hijriOf,
    isWhite: isWhite,
    forbidden: forbidden,
    civil: civil,
    targetFor: targetFor
  };
})(window);
