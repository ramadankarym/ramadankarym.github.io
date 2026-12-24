/* qada-plan.js — خطة قضاء الصيام. كل الحساب في متصفح الزائر: مفيش إرسال بيانات ولا تتبع.
   التاريخ الهجري كله من hijri.js: بدايات الشهور اللي تعلنها دار الإفتاء المصرية، والتقديري اللي
   الموقع نفسه بينشره. مفيش أي تقويم هجري من جهاز الزائر، ولا من Intl. أي شهر لسه مفيش له بداية
   معروفة بيتشال من الحساب، والصفحة بتقول كده، مش بتحسبه من الجهاز. */
(function (global) {
  'use strict';

  var DAY = 86400000;

  // المرجع الهجري الوحيد: hijri.js. لو الملف مش محمّل، مفيش أي تاريخ هجري بيتحسب.
  var H = (typeof window !== 'undefined' && window.RKHijri) || null;

  function hijriOf(ms) { return H ? H.fromMs(ms) : null; }

  // أيام مينفعش يتصام فيها: أول شوال (عيد الفطر)، وعيد الأضحى وأيام التشريق (١٠–١٣ ذي الحجة).
  function forbidden(h) {
    if (!h) return true;                       // شهر مجهول: مش بنقترح يوم مش قادرين نتأكد منه
    if (h.m === 10 && h.d === 1) return true;
    if (h.m === 12 && h.d >= 10 && h.d <= 13) return true;
    return false;
  }

  // الأيام البيض: ١٣ و١٤ و١٥ من كل شهر هجري (فتوى دار الإفتاء ١٢٤٢٠).
  function isWhite(h) { return !!h && (h.d === 13 || h.d === 14 || h.d === 15); }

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
    var out = [], unknown = 0;
    for (var ms = startMs; ms < endMs; ms += DAY) {
      var h = hijriOf(ms);
      if (!h) { unknown++; continue; }        // مفيش بداية شهر معروفة لليوم ده: مش داخل الحساب
      if (forbidden(h)) continue;
      var wd = new Date(ms).getUTCDay();
      if ((weekdays && weekdays.indexOf(wd) !== -1) || (white && isWhite(h))) out.push(ms);
    }
    return { days: out, unknown: unknown };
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

    var enough = days > 0 && chosen.days.length >= days;
    var completion = enough ? chosen.days[days - 1] : null;

    return {
      startMs: startMs,
      ramadanStart: target.start,
      ramadanYear: target.year,
      lastDay: endMs - DAY,
      days: days,
      available: chosen.days.length,
      dates: chosen.days.slice(0, days),
      completion: completion,
      enough: enough,
      weeks: weeks,
      neededPerWeek: days / weeks,
      pacePerWeek: completion ? days / Math.max(1, (completion - startMs) / DAY / 7) : 0,
      allAvailable: everything.days.length,
      allCompletion: days > 0 && everything.days.length >= days ? everything.days[days - 1] : null,
      spare: enough ? chosen.days.length - days : 0,
      unknownDays: chosen.unknown + everything.unknown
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
    targetFor: targetFor,
    hijriReady: !!H,
    knownLabel: function (lang) { return H ? H.knownLabel(lang || 'ar') : ''; }
  };
})(window);
