/* تذكير الإمساك والإفطار — على جهاز الزائر، من غير حساب ولا سيرفر.
   بيقرأ نفس مواقيت الصفحة (PrayerTimes) ونفس المدينة المختارة،
   وبيستخدم service worker الموقع لعرض التنبيه.
   الحدود الحقيقية للمتصفحات مكتوبة في الواجهة نفسها، مش مخفية. */
(function () {
  'use strict';
  var root = document.getElementById('rk-notify');
  if (!root) return;

  var supported = ('Notification' in window) && ('serviceWorker' in navigator);
  if (!supported) return;                       // ما نعرضش حاجة الجهاز مش بيدعمها
  root.hidden = false;

  var LANG = (document.documentElement.getAttribute('lang') || 'ar').toLowerCase().indexOf('en') === 0 ? 'en' : 'ar';
  var T = LANG === 'en' ? {
    on: 'Turn on reminders', off: 'Turn off reminders', onState: 'Reminders are on.',
    denied: 'The browser blocked notifications. You can turn them back on from the site settings.',
    next: 'Next reminder: {what} at {time}.', imsak: 'imsak', iftar: 'iftar',
    bodyImsak: 'Imsak in 15 minutes — Ramadan Kareem', bodyIftar: 'Iftar time — Ramadan Kareem'
  } : {
    on: 'شغّل التنبيهات', off: 'وقّف التنبيهات', onState: 'التنبيهات شغالة.',
    denied: 'المتصفح رافض التنبيهات. تقدر ترجّعها من إعدادات الموقع.',
    next: 'التنبيه الجاي: {what} الساعة {time}.', imsak: 'الإمساك', iftar: 'الإفطار',
    bodyImsak: 'الإمساك بعد ربع ساعة — رمضان كريم', bodyIftar: 'وقت الإفطار — رمضان كريم'
  };

  var btn = document.getElementById('rk-notify-btn');
  var state = document.getElementById('rk-notify-state');
  var placeEl = document.getElementById('rk-notify-place');
  var KEY = 'rk-notify-on';
  var timers = [];

  function saved() {
    try { return JSON.parse(localStorage.getItem('rk-prayer-v2')); } catch (e) { return null; }
  }
  // المدينة: اللي اختارها في جدول الصلاة، وإلا تقدير من منطقة الجهاز الزمنية
  function city() {
    var P = window.PrayerTimes;
    if (!P) return null;
    var s = saved();
    if (s && s.cc) {
      for (var i = 0; i < P.COUNTRIES.length; i++) {
        if (P.COUNTRIES[i].c === s.cc && P.COUNTRIES[i].cities[s.ci]) {
          var c = P.COUNTRIES[i].cities[s.ci];
          return { lat: c[1], lng: c[2], tz: c[3], method: s.method || P.COUNTRIES[i].m, name: c[0] };
        }
      }
    }
    var g = P.guess ? P.guess() : null;
    if (g) {
      for (var k = 0; k < P.COUNTRIES.length; k++) {
        if (P.COUNTRIES[k].c === g.cc && P.COUNTRIES[k].cities[g.ci]) {
          var cc = P.COUNTRIES[k].cities[g.ci];
          return { lat: cc[1], lng: cc[2], tz: cc[3], method: P.COUNTRIES[k].m, name: cc[0] };
        }
      }
    }
    return null;
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(d, tz, lang) {
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ar-EG', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: true }).format(d);
  }

  // الأحداث الجاية (إمساك/إفطار) لليوم وبكرة، من نفس دالة الصفحة
  function upcoming(place) {
    var P = window.PrayerTimes;
    if (!P || !place) return [];
    var out = [], now = Date.now();
    for (var day = 0; day < 2; day++) {
      var probe = new Date(now + day * 864e5);
      var t = P.times(probe, place.tz, place.lat, place.lng, place.method, false);
      if (!t || !t.fajr || !t.maghrib) continue;
      out.push({ what: 'imsak', at: new Date(t.fajr.getTime() - 20 * 60000) });
      out.push({ what: 'iftar', at: new Date(t.maghrib.getTime()) });
    }
    return out.filter(function (e) { return e.at.getTime() > now + 60000; })
              .sort(function (a, b) { return a.at - b.at; });
  }

  function show(e, place) {
    if (Notification.permission !== 'granted') return;
    navigator.serviceWorker.ready.then(function (reg) {
      reg.showNotification(LANG === 'en' ? 'Ramadan Kareem' : 'رمضان كريم', {
        body: e.what === 'imsak' ? T.bodyImsak : T.bodyIftar,
        tag: 'rk-' + e.what,
        icon: './icon-logo-192.png',
        badge: './icon-logo-32.png',
        dir: LANG === 'en' ? 'ltr' : 'rtl',
        lang: LANG,
        data: { url: './' }
      });
    }).catch(function () {});
  }

  function schedule() {
    timers.forEach(clearTimeout); timers = [];
    if (localStorage.getItem(KEY) !== '1' || Notification.permission !== 'granted') return;
    var place = city();
    if (!place) return;
    var next = upcoming(place).slice(0, 2);
    next.forEach(function (e) {
      var delay = e.at.getTime() - Date.now();
      if (delay > 0 && delay < 26 * 3600 * 1000) {
        timers.push(setTimeout(function () { show(e, place); schedule(); }, delay));
      }
    });
    if (next.length && state) {
      state.hidden = false;
      state.textContent = T.onState + ' ' + T.next.replace('{what}', T[next[0].what]).replace('{time}', fmt(next[0].at, place.tz, LANG));
    }
  }

  function paint() {
    var on = localStorage.getItem(KEY) === '1' && Notification.permission === 'granted';
    btn.textContent = on ? T.off : T.on;
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (!on) { state.hidden = true; state.textContent = ''; }
  }

  var place = city();
  if (place && placeEl) placeEl.textContent = place.name;
  paint();

  btn.addEventListener('click', function () {
    var on = localStorage.getItem(KEY) === '1' && Notification.permission === 'granted';
    if (on) {
      localStorage.setItem(KEY, '0'); paint(); timers.forEach(clearTimeout); timers = [];
      return;
    }
    var done = function (perm) {
      if (perm === 'granted') { localStorage.setItem(KEY, '1'); paint(); schedule(); }
      else if (state) { state.hidden = false; state.textContent = T.denied; }
    };
    if (Notification.permission === 'granted') done('granted');
    else Notification.requestPermission().then(done, function () {});
  });

  document.addEventListener('visibilitychange', function () { if (!document.hidden) { paint(); schedule(); } });
  schedule();
})();
