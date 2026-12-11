// One shared source for the Ramadan 1448 target and the "days left" number.
// app.js (main countdown), daily-card.js (daily card) and v10.js (journey bar) all read from here.
(function () {
  var TZ = 'Africa/Cairo';
  // The visitor's place, taken from the device time zone. No GPS prompt, no geolocation API,
  // nothing sent to any server: the browser only reports a time zone name.
  // [Arabic place, English place, Arabic country, English country, latitude, longitude]
  var PLACES = {
    "Africa/Cairo": ["المنصورة، الدقهلية", "Mansoura, Dakahlia", "مصر", "Egypt", 31.0409, 31.3785],
    "Asia/Riyadh": ["الرياض", "Riyadh", "السعودية", "Saudi Arabia", 24.7136, 46.6753],
    "Asia/Dubai": ["دبي", "Dubai", "الإمارات", "the UAE", 25.2048, 55.2708],
    "Asia/Kuwait": ["الكويت", "Kuwait City", "الكويت", "Kuwait", 29.3759, 47.9774],
    "Asia/Qatar": ["الدوحة", "Doha", "قطر", "Qatar", 25.2854, 51.531],
    "Asia/Bahrain": ["المنامة", "Manama", "البحرين", "Bahrain", 26.2285, 50.586],
    "Asia/Muscat": ["مسقط", "Muscat", "عُمان", "Oman", 23.588, 58.3829],
    "Asia/Amman": ["عمّان", "Amman", "الأردن", "Jordan", 31.9454, 35.9284],
    "Asia/Beirut": ["بيروت", "Beirut", "لبنان", "Lebanon", 33.8938, 35.5018],
    "Asia/Damascus": ["دمشق", "Damascus", "سوريا", "Syria", 33.5138, 36.2765],
    "Asia/Baghdad": ["بغداد", "Baghdad", "العراق", "Iraq", 33.3152, 44.3661],
    "Asia/Gaza": ["غزة", "Gaza", "فلسطين", "Palestine", 31.5017, 34.4668],
    "Asia/Hebron": ["الخليل", "Hebron", "فلسطين", "Palestine", 31.5326, 35.0998],
    "Asia/Jerusalem": ["القدس", "Jerusalem", "فلسطين", "Palestine", 31.7683, 35.2137],
    "Africa/Casablanca": ["الدار البيضاء", "Casablanca", "المغرب", "Morocco", 33.5731, -7.5898],
    "Africa/Algiers": ["الجزائر", "Algiers", "الجزائر", "Algeria", 36.7538, 3.0588],
    "Africa/Tunis": ["تونس", "Tunis", "تونس", "Tunisia", 36.8065, 10.1815],
    "Africa/Tripoli": ["طرابلس", "Tripoli", "ليبيا", "Libya", 32.8872, 13.1913],
    "Africa/Khartoum": ["الخرطوم", "Khartoum", "السودان", "Sudan", 15.5007, 32.5599],
    "Asia/Aden": ["صنعاء", "Sanaa", "اليمن", "Yemen", 15.3694, 44.191],
    "Europe/Istanbul": ["إسطنبول", "Istanbul", "تركيا", "Turkey", 41.0082, 28.9784],
    "Europe/London": ["لندن", "London", "بريطانيا", "the UK", 51.5072, -0.1276],
    "Europe/Paris": ["باريس", "Paris", "فرنسا", "France", 48.8566, 2.3522],
    "Europe/Berlin": ["برلين", "Berlin", "ألمانيا", "Germany", 52.52, 13.405],
    "Europe/Amsterdam": ["أمستردام", "Amsterdam", "هولندا", "the Netherlands", 52.3676, 4.9041],
    "Europe/Brussels": ["بروكسل", "Brussels", "بلجيكا", "Belgium", 50.8503, 4.3517],
    "Europe/Stockholm": ["ستوكهولم", "Stockholm", "السويد", "Sweden", 59.3293, 18.0686],
    "Europe/Madrid": ["مدريد", "Madrid", "إسبانيا", "Spain", 40.4168, -3.7038],
    "Europe/Rome": ["روما", "Rome", "إيطاليا", "Italy", 41.9028, 12.4964],
    "Europe/Vienna": ["فيينا", "Vienna", "النمسا", "Austria", 48.2082, 16.3738],
    "Europe/Moscow": ["موسكو", "Moscow", "روسيا", "Russia", 55.7558, 37.6173],
    "America/New_York": ["نيويورك", "New York", "أمريكا", "the US", 40.7128, -74.006],
    "America/Chicago": ["شيكاغو", "Chicago", "أمريكا", "the US", 41.8781, -87.6298],
    "America/Denver": ["دنفر", "Denver", "أمريكا", "the US", 39.7392, -104.9903],
    "America/Los_Angeles": ["لوس أنجلوس", "Los Angeles", "أمريكا", "the US", 34.0522, -118.2437],
    "America/Toronto": ["تورونتو", "Toronto", "كندا", "Canada", 43.6532, -79.3832],
    "America/Vancouver": ["فانكوفر", "Vancouver", "كندا", "Canada", 49.2827, -123.1207],
    "Australia/Sydney": ["سيدني", "Sydney", "أستراليا", "Australia", -33.8688, 151.2093],
    "Asia/Karachi": ["كراتشي", "Karachi", "باكستان", "Pakistan", 24.8607, 67.0011],
    "Asia/Kolkata": ["دلهي", "Delhi", "الهند", "India", 28.6139, 77.209],
    "Asia/Dhaka": ["دكا", "Dhaka", "بنغلاديش", "Bangladesh", 23.8103, 90.4125],
    "Asia/Jakarta": ["جاكرتا", "Jakarta", "إندونيسيا", "Indonesia", -6.2088, 106.8456],
    "Asia/Kuala_Lumpur": ["كوالالمبور", "Kuala Lumpur", "ماليزيا", "Malaysia", 3.139, 101.6869],
    "Asia/Singapore": ["سنغافورة", "Singapore", "سنغافورة", "Singapore", 1.3521, 103.8198]
  };
  var FALLBACK = ['المنصورة، الدقهلية', 'Mansoura, Dakahlia', 'مصر', 'Egypt', 31.0409, 31.3785];

  var deviceTz = '';
  try { deviceTz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (error) { deviceTz = ''; }
  var found = PLACES[deviceTz] || null;
  var place = found
    ? { ar: found[0], en: found[1], countryAr: found[2], countryEn: found[3], lat: found[4], lon: found[5], tz: deviceTz, local: true }
    : { ar: FALLBACK[0], en: FALLBACK[1], countryAr: FALLBACK[2], countryEn: FALLBACK[3], lat: FALLBACK[4], lon: FALLBACK[5], tz: TZ, local: false };

  function rad(d) { return d * Math.PI / 180; }
  function deg(r) { return r * 180 / Math.PI; }
  // Sunset instant (UTC) for one calendar date at a place, NOAA solar-position approximation.
  // Returns null near the poles when the sun does not set that day.
  function sunsetUTC(year, month, day, lat, lon) {
    var N = Math.floor((Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 0)) / 86400000);
    var lngHour = lon / 15;
    var t = N + ((18 - lngHour) / 24);
    var M = (0.9856 * t) - 3.289;
    var L = M + (1.916 * Math.sin(rad(M))) + (0.020 * Math.sin(rad(2 * M))) + 282.634;
    L = ((L % 360) + 360) % 360;
    var RA = deg(Math.atan(0.91764 * Math.tan(rad(L))));
    RA = ((RA % 360) + 360) % 360;
    var Lq = Math.floor(L / 90) * 90, RAq = Math.floor(RA / 90) * 90;
    RA = (RA + (Lq - RAq)) / 15;
    var sinDec = 0.39782 * Math.sin(rad(L));
    var cosDec = Math.cos(Math.asin(sinDec));
    var cosH = (Math.cos(rad(90.833)) - (sinDec * Math.sin(rad(lat)))) / (cosDec * Math.cos(rad(lat)));
    if (cosH > 1 || cosH < -1) return null;
    var H = deg(Math.acos(cosH)) / 15;
    var T = H + RA - (0.06571 * t) - 6.622;
    var UT = ((T - lngHour) % 24 + 24) % 24;
    return new Date(Date.UTC(year, month - 1, day) + UT * 3600000);
  }

  // First Fajr (dawn) instant (UTC) at a place, same approximation, sun 19.5 degrees below the
  // horizon (Egyptian General Authority of Survey method). Null if the sun never gets that low.
  function fajrUTC(year, month, day, lat, lon) {
    var N = Math.floor((Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 0)) / 86400000);
    var lngHour = lon / 15;
    var t = N + ((6 - lngHour) / 24);
    var M = (0.9856 * t) - 3.289;
    var L = M + (1.916 * Math.sin(rad(M))) + (0.020 * Math.sin(rad(2 * M))) + 282.634;
    L = ((L % 360) + 360) % 360;
    var RA = deg(Math.atan(0.91764 * Math.tan(rad(L))));
    RA = ((RA % 360) + 360) % 360;
    var Lq = Math.floor(L / 90) * 90, RAq = Math.floor(RA / 90) * 90;
    RA = (RA + (Lq - RAq)) / 15;
    var sinDec = 0.39782 * Math.sin(rad(L));
    var cosDec = Math.cos(Math.asin(sinDec));
    var cosH = (Math.cos(rad(109.5)) - (sinDec * Math.sin(rad(lat)))) / (cosDec * Math.cos(rad(lat)));
    if (cosH > 1 || cosH < -1) return null;
    var H = (360 - deg(Math.acos(cosH))) / 15;
    var T = H + RA - (0.06571 * t) - 6.622;
    var UT = ((T - lngHour) % 24 + 24) % 24;
    return new Date(Date.UTC(year, month - 1, day) + UT * 3600000);
  }

  // ---- Cairo's maghrib and fajr: the moment the day count drops ---------------------
  // The number of days left drops by one at maghrib in Cairo every day, so the flip follows
  // the sun instead of a fixed clock time (maghrib moves by about an hour across the year).
  // Same formula and minute-rounding as prayer-times.js: PrayTimes, Egyptian General
  // Authority method, Cairo. The visitor's own sunset still drives the target below.
  var CAIRO = { lat: 30.0626, lon: 31.2497 };
  function jdNumber(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  function sunAt(jd) {
    var d = jd - 2451545;
    var g = ((357.529 + 0.98560028 * d) % 360 + 360) % 360;
    var q = ((280.459 + 0.98564736 * d) % 360 + 360) % 360;
    var L = ((q + 1.915 * Math.sin(rad(g)) + 0.020 * Math.sin(rad(2 * g))) % 360 + 360) % 360;
    var e = 23.439 - 0.00000036 * d;
    var ra = deg(Math.atan2(Math.cos(rad(e)) * Math.sin(rad(L)), Math.cos(rad(L)))) / 15;
    return { decl: deg(Math.asin(Math.sin(rad(e)) * Math.sin(rad(L)))), eqt: q / 15 - ((ra % 24) + 24) % 24 };
  }
  // One prayer instant (UTC) for a Cairo civil date: angle 0.833 is maghrib (sunset),
  // 19.5 is fajr. Rounded to the minute, the way the prayer table on the page shows it.
  function cairoPrayerUTC(y, m, d, angle, beforeNoon) {
    var jd = jdNumber(y, m, d), t = beforeNoon ? 5 : 18, h = NaN;
    for (var i = 0; i < 2; i++) {
      var s = sunAt(jd + t / 24);
      var v = (-Math.sin(rad(angle)) - Math.sin(rad(s.decl)) * Math.sin(rad(CAIRO.lat))) /
              (Math.cos(rad(s.decl)) * Math.cos(rad(CAIRO.lat)));
      if (v < -1 || v > 1) return null;
      h = (12 - s.eqt - CAIRO.lon / 15) + (beforeNoon ? -1 : 1) * deg(Math.acos(v)) / 15;
      t = h;
    }
    return new Date(Math.round((Date.UTC(y, m - 1, d) + h * 3600000) / 60000) * 60000);
  }

  // Expected sunset of 7 Feb 2027 (first night of Ramadan 1448) where the visitor is.
  // If the time zone is unknown, or the sun does not set there that day, it falls back to
  // Mansoura, Dakahlia: 5:34 PM Egypt time (+02:00), the value the page has always shown.
  var MANSURA_SUNSET = new Date('2027-02-07T17:34:00+02:00');
  var targets = {
    sunset: sunsetUTC(2027, 2, 7, place.lat, place.lon) || MANSURA_SUNSET,
    fajr: fajrUTC(2027, 2, 8, place.lat, place.lon) || new Date('2027-02-08T05:12:00+02:00')
  };
  var which = 'sunset';
  var RK = {
    tz: TZ,
    targets: targets,
    place: place,
    get which() { return which; },
    get target() { return targets[which]; },
    select: function (w) { if (targets[w]) which = w; },
    // Whole days left. The number drops by one at maghrib in Cairo every day (Cairo fajr in
    // fajr mode), so it follows the prayer time instead of a fixed clock time. The last day
    // is 7 Feb 2027, when it reaches zero at Cairo maghrib.
    daysLeft: function (now) {
      var ms = (now === undefined ? Date.now() : now);
      var today = RK.cairoToday(ms);
      var fajr = which === 'fajr';
      var flip = cairoPrayerUTC(today.year, today.month + 1, today.day, fajr ? 19.5 : 0.833, fajr);
      if (!flip) {
        var remaining = Math.max(0, targets[which].getTime() - ms);
        return Math.floor(Math.floor(remaining / 1000) / 86400);
      }
      var day = Math.round(Date.UTC(today.year, today.month, today.day) / 86400000);
      if (ms >= flip.getTime()) day += 1;
      var targetDay = Math.round(Date.UTC(2027, 1, fajr ? 8 : 7) / 86400000);
      return Math.max(0, targetDay - day);
    },
    // Today's calendar date in Cairo, so every visitor sees the same day no matter where their device is.
    cairoToday: function (now) {
      var parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short' })
        .formatToParts(now ? new Date(now) : new Date());
      var o = {}; parts.forEach(function (p) { o[p.type] = p.value; });
      var dow = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[o.weekday];
      return { year: +o.year, month: +o.month - 1, day: +o.day, dow: dow };
    }
  };
  window.RK = RK;
})();
