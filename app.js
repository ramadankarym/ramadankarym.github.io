(() => {
  // غروب الشمس المتوقع في المنصورة، الدقهلية، يوم ٧ فبراير ٢٠٢٧: ٥:٣٤ م بتوقيت مصر (UTC+02).
  // target dates live in countdown-core.js (shared with the daily card)
  let countdownTarget = window.RK.target;
  const TARGETS = window.RK.targets;
  // اليوم المدني الأول من رمضان المتوقع هو الاثنين ٨ فبراير ٢٠٢٧.
  const ramadanDay = new Date('2027-02-08T12:00:00+02:00');
  const byId = (id) => document.getElementById(id);
  const nodes = {
    days: byId('days'),
    hours: byId('hours'),
    minutes: byId('minutes'),
    seconds: byId('seconds'),
    status: byId('timer-status'),
    nights: byId('nights-line'),
    hijri: byId('ramadan-date'),
    gregorian: byId('gregorian-date'),
    today: byId('today-hijri-value'),
    sunset: byId('sunset-date'),
    share: byId('share-button'),
    shareLabel: byId('share-label'),
    audio: byId('ramadan-music'),
    musicToggle: byId('music-toggle'),
    musicLabel: byId('music-label'),
    ambienceStatus: byId('ambience-status'),
    motionToggle: byId('motion-toggle'),
    motionLabel: byId('motion-label'),
  };

  const LANG = (document.documentElement.lang || 'ar').toLowerCase().startsWith('en') ? 'en' : 'ar';
  const T = LANG === 'en' ? {
    locale: 'en-GB', hijriLocale: 'en-u-ca-islamic-umalqura', todayHijriLocale: 'en-u-ca-islamic',
    numPad: '0', todayPrefix: '',
    ramadanArrived: 'Ramadan night has arrived - Ramadan Mubarak, may Allah accept our good deeds',
    closer: 'One moment closer to the month of mercy',
    shareTitle: 'Ramadan 1448 Countdown',
    shareText: 'Ramadan is almost here - follow the countdown and make your own greeting video.',
    shareLabel: 'Share the countdown', copied: 'Link copied',
    shareFail: 'Could not share; copy the link from the browser',
    motionOn: 'Turn motion off', motionOff: 'Turn motion on',
    musicOn: 'Play Ramadan music', musicOff: 'Stop the music',
    musicStopped: 'Music stopped', musicPlaying: 'Soft Ramadan music playing',
    musicFail: 'Could not play the music; please try again.',
  } : {
    locale: 'ar-EG', hijriLocale: 'ar-SA-u-ca-islamic-umalqura', todayHijriLocale: 'ar-EG-u-ca-islamic',
    numPad: '٠', todayPrefix: '',
    ramadanArrived: 'حان مغرب ليلة رمضان — رمضان مبارك، تقبّل الله منّا ومنكم صالح الأعمال',
    closer: 'لحظةٌ أقرب إلى شهر الرحمة',
    shareTitle: 'العدّ التنازلي لرمضان ١٤٤٨ هـ',
    shareText: 'بقيت أيام قليلة على شهر رمضان المبارك — تابع العدّ التنازلي معنا.',
    shareLabel: 'شارك العدّ التنازلي', copied: 'تم نسخ الرابط',
    shareFail: 'تعذّرت المشاركة، انسخ الرابط من المتصفح',
    motionOn: 'إيقاف الحركة', motionOff: 'تشغيل الحركة',
    musicOn: 'تشغيل موسيقى رمضانية', musicOff: 'إيقاف الموسيقى',
    musicStopped: 'تم إيقاف الموسيقى', musicPlaying: 'تعمل الآن موسيقى رمضانية هادئة',
    musicFail: 'تعذّر تشغيل الموسيقى؛ يمكنك المحاولة مجددًا.',
  };
  // المكان محسوب من المنطقة الزمنية لجهاز الزائر (بدون GPS) في countdown-core.js.
  // The visitor's place comes from the device time zone (no GPS) in countdown-core.js.
  const PLACE = window.RK.place;
  T.sunsetPrefix = LANG === 'en' ? `Expected sunset in ${PLACE.en}: ` : `غروب ${PLACE.ar} المتوقع: `;
  const numberFormat = new Intl.NumberFormat(LANG === 'en' ? 'en-US' : 'ar-EG', { useGrouping: false });
  const hijriFormatter = new Intl.DateTimeFormat(T.hijriLocale, {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Cairo',
  });
  const weekdayFormatter = new Intl.DateTimeFormat(T.locale, {
    weekday: 'long', timeZone: 'Africa/Cairo',
  });
  const gregorianFormatter = new Intl.DateTimeFormat(T.locale, {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Cairo',
  });
  const sunsetDateFormatter = new Intl.DateTimeFormat(T.locale, {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: PLACE.tz,
  });
  const sunsetTimeFormatter = new Intl.DateTimeFormat(T.locale, {
    hour: 'numeric', minute: '2-digit', hour12: true, timeZone: PLACE.tz,
  });
  const todayFormatter = new Intl.DateTimeFormat(T.todayHijriLocale, {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Cairo',
  });
  const cairoDatePartsFormatter = new Intl.DateTimeFormat('en-US', {
    year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'Africa/Cairo',
  });

  // Month starts as announced by Dar al-Ifta al-Misriyyah. Add each month as it is announced.
  // Any month not listed here falls back to the computed calendar exactly as before.
  var IFTA_1448 = { 7: '2026-12-10' };
  var IFTA_STARTS = (function(){
    var out = [];
    for (var k in IFTA_1448){
      var p = IFTA_1448[k].split('-');
      out.push({ ms: Date.UTC(+p[0], +p[1] - 1, +p[2], 12), y: 1448, m: +k });
    }
    out.sort(function(a, b){ return a.ms - b.ms; });
    return out;
  })();
  function hijriFromIfta(ms){
    var hit = null;
    for (var i = 0; i < IFTA_STARTS.length; i++) if (IFTA_STARTS[i].ms <= ms) hit = IFTA_STARTS[i];
    if (!hit) return null;
    var d = Math.round((ms - hit.ms) / 86400000) + 1;
    if (d < 1 || d > 30) return null;
    return { y: hit.y, m: hit.m, d: d };
  }

  // معايرة مصرية: صيغة ar-EG مع طرح يوم لمطابقة التواريخ التي أكدها المستخدم.
  const HIJRI_DAY_OFFSET = -1;
  let renderedTodayKey = '';
  function updateTodayDate() {
    const now = new Date();
    const dateParts = cairoDatePartsFormatter.formatToParts(now);
    const year = Number(dateParts.find((part) => part.type === 'year').value);
    const month = Number(dateParts.find((part) => part.type === 'month').value);
    const day = Number(dateParts.find((part) => part.type === 'day').value);
    const dateKey = `${year}-${month}-${day}`;
    if (dateKey === renderedTodayKey) return;
    renderedTodayKey = dateKey;
    const cairoMs = Date.UTC(year, month - 1, day, 12);
    const ifta = hijriFromIfta(cairoMs);
    let hijriText;
    if (ifta) {
      // month name from the same formatter, read mid-month so the day never straddles a boundary
      const monthName = new Intl.DateTimeFormat(T.todayHijriLocale, { month: 'long', timeZone: 'Africa/Cairo' })
        .format(new Date(cairoMs + (15 - ifta.d) * 86400000));
      hijriText = `${numberFormat.format(ifta.d)} ${monthName} ${numberFormat.format(ifta.y)}`;
    } else {
      const correctedDate = new Date(cairoMs + HIJRI_DAY_OFFSET * 86400000);
      hijriText = todayFormatter.format(correctedDate).replace('ربيع الآخر', 'ربيع الثاني');
    }
    nodes.today.textContent = `${T.todayPrefix}${hijriText}`;
  }

  nodes.hijri.textContent = hijriFormatter.format(ramadanDay);
  nodes.gregorian.textContent = `${weekdayFormatter.format(ramadanDay)}، ${gregorianFormatter.format(ramadanDay)}`;
  // the small line under the date card follows the selected target: sunset of the first night, or first Fajr
  function renderTargetLine() {
    const isFajr = window.RK.which === 'fajr';
    const dateText = LANG === 'en' ? sunsetDateFormatter.format(countdownTarget).replace(' ', ', ') : sunsetDateFormatter.format(countdownTarget);
    const timeText = LANG === 'en' ? sunsetTimeFormatter.format(countdownTarget).toUpperCase() : sunsetTimeFormatter.format(countdownTarget);
    const prefix = isFajr
      ? (LANG === 'en' ? `Expected Fajr in ${PLACE.en}: ` : `فجر ${PLACE.ar} المتوقع: `)
      : T.sunsetPrefix;
    nodes.sunset.textContent = `${prefix}${dateText}${LANG === 'en' ? ', ' : '، '}${timeText}`;
  }
  renderTargetLine();
  // سطر أسفل الصفحة يوضح مصدر الوقت، ويبقى صادقًا حتى لو لم نعرف منطقة الزائر.
  const dateNote = byId('date-note');
  if (dateNote) {
    const knownArea = `${PLACE.ar}، ${PLACE.countryAr}`;
    const knownAreaEn = `${PLACE.en}, ${PLACE.countryEn}`;
    dateNote.textContent = PLACE.local
      ? (LANG === 'en'
        ? `The date is an estimate; sunset time is calculated for your area (${knownAreaEn}) from your device time zone and can vary slightly within a country. The official announcement depends on moon sighting and your local authority.`
        : `التاريخ تقديري، ووقت الغروب محسوب لمنطقتك (${knownArea}) من المنطقة الزمنية لجهازك وقد يختلف قليلًا داخل البلد الواحد؛ والإعلان الرسمي يعتمد رؤية الهلال والجهة المختصة في بلدك.`)
      : (LANG === 'en'
        ? `The date is an estimate; sunset time is calculated for ${knownAreaEn} (we could not read your area from your device time zone) and may vary by location. The official announcement depends on moon sighting and your local authority.`
        : `التاريخ تقديري، ووقت الغروب محسوب للمنصورة، الدقهلية، مصر (لم نتعرف على منطقتك من المنطقة الزمنية لجهازك) وقد يختلف باختلاف الموقع؛ والإعلان الرسمي يعتمد رؤية الهلال والجهة المختصة في بلدك.`);
  }

  function updateCountdown() {
    updateTodayDate();
    const remaining = Math.max(0, countdownTarget.getTime() - Date.now());
    const secondsTotal = Math.floor(remaining / 1000);
    const days = window.RK.daysLeft();
    const hours = Math.floor((secondsTotal % 86400) / 3600);
    const minutes = Math.floor((secondsTotal % 3600) / 60);
    const seconds = secondsTotal % 60;

    nodes.days.textContent = numberFormat.format(days).padStart(3, T.numPad);
    nodes.hours.textContent = numberFormat.format(hours).padStart(2, T.numPad);
    nodes.minutes.textContent = numberFormat.format(minutes).padStart(2, T.numPad);
    nodes.seconds.textContent = numberFormat.format(seconds).padStart(2, T.numPad);
    nodes.status.textContent = remaining === 0
      ? T.ramadanArrived
      : T.closer;
    if (nodes.nights) {
      nodes.nights.textContent = remaining === 0 ? '' : numberFormat.format(days + 1) + (LANG === 'en' ? ' nights to Ramadan' : ' ليلة على رمضان');
    }
  }

  async function shareCountdown() {
    const payload = {
      title: T.shareTitle,
      text: T.shareText,
      url: window.location.href,
    };
    const originalLabel = T.shareLabel;
    try {
      if (navigator.share) {
        await navigator.share(payload);
        return;
      }
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(payload.url);
      } else {
        const temporaryInput = document.createElement('textarea');
        temporaryInput.value = payload.url;
        temporaryInput.setAttribute('readonly', '');
        temporaryInput.style.position = 'fixed';
        temporaryInput.style.opacity = '0';
        document.body.appendChild(temporaryInput);
        temporaryInput.select();
        const copied = document.execCommand('copy');
        temporaryInput.remove();
        if (!copied) throw new Error('تعذّر نسخ الرابط');
      }
      nodes.shareLabel.textContent = T.copied;
      window.setTimeout(() => { nodes.shareLabel.textContent = originalLabel; }, 2200);
    } catch (error) {
      if (error && error.name === 'AbortError') return;
      nodes.shareLabel.textContent = T.shareFail;
      window.setTimeout(() => { nodes.shareLabel.textContent = originalLabel; }, 2800);
    }
  }

  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let motionEnabled = !motionPreference.matches;
  function setMotionEnabled(enabled) {
    motionEnabled = Boolean(enabled);
    const root = document.documentElement;
    root.classList.toggle('motion-paused', !motionEnabled);
    root.classList.toggle('motion-user-enabled', motionEnabled && motionPreference.matches);
    if (nodes.motionToggle) nodes.motionToggle.setAttribute('aria-pressed', String(motionEnabled));
    if (nodes.motionLabel) nodes.motionLabel.textContent = motionEnabled ? T.motionOn : T.motionOff;
  }

  let musicEnabled = false;
  let volumeAnimation = 0;
  nodes.audio.volume = 0;
  function setMusicButton(enabled) {
    musicEnabled = Boolean(enabled);
    nodes.musicToggle.setAttribute('aria-pressed', String(musicEnabled));
    nodes.musicLabel.textContent = musicEnabled ? T.musicOff : T.musicOn;
  }

  function fadeVolume(target, duration, onComplete) {
    if (volumeAnimation) window.cancelAnimationFrame(volumeAnimation);
    const startVolume = nodes.audio.volume;
    const startedAt = performance.now();
    function step(now) {
      const progress = Math.min(1, (now - startedAt) / duration);
      nodes.audio.volume = startVolume + (target - startVolume) * progress;
      if (progress < 1) {
        volumeAnimation = window.requestAnimationFrame(step);
      } else {
        volumeAnimation = 0;
        if (onComplete) onComplete();
      }
    }
    volumeAnimation = window.requestAnimationFrame(step);
  }

  async function toggleMusic() {
    if (musicEnabled) {
      setMusicButton(false);
      nodes.ambienceStatus.textContent = T.musicStopped;
      fadeVolume(0, 450, () => nodes.audio.pause());
      return;
    }
    try {
      nodes.audio.volume = 0;
      await nodes.audio.play();
      setMusicButton(true);
      nodes.ambienceStatus.textContent = T.musicPlaying;
      fadeVolume(.22, 800);
    } catch (error) {
      setMusicButton(false);
      nodes.ambienceStatus.textContent = T.musicFail;
    }
  }

  nodes.share.addEventListener('click', shareCountdown);
  nodes.musicToggle.addEventListener('click', toggleMusic);
  if (nodes.motionToggle) nodes.motionToggle.addEventListener('click', () => setMotionEnabled(!motionEnabled));
  const handleMotionPreference = (event) => {
    if (event.matches) setMotionEnabled(false);
  };
  if (motionPreference.addEventListener) motionPreference.addEventListener('change', handleMotionPreference);
  else if (motionPreference.addListener) motionPreference.addListener(handleMotionPreference);

  setMotionEnabled(motionEnabled);
  updateCountdown();
  // countdown target toggle (sunset of first night vs first Fajr)
  const targetSunsetBtn = byId('target-sunset');
  const targetFajrBtn = byId('target-fajr');
  function setTarget(which) {
    window.RK.select(which);
    countdownTarget = window.RK.target;
    if (targetSunsetBtn) targetSunsetBtn.setAttribute('aria-pressed', String(which === 'sunset'));
    if (targetFajrBtn) targetFajrBtn.setAttribute('aria-pressed', String(which === 'fajr'));
    renderTargetLine();
    updateCountdown();
  }
  if (targetSunsetBtn) targetSunsetBtn.addEventListener('click', () => setTarget('sunset'));
  if (targetFajrBtn) targetFajrBtn.addEventListener('click', () => setTarget('fajr'));

  // add-to-calendar: downloads a small .ics for the first night of Ramadan (sunset where the visitor is)
  const icsStamp = (d) => new Date(Math.floor(d.getTime() / 60000) * 60000).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const calBtn = byId('calendar-button');
  if (calBtn) calBtn.addEventListener('click', () => {
    const ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ramadankarym//countdown//AR',
      'BEGIN:VEVENT',
      'UID:ramadan-1448-night@ramadankarym.github.io',
      'DTSTAMP:20261126T120000Z',
      'DTSTART:' + icsStamp(window.RK.targets.sunset),
      'DTEND:' + icsStamp(new Date(window.RK.targets.sunset.getTime() + 146 * 60000)),
      'SUMMARY:' + (LANG === 'en' ? 'First night of Ramadan 1448' : 'أول ليلة من رمضان ١٤٤٨ هـ'),
      'DESCRIPTION:' + (LANG === 'en' ? 'Expected sunset marking the first night of Ramadan 1448. https://ramadankarym.github.io/' : 'غروب أول ليلة من رمضان ١٤٤٨ هـ (متوقع). https://ramadankarym.github.io/'),
      'END:VEVENT', 'END:VCALENDAR',
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ramadan-1448.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);
  });

  window.setInterval(updateCountdown, 1000);
})();
