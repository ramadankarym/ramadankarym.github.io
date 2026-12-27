/* wird-core.js — حساب الورد والختمة. كله في متصفح الزائر: مفيش إرسال بيانات ولا تتبع.
   نافذة الختمة من hijri.js (بدايات الشهور اللي الموقع نفسه بينشرها). لو التاريخ الهجري
   مش محمّل، الختمة بتتحسب على ٣٠ يوم من النهارده بدل ما تخترع تاريخ. */
(function (global) {
  'use strict';

  var DAY = 86400000;
  var PAGES = 604;        // مصحف المدينة: ٦٠٤ صفحة
  var JUZ_PAGES = 20;     // الجزء ٢٠ صفحة
  var RUB_PAGES = 5;      // ربع الجزء = الورد

  var H = (typeof global !== 'undefined' && global.RKHijri) || null;

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function startOfDay(ms) {
    var d = new Date(ms);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  function dayKey(ms) {
    var d = new Date(ms);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  /* فرق أيام تقويمية بين تاريخين (بالليلي المحلي، مش فرق مللي ثانية) */
  function dayDiff(fromMs, toMs) {
    var a = new Date(startOfDay(fromMs));
    var b = new Date(startOfDay(toMs));
    return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
                       Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAY);
  }

  /* نافذة الختمة: رمضان ١٤٤٨ (من hijri.js). بعد رمضان، أو لو التقويم مش محمّل:
     ٣٠ يوم من النهارده. */
  function khatmaWindow(nowMs) {
    var now = startOfDay(nowMs);
    var rs = null, ss = null;
    try {
      if (H && H.monthStart) {
        rs = startOfDay(H.monthStart(1448, 9));
        ss = startOfDay(H.monthStart(1448, 10));
      }
    } catch (e) { rs = ss = null; }
    if (rs && ss && now < ss) {
      var last = ss - DAY;                       // آخر يوم في رمضان
      var days = dayDiff(rs, last) + 1;          // عدد أيام الشهر
      var inside = now >= rs;
      return {
        kind: inside ? 'inside' : 'before',
        start: rs,
        end: last,
        days: days,
        daysLeft: inside ? dayDiff(now, last) + 1 : days,
        daysUntilStart: inside ? 0 : dayDiff(now, rs)
      };
    }
    return {kind: 'rolling', start: now, end: now + 29 * DAY, days: 30, daysLeft: 30, daysUntilStart: 0};
  }

  function pagesPerDay(mode, perDay) {
    var n = Math.max(1, Math.min(604, Math.floor(perDay || 1)));
    if (mode === 'juz') return n * JUZ_PAGES;
    if (mode === 'rub') return n * RUB_PAGES;
    return n;
  }

  /* o = { now, mode, perDay, log } — log = { 'YYYY-MM-DD': pages } */
  function plan(o) {
    var now = startOfDay(o.now || Date.now());
    var win = khatmaWindow(now);
    var log = o.log || {};
    var done = 0;
    for (var k in log) {
      if (Object.prototype.hasOwnProperty.call(log, k)) {
        var v = parseInt(log[k], 10);
        if (isFinite(v) && v > 0) done += v;
      }
    }
    done = Math.min(done, PAGES);
    var remaining = PAGES - done;
    var perDay = pagesPerDay(o.mode, o.perDay);
    var daysLeft = Math.max(1, win.daysLeft);
    var needed = Math.ceil(remaining / daysLeft);
    var finishIn = remaining <= 0 ? 0 : Math.ceil(remaining / perDay);
    var todayKey = dayKey(now);
    var todayPages = parseInt(log[todayKey], 10) || 0;
    return {
      window: win,
      perDay: perDay,
      done: done,
      remaining: remaining,
      neededPerDay: needed,
      finishIn: finishIn,
      finishMs: finishIn > 0 ? now + (finishIn - 1) * DAY : now,
      todayKey: todayKey,
      todayPages: todayPages,
      todayDone: todayPages > 0,
      onPace: remaining <= 0 || perDay >= needed,
      deficit: Math.max(0, needed - perDay),
      percent: Math.round((done / PAGES) * 1000) / 10
    };
  }

  global.RKWird = {
    DAY: DAY,
    PAGES: PAGES,
    JUZ_PAGES: JUZ_PAGES,
    RUB_PAGES: RUB_PAGES,
    dayKey: dayKey,
    startOfDay: startOfDay,
    dayDiff: dayDiff,
    khatmaWindow: khatmaWindow,
    pagesPerDay: pagesPerDay,
    plan: plan,
    hijriReady: !!H
  };
})(typeof window !== 'undefined' ? window : this);
