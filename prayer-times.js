/* Prayer times, computed on the device. No network request, no location sent anywhere.
   Standard solar-position method (same formulas as the open PrayTimes algorithm). */
(function () {
  'use strict';
  var D2R = Math.PI / 180, R2D = 180 / Math.PI;
  var sin = function (d) { return Math.sin(d * D2R); }, cos = function (d) { return Math.cos(d * D2R); };
  var fix = function (a, b) { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; };

  var METHODS = {
    egypt:  { name: 'الهيئة المصرية العامة للمساحة', fajr: 19.5, isha: 17.5 },
    mwl:    { name: 'رابطة العالم الإسلامي', fajr: 18, isha: 17 },
    umm:    { name: 'أم القرى (مكة المكرمة)', fajr: 18.5, ishaMin: 90 },
    karachi:{ name: 'جامعة العلوم الإسلامية بكراتشي', fajr: 18, isha: 18 },
    isna:   { name: 'أمريكا الشمالية (ISNA)', fajr: 15, isha: 15 }
  };

  var CITIES = [
    ['القاهرة', 30.0444, 31.2357, 'Africa/Cairo', 'egypt'],
    ['الإسكندرية', 31.2001, 29.9187, 'Africa/Cairo', 'egypt'],
    ['الجيزة', 30.0131, 31.2089, 'Africa/Cairo', 'egypt'],
    ['المنصورة', 31.0409, 31.3785, 'Africa/Cairo', 'egypt'],
    ['ميت غمر', 30.7167, 31.2564, 'Africa/Cairo', 'egypt'],
    ['أسوان', 24.0889, 32.8998, 'Africa/Cairo', 'egypt'],
    ['مكة المكرمة', 21.3891, 39.8579, 'Asia/Riyadh', 'umm'],
    ['المدينة المنورة', 24.4672, 39.6111, 'Asia/Riyadh', 'umm'],
    ['الرياض', 24.7136, 46.6753, 'Asia/Riyadh', 'umm'],
    ['دبي', 25.2048, 55.2708, 'Asia/Dubai', 'mwl'],
    ['الدوحة', 25.2854, 51.531, 'Asia/Qatar', 'umm'],
    ['الكويت', 29.3759, 47.9774, 'Asia/Kuwait', 'mwl'],
    ['عمّان', 31.9454, 35.9284, 'Asia/Amman', 'mwl'],
    ['بغداد', 33.3152, 44.3661, 'Asia/Baghdad', 'mwl'],
    ['إسطنبول', 41.0082, 28.9784, 'Europe/Istanbul', 'mwl'],
    ['الدار البيضاء', 33.5731, -7.5898, 'Africa/Casablanca', 'mwl'],
    ['الجزائر', 36.7538, 3.0588, 'Africa/Algiers', 'mwl'],
    ['تونس', 36.8065, 10.1815, 'Africa/Tunis', 'mwl'],
    ['الخرطوم', 15.5007, 32.5599, 'Africa/Khartoum', 'egypt'],
    ['كراتشي', 24.8607, 67.0011, 'Asia/Karachi', 'karachi'],
    ['جاكرتا', -6.2088, 106.8456, 'Asia/Jakarta', 'mwl'],
    ['كوالالمبور', 3.139, 101.6869, 'Asia/Kuala_Lumpur', 'mwl'],
    ['لندن', 51.5072, -0.1276, 'Europe/London', 'mwl'],
    ['باريس', 48.8566, 2.3522, 'Europe/Paris', 'mwl'],
    ['نيويورك', 40.7128, -74.006, 'America/New_York', 'isna'],
    ['تورنتو', 43.6532, -79.3832, 'America/Toronto', 'isna'],
    ['لوس أنجلوس', 34.0522, -118.2437, 'America/Los_Angeles', 'isna'],
    ['شيكاغو', 41.8781, -87.6298, 'America/Chicago', 'isna'],
    ['برلين', 52.52, 13.405, 'Europe/Berlin', 'mwl'],
    ['مدريد', 40.4168, -3.7038, 'Europe/Madrid', 'mwl'],
    ['موسكو', 55.7558, 37.6173, 'Europe/Moscow', 'mwl'],
    ['سيدني', -33.8688, 151.2093, 'Australia/Sydney', 'mwl'],
    ['دكا', 23.8103, 90.4125, 'Asia/Dhaka', 'karachi'],
    ['دلهي', 28.6139, 77.209, 'Asia/Kolkata', 'karachi'],
    ['طرابلس', 32.8872, 13.1913, 'Africa/Tripoli', 'egypt'],
    ['بيروت', 33.8938, 35.5018, 'Asia/Beirut', 'mwl'],
    ['القدس', 31.7683, 35.2137, 'Asia/Jerusalem', 'mwl'],
    ['دمشق', 33.5138, 36.2765, 'Asia/Damascus', 'mwl'],
    ['مسقط', 23.5880, 58.3829, 'Asia/Muscat', 'mwl'],
    ['صنعاء', 15.3694, 44.191, 'Asia/Aden', 'umm'],
    ['لاغوس', 6.5244, 3.3792, 'Africa/Lagos', 'mwl'],
    ['نواكشوط', 18.0735, -15.9582, 'Africa/Nouakchott', 'mwl']
  ];

  function jdate(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  function sun(jd) {
    var d = jd - 2451545, g = fix(357.529 + 0.98560028 * d, 360), q = fix(280.459 + 0.98564736 * d, 360);
    var L = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360);
    var e = 23.439 - 0.00000036 * d;
    var ra = Math.atan2(cos(e) * sin(L), cos(L)) * R2D / 15;
    return { decl: Math.asin(sin(e) * sin(L)) * R2D, eqt: q / 15 - fix(ra, 24) };
  }
  // hours (UTC, may be <0 or >24) for each prayer on civil date y-m-d at lat/lng
  function compute(y, m, d, lat, lng, methodKey, hanafi, ramadan) {
    var M = METHODS[methodKey] || METHODS.mwl, jd0 = jdate(y, m, d);
    function noon(t) { return 12 - sun(jd0 + t / 24).eqt - lng / 15; }
    function ang(a, t, ccw) {
      var dc = sun(jd0 + t / 24).decl;
      var v = (-sin(a) - sin(dc) * sin(lat)) / (cos(dc) * cos(lat));
      if (v < -1 || v > 1) return NaN;
      return noon(t) + (ccw ? -1 : 1) * Math.acos(v) * R2D / 15;
    }
    function asr(t) {
      var dc = sun(jd0 + t / 24).decl, f = hanafi ? 2 : 1;
      var a = -Math.atan(1 / (f + Math.tan(Math.abs(lat - dc) * D2R))) * R2D;
      return ang(a, t, false);
    }
    var t = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, sunset: 18, maghrib: 18, isha: 18 };
    for (var i = 0; i < 2; i++) {
      t.fajr = ang(M.fajr, t.fajr, true);
      t.sunrise = ang(0.833, t.sunrise, true);
      t.dhuhr = noon(t.dhuhr);
      t.asr = asr(t.asr);
      t.sunset = ang(0.833, t.sunset, false);
      t.maghrib = t.sunset;
      t.isha = M.ishaMin ? NaN : ang(M.isha, t.isha, false);
    }
    // high latitudes: angle-based night portion when the sun never reaches the angle
    var night = fix(t.sunrise - t.sunset, 24);
    if (isNaN(night) || !isFinite(night)) night = NaN;
    if (isNaN(t.fajr) && !isNaN(night)) t.fajr = t.sunrise - night * (M.fajr / 60);
    if (!M.ishaMin && isNaN(t.isha) && !isNaN(night)) t.isha = t.sunset + night * (M.isha / 60);
    if (M.ishaMin) t.isha = t.maghrib + (ramadan ? 120 : M.ishaMin) / 60;
    return t;
  }

  function parts(date, tz) {
    var p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' })
      .formatToParts(date).forEach(function (x) { p[x.type] = +x.value; });
    return p;
  }
  // returns {key: Date}, rounded to the nearest minute
  function times(date, tz, lat, lng, methodKey, hanafi) {
    var p = parts(date, tz), hm = 0;
    try { hm = +new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { timeZone: tz, month: 'numeric' }).format(date); } catch (e) {}
    var t = compute(p.year, p.month, p.day, lat, lng, methodKey, hanafi, hm === 9);
    var base = Date.UTC(p.year, p.month - 1, p.day), out = {};
    Object.keys(t).forEach(function (k) {
      if (isNaN(t[k])) { out[k] = null; return; }
      out[k] = new Date(Math.round((base + t[k] * 3600000) / 60000) * 60000);
    });
    return out;
  }
  window.PrayerTimes = { METHODS: METHODS, CITIES: CITIES, compute: compute, times: times, parts: parts };

  /* ---------- UI (only runs on the home page section) ---------- */
  var root = typeof document !== 'undefined' && document.getElementById('prayer-times');
  if (!root) return;
  var $ = function (id) { return document.getElementById(id); };
  var NAMES = [['fajr', 'الفجر'], ['sunrise', 'الشروق'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
  var KEY = 'rk-prayer-v1';
  var deviceTz = (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return ''; } })();
  var state = null, timer = null;

  function distKm(a, b, c, d) {
    var x = (c - a) * D2R, y = (d - b) * D2R * Math.cos((a + c) / 2 * D2R);
    return Math.sqrt(x * x + y * y) * 6371;
  }
  function nearest(lat, lng) {
    var best = 0, bd = 1e9;
    CITIES.forEach(function (c, i) { var k = distKm(lat, lng, c[1], c[2]); if (k < bd) { bd = k; best = i; } });
    return { i: best, km: bd };
  }
  function guessFromTimezone() {
    // 1) a listed city that uses this exact timezone (first match = main city of that zone)
    for (var i = 0; i < CITIES.length; i++) if (CITIES[i][3] === deviceTz) return { city: i, how: 'tz' };
    // 2) same UTC offset right now, closest by language region when possible
    var off = -new Date().getTimezoneOffset();
    var cand = [];
    CITIES.forEach(function (c, i) {
      try {
        var p = new Intl.DateTimeFormat('en-US', { timeZone: c[3], timeZoneName: 'shortOffset' }).formatToParts(new Date()).filter(function (x) { return x.type === 'timeZoneName'; })[0].value;
        var m = /GMT([+-]\d+)?(?::(\d+))?/.exec(p), h = m && m[1] ? +m[1] : 0, mm = m && m[2] ? +m[2] : 0;
        if (h * 60 + (h < 0 ? -mm : mm) === off) cand.push(i);
      } catch (e) {}
    });
    if (cand.length) return { city: cand[0], how: 'offset' };
    return { city: 6, how: 'default' }; // Makkah
  }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ mode: state.mode, city: state.city, lat: state.lat, lng: state.lng, method: state.method, hanafi: state.hanafi })); } catch (e) {} }

  function fmt(d, tz) {
    return d ? new Intl.DateTimeFormat('ar-EG', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(d) : '—';
  }
  function render() {
    var c = CITIES[state.city], tz = state.mode === 'gps' ? deviceTz : c[3];
    var lat = state.mode === 'gps' ? state.lat : c[1], lng = state.mode === 'gps' ? state.lng : c[2];
    var now = new Date(), t = times(now, tz, lat, lng, state.method, state.hanafi);
    var next = null;
    NAMES.forEach(function (n) { if (!next && n[0] !== 'sunrise' && t[n[0]] && t[n[0]] > now) next = n[0]; });
    var tomorrow = null;
    if (!next) { tomorrow = times(new Date(now.getTime() + 864e5), tz, lat, lng, state.method, state.hanafi); next = 'fajr'; }
    var rows = NAMES.map(function (n) {
      var tt = (n[0] === next && tomorrow) ? tomorrow[n[0]] : t[n[0]];
      return '<li' + (n[0] === next ? ' class="next"' : '') + '><span>' + n[1] + '</span><b>' + fmt(tt, tz) + '</b></li>';
    }).join('');
    $('pt-list').innerHTML = rows;
    var nt = (tomorrow ? tomorrow : t)[next], diff = nt ? Math.max(0, Math.round((nt - now) / 60000)) : 0;
    var h = Math.floor(diff / 60), m = diff % 60, nf = new Intl.NumberFormat('ar-EG');
    var nm = NAMES.filter(function (n) { return n[0] === next; })[0][1];
    $('pt-next').textContent = 'الصلاة القادمة: ' + nm + ' بعد ' + (h ? nf.format(h) + ' ساعة و' : '') + nf.format(m) + ' دقيقة';
    var place = state.mode === 'gps' ? 'موقع جهازك (الأقرب: ' + CITIES[nearest(lat, lng).i][0] + ')' : c[0];
    var how = state.mode === 'gps' ? 'حسب موقع جهازك' : state.how === 'tz' || state.how === 'offset' ? 'تقدير من منطقتك الزمنية، غيّرها لو مختلفة' : state.how === 'default' ? 'مدينة افتراضية، اختر مدينتك' : 'اختيارك';
    $('pt-where').textContent = place + ' · ' + how;
    $('pt-date').textContent = new Intl.DateTimeFormat('ar-EG', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now) + ' · ' + new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { timeZone: tz, day: 'numeric', month: 'long', year: 'numeric' }).format(now);
    $('pt-note').textContent = 'مواقيت تقريبية · طريقة الحساب: ' + METHODS[state.method].name + (METHODS[state.method].ishaMin ? ' (العشاء بعد المغرب بـ ٩٠ دقيقة و١٢٠ في رمضان)' : '') + '. الحساب يتم على جهازك ولا يُرسل موقعك لأي جهة.';
    $('pt-city').value = state.city; $('pt-method').value = state.method;
  }
  function init() {
    var sel = $('pt-city'), msel = $('pt-method');
    sel.innerHTML = CITIES.map(function (c, i) { return '<option value="' + i + '">' + c[0] + '</option>'; }).join('');
    msel.innerHTML = Object.keys(METHODS).map(function (k) { return '<option value="' + k + '">' + METHODS[k].name + '</option>'; }).join('');
    var sv = load();
    if (sv && sv.method && METHODS[sv.method]) { state = { mode: sv.mode || 'city', city: sv.city || 0, lat: sv.lat, lng: sv.lng, method: sv.method, hanafi: false, how: 'saved' }; }
    else { var g = guessFromTimezone(); state = { mode: 'city', city: g.city, method: CITIES[g.city][4], hanafi: false, how: g.how }; }
    sel.addEventListener('change', function () { state.mode = 'city'; state.city = +sel.value; state.method = CITIES[state.city][4]; state.how = 'chosen'; save(); render(); });
    msel.addEventListener('change', function () { state.method = msel.value; save(); render(); });
    $('pt-gps').addEventListener('click', function () {
      var b = $('pt-gps');
      if (!navigator.geolocation) { b.textContent = 'المتصفح لا يدعم تحديد الموقع'; return; }
      b.disabled = true; b.textContent = 'جاري التحديد...';
      navigator.geolocation.getCurrentPosition(function (p) {
        var n = nearest(p.coords.latitude, p.coords.longitude);
        state.mode = 'gps'; state.lat = p.coords.latitude; state.lng = p.coords.longitude; state.city = n.i;
        state.method = n.km < 1500 ? CITIES[n.i][4] : 'mwl'; state.how = 'gps';
        b.disabled = false; b.textContent = 'حدّد موقعي'; save(); render();
      }, function () { b.disabled = false; b.textContent = 'تعذّر تحديد الموقع، اختر مدينتك'; }, { maximumAge: 3600000, timeout: 10000 });
    });
    render();
    timer = setInterval(render, 30000);
  }
  init();
})();
