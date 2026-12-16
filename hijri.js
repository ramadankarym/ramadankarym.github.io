/* hijri.js — المرجع الهجري الوحيد للموقع.
   كل تاريخ هجري في الموقع بييجي من الجدول اللي تحت: بدايات الشهور اللي تعلنها دار الإفتاء
   المصرية، بالإضافة لبدايات الشهور اللي الموقع نفسه بينشرها كتقديري (زي ١ رمضان ١٤٤٨).
   مفيش أي تقويم هجري من جهاز الزائر، ولا Intl بحوّل بالتقويم الإسلامي، ولا منطقة زمنية بتغيّر اليوم.
   أول ما دار الإفتاء تعلن شهر: عدّل تاريخه هنا وحوّل announced لـ true.
   أي شهر مش في الجدول = مجهول: الكود اللي بيقرا منه لازم يقول كده، مش يحسب من عنده.
   (الملف ده بيقرا منه app.js وindex.html وprayer-times.js وqada-plan.js.) */
(function (global) {
  'use strict';
  var DAY = 86400000;

  var AR = ['', 'محرم', 'صفر', 'ربيع الأول', 'ربيع الثاني', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
  var EN = ['', 'Muharram', 'Safar', 'Rabi‘ al-Awwal', 'Rabi‘ al-Thani', 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', 'Sha’ban', 'Ramadan', 'Shawwal', 'Dhu al-Qa‘dah', 'Dhu al-Hijjah'];

  /* بدايات الشهور. announced: true = أعلنتها دار الإفتاء. false = بداية تقديرية الموقع بينشرها أصلاً. */
  var MONTHS = [
    { y: 1448, m: 7, start: '2026-12-10', announced: true },   /* ١ رجب ١٤٤٨ — أعلنتها الدار ٩ ديسمبر ٢٠٢٦ */
    { y: 1448, m: 8, start: '2027-01-09', announced: false },  /* ١ شعبان ١٤٤٨ — بداية سلسلة الستين يوم (تقديري) */
    { y: 1448, m: 9, start: '2027-02-08', announced: false },  /* ١ رمضان ١٤٤٨ — تقديري */
    { y: 1448, m: 10, start: '2027-03-10', announced: false }  /* ١ شوال ١٤٤٨ — تقديري، على أساس ٣٠ يوم */
  ];

  function civil(iso) {
    var p = String(iso).split('-');
    return Date.UTC(+p[0], +p[1] - 1, +p[2], 12);
  }

  var STARTS = MONTHS.map(function (x) {
    return { y: x.y, m: x.m, ms: civil(x.start), announced: x.announced };
  }).sort(function (a, b) { return a.ms - b.ms; });

  function indexOf(y, m) {
    for (var i = 0; i < STARTS.length; i++) if (STARTS[i].y === y && STARTS[i].m === m) return i;
    return -1;
  }
  function monthStart(y, m) { var i = indexOf(y, m); return i < 0 ? null : STARTS[i].ms; }
  /* طول الشهر = الفرق لحد بداية الشهر اللي بعده. آخر شهر في الجدول طوله مجهول. */
  function monthLength(y, m) {
    var i = indexOf(y, m);
    if (i < 0 || i + 1 >= STARTS.length) return null;
    return Math.round((STARTS[i + 1].ms - STARTS[i].ms) / DAY);
  }
  function name(y, m, lang) { var arr = lang === 'en' ? EN : AR; return arr[m] || ''; }
  function next(y, m) {
    var i = indexOf(y, m);
    if (i < 0 || i + 1 >= STARTS.length) return null;
    return { y: STARTS[i + 1].y, m: STARTS[i + 1].m };
  }
  function prev(y, m) {
    var i = indexOf(y, m);
    if (i <= 0) return null;
    return { y: STARTS[i - 1].y, m: STARTS[i - 1].m };
  }
  /* التاريخ الهجري ليوم ميلادي (نص الظهر بتوقيت UTC). null لو اليوم برّه الجدول. */
  function fromMs(t) {
    var hit = null;
    for (var i = 0; i < STARTS.length; i++) if (STARTS[i].ms <= t) hit = STARTS[i];
    if (!hit) return null;
    var d = Math.round((t - hit.ms) / DAY) + 1;
    if (d < 1 || d > 30) return null;
    return { y: hit.y, m: hit.m, d: d, announced: hit.announced, ar: AR[hit.m], en: EN[hit.m] };
  }
  function isRamadan(t) { var h = fromMs(t); return !!h && h.m === 9; }
  /* "رجب وشعبان ١٤٤٨" — أسماء الشهور اللي عندنا بدايتها، للنصوص اللي بتوضح التغطية. */
  function knownLabel(lang) {
    var names = STARTS.map(function (s) { return name(s.y, s.m, lang); });
    var last = STARTS[STARTS.length - 1];
    var join = lang === 'en' ? ', ' : ' و';
    return names.join(join) + (lang === 'en' ? ' ' + last.y + ' AH' : ' ١٤٤٨ هـ');
  }

  global.RKHijri = {
    DAY: DAY,
    STARTS: STARTS,
    MONTHS: MONTHS,
    fromMs: fromMs,
    monthStart: monthStart,
    monthLength: monthLength,
    name: name,
    next: next,
    prev: prev,
    isRamadan: isRamadan,
    knownLabel: knownLabel,
    firstStart: STARTS[0].ms,
    lastStart: STARTS[STARTS.length - 1].ms
  };
})(window);
