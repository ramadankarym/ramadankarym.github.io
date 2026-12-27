/* الإذاعة بتفتح لوحدها في وقت الصلاة — من غير أي ملف صوت في الموقع.
   قواعد صارمة:
   - مفيش أي تحميل أو تشغيل قبل ما الزائر يدوس «الإذاعة في وقت الصلاة».
   - لو الإذاعة شغالة أصلاً في وقت الصلاة، منعملش حاجة.
   - مفيش وعد بتشغيل في الخلفية: لو التاب مقفول أو التليفون نايم مفيش صوت.
   - الصوت بيبدأ واطي (٠٫٣٥) ويرتفع بالتدريج في ٢٫٥ ثانية. */
(function () {
  'use strict';
  var KEY = 'rk-prayer-radio';
  var PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var NAME = { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
  var LATE = 6e5;   /* ١٠ دقايق: لو الصلاة عدّت والتاب كان نايم، نفتح متأخر بدل ما نتخطاها */
  var LOW = 0.3;    /* الصوت اللي بنبدأ بيه */
  var CAP = 0.42;   /* سقف الصوت — واطي وثابت، مش بيرتفع لـ١ */
  var RAMP = 2000;  /* مدة ارتفاع الصوت من LOW لـCAP */
  var STOP_AFTER = 8 * 6e4; /* الإذاعة بتقف لوحدها بعد ٨ دقايق */
  var btn = document.getElementById('adhan-btn');
  if (!btn) return;
  var label = document.getElementById('adhan-label');
  var when = document.getElementById('adhan-when');
  var timer = null, enabled = false;
  var target = null;   /* { name, at } — الصلاة اللي مستنيينها */
  var firedFor = 0, stopTimer = null;
  var NUM = null;
  try { NUM = new Intl.NumberFormat('ar-EG'); } catch (e) {}

  function ar(n) { try { return NUM ? NUM.format(n) : String(n); } catch (e) { return String(n); } }
  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  function savedLoc() {
    try { return JSON.parse(localStorage.getItem('rk-prayer-v2') || 'null'); } catch (e) { return null; }
  }

  function resolve() {
    var st = savedLoc(), PT = window.PrayerTimes;
    if (!PT || !PT.COUNTRIES) return null;
    if (!st || !st.cc) return null;
    var country = null, i;
    for (i = 0; i < PT.COUNTRIES.length; i++) if (PT.COUNTRIES[i].c === st.cc) { country = PT.COUNTRIES[i]; break; }
    if (!country) return null;
    var city = country.cities[st.ci] || country.cities[0];
    var gps = st.mode === 'gps' && typeof st.lat === 'number';
    var tz = city[3];
    if (gps) { try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch (e) {} }
    return { lat: gps ? st.lat : city[1], lng: gps ? st.lng : city[2], tz: tz, method: st.method || country.m };
  }

  function nextPrayer() {
    var r = resolve();
    if (!r || !window.PrayerTimes || !window.PrayerTimes.times) return null;
    var now = new Date(), t = null;
    try { t = window.PrayerTimes.times(now, r.tz, r.lat, r.lng, r.method, false); } catch (e) { return null; }
    if (!t) return null;
    var k, whenAt = null, name = null;
    for (k = 0; k < PRAYERS.length; k++) {
      var v = t[PRAYERS[k]];
      if (v && v > now) { whenAt = v; name = PRAYERS[k]; break; }
    }
    if (!whenAt) {
      try { t = window.PrayerTimes.times(new Date(now.getTime() + 864e5), r.tz, r.lat, r.lng, r.method, false); } catch (e) { return null; }
      whenAt = t && t.fajr; name = 'fajr';
    }
    if (!whenAt) return null;
    return { name: name, at: whenAt.getTime() };
  }

  function setWhen(txt) {
    if (!when) return;
    if (!txt) { when.hidden = true; when.textContent = ''; return; }
    when.hidden = false; when.textContent = txt;
  }

  function paintWhen() {
    if (!enabled) { setWhen(''); return; }
    if (!target) { setWhen('اختار مدينتك في مواقيت الصلاة الأول عشان الإذاعة تفتح في ميعادها.'); return; }
    var mins = Math.round((target.at - Date.now()) / 6e4);
    if (mins < 1) mins = 1;
    setWhen('الإذاعة الجاية مع ' + NAME[target.name] + ' بعد ' +
      (mins >= 60 ? ar(Math.floor(mins / 60)) + ' ساعة و' + ar(mins % 60) + ' دقيقة' : ar(mins) + ' دقيقة') + '.');
  }

  function schedule(ms) {
    if (timer) { clearTimeout(timer); timer = null; }
    timer = setTimeout(fire, Math.max(0, Math.min(ms + 500, 2147483000)));
  }

  /* نفس الصلاة تفضل هي الهدف — لو التاب اتقفل والوقت عدّى بنفتح متأخر بدل ما نتخطى.
     إعادة الحساب بتحصل بس لما الصلاة تخلص أو يفوت وقتها بكتير. */
  function arm() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (!enabled) return;
    if (!window.PrayerTimes || !window.PrayerTimes.times) {
      /* لسه محمّلش — نستنى ثانية ونحاول تاني بدل ما نقول للزائر إنه مش مختار مدينة */
      setWhen('ثانية واحدة…');
      timer = setTimeout(arm, 1500);
      return;
    }
    var now = Date.now();
    if (target && target.at > now) { schedule(target.at - now); paintWhen(); return; }
    if (target && now - target.at <= LATE && firedFor !== target.at) { fire(); return; }
    target = nextPrayer();
    if (!target) {
      var st = savedLoc();
      setWhen(st && st.cc ? 'مش عارفين نحسب ميعاد الصلاة دلوقتي — جرّب تحديث الصفحة.' : 'اختار مدينتك في مواقيت الصلاة الأول عشان الإذاعة تفتح في ميعادها.');
      return;
    }
    schedule(target.at - now);
    paintWhen();
  }

  function qr() { return window.__qr || null; }
  function radioOn() {
    var q = qr();
    if (!q) return false;
    var s = q.state();
    return s === 'playing' || s === 'loading';
  }

  function rampUp(a) {
    try { a.volume = LOW; } catch (e) {}
    var t0 = Date.now();
    var id = setInterval(function () {
      var k = (Date.now() - t0) / RAMP;
      if (k > 1) k = 1;
      try { a.volume = LOW + (CAP - LOW) * k; } catch (e) {}
      if (k >= 1) { try { a.volume = CAP; } catch (e) {} clearInterval(id); }
    }, 120);
  }

  function openRadio() {
    var q = qr();
    if (!q) return;
    if (radioOn()) return;                 /* شغالة أصلاً — منعملش حاجة */
    var a = q.audio;
    try { a.volume = LOW; } catch (e) {}
    q.start();
    var waited = 0;
    var iv = setInterval(function () {
      waited += 400;
      var s = q.state();
      if (s === 'playing') {
        clearInterval(iv); rampUp(a);
        if (stopTimer) clearTimeout(stopTimer);
        stopTimer = setTimeout(function () {
          stopTimer = null;
          if (q.state() === 'playing') { try { q.stop(); } catch (e) {} }
        }, STOP_AFTER);
      }
      else if (s === 'idle' || waited > 15000) {
        clearInterval(iv);
        try { a.volume = CAP; } catch (e) {}
        setWhen('الإذاعة مقدرتش تفتح لوحدها — دوس زرار «إذاعة القرآن الكريم» عشان تسمعها.');
      }
    }, 400);
  }

  function fire() {
    if (!enabled) return;
    if (target) firedFor = target.at;
    target = null;
    openRadio();
    arm();
  }

  function paint() {
    btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    btn.classList.toggle('is-on', enabled);
    if (label) label.textContent = enabled ? 'مفعّلة في وقت الصلاة' : 'الإذاعة في وقت الصلاة';
  }

  btn.addEventListener('click', function () {
    enabled = !enabled;
    save(enabled ? '1' : '0');
    target = null;
    if (!enabled && timer) { clearTimeout(timer); timer = null; }
    paint();
    if (enabled) arm(); else setWhen('');
  });

  document.addEventListener('visibilitychange', function () { if (enabled && !document.hidden) arm(); });
  setInterval(function () { if (enabled) arm(); }, 6e4);

  if (read() === '1') { enabled = true; paint(); arm(); } else { paint(); }

  /* للتشخيص والاختبار بس */
  window.RK_PRAYER_RADIO = { next: function () { return target; }, armed: function () { return enabled; } };
})();
