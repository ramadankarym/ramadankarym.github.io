/* الابتهالات — قايمة مختارة من أرشيف إذاعة القرآن الكريم (misrquran.gov.eg).
   الصوت بيتشغّل من عندهم مباشرة (HLS)، مفيش أي ملف صوتي مستضاف عندنا.
   القايمة محفوظة في الملف نفسه (مختارة يدويًا)، وبنطلب لينك البث وقت التشغيل بس. */
(function () {
  'use strict';

  var DATA = [
  {
    "id": "83224ad1-9e47-4d87-9b4e-f8fc0ed75a21",
    "ref": "8745894",
    "title": "يارب وحد شملنا",
    "reciter": "المبتهل سيد النقشبندي",
    "dur": 164
  },
  {
    "id": "6f08064d-f800-4e7f-b981-c33149596b84",
    "ref": "8745897",
    "title": "مجيب السائلين حملت ذنبي",
    "reciter": "المبتهل سيد النقشبندي",
    "dur": 169
  },
  {
    "id": "4313aafe-cc03-40cb-a8ea-c86bee88855d",
    "ref": "8745901",
    "title": "أنت الحمى والأمان",
    "reciter": "المبتهل سيد النقشبندي",
    "dur": 160
  },
  {
    "id": "00538ae1-f426-4040-b34b-75be69bc9617",
    "ref": "8745902",
    "title": "مجيري أنت يارب",
    "reciter": "المبتهل سيد النقشبندي",
    "dur": 177
  },
  {
    "id": "89373355-8791-442c-b0c5-081667d32912",
    "ref": "8975413",
    "title": "ابتهال قطرة من نداك",
    "reciter": "المبتهل نصر الدين طوبار",
    "dur": 163
  },
  {
    "id": "116b96a2-36b2-4580-b2d9-efab7366f634",
    "ref": "8975412",
    "title": "ابتهال يا بارئ الكون في عز وتمكين",
    "reciter": "المبتهل نصر الدين طوبار",
    "dur": 170
  },
  {
    "id": "0646a412-6365-416e-9340-dc9f79d0c0e6",
    "ref": "8975407",
    "title": "ابتهال في هدأة الليل",
    "reciter": "المبتهل نصر الدين طوبار",
    "dur": 174
  },
  {
    "id": "ad684bf3-7235-4d96-8834-9c7b9e527358",
    "ref": "8975405",
    "title": "ابتهال لك اللهم يا رحمن يا منان أسلمنا",
    "reciter": "المبتهل نصر الدين طوبار",
    "dur": 175
  },
  {
    "id": "68a4bd38-9119-4a25-885c-5ff6b9ba48ab",
    "ref": "8975528",
    "title": "ولي في موقف العشاق سر",
    "reciter": "طه الفشني",
    "dur": 167
  },
  {
    "id": "ef9c83c1-1dda-47aa-b95f-bbd12f75cfe7",
    "ref": "8216365",
    "title": "في وداع رمضان",
    "reciter": "طه الفشني",
    "dur": 163
  },
  {
    "id": "ff366567-f495-4221-af8b-8ebec91eb97c",
    "ref": "8216367",
    "title": "يا رسول الله",
    "reciter": "طه الفشني",
    "dur": 178
  },
  {
    "id": "85bcbeb3-a18c-483a-95de-863fcca78732",
    "ref": "8216366",
    "title": "القول فيك معطر الكلمات",
    "reciter": "طه الفشني",
    "dur": 139
  },
  {
    "id": "522b20b3-be9a-4eaa-9bc3-66dafa4f3762",
    "ref": "9068438",
    "title": "تسابيح",
    "reciter": "المبتهل محمد عمران",
    "dur": 146
  },
  {
    "id": "fe1b5a0e-82a8-4255-b06a-1ce8889649e8",
    "ref": "9068436",
    "title": "طه صلاة الله مني سرمدا",
    "reciter": "المبتهل محمد عمران",
    "dur": 141
  },
  {
    "id": "905ed584-f3ca-4a1f-84d2-7a1c487d25e5",
    "ref": "9068441",
    "title": "سبحان من عنت الوجوه لوجهه",
    "reciter": "المبتهل محمد عمران",
    "dur": 191
  },
  {
    "id": "bdcd07c6-d76a-44fa-8ce1-f81d23b1430b",
    "ref": "9068439",
    "title": "أسلمت وجهي للذي أحياني",
    "reciter": "المبتهل محمد عمران",
    "dur": 191
  }
];

  var RAMADAN_START = DATA.length;
  DATA = DATA.concat([
  {
    "id": "6ce29417-6865-44cd-a36a-91be84bc68e5",
    "ref": "9908734",
    "title": "ابتهال رمضان أهلاً",
    "reciter": "المبتهل فوزي عبد الغفار",
    "dur": 97
  },
  {
    "id": "e9f107e1-0649-4316-9a22-52a889896d7e",
    "ref": "9908735",
    "title": "ابتهال شهر الصيام",
    "reciter": "المبتهل فوزي عبد الغفار",
    "dur": 96
  },
  {
    "id": "ac542398-cea6-4d52-8a10-7ecc334a02fa",
    "ref": "8975398",
    "title": "ابتهال أهلاً بنورك يا كريم الملتقى",
    "reciter": "المبتهل نصر الدين طوبار",
    "dur": 112
  },
  {
    "id": "3091bd0e-7fcb-4adb-9e0b-9654a960fa33",
    "ref": "8975408",
    "title": "ابتهال أهلاً ومرحى بالصيام",
    "reciter": "المبتهل نصر الدين طوبار",
    "dur": 176
  },
  {
    "id": "8f9f439b-d5e8-4d88-9fab-a613fad3638b",
    "ref": "9908783",
    "title": "رمضان جئت فمرحبا رمضان",
    "reciter": "المبتهل علي الحسيني",
    "dur": 158
  },
  {
    "id": "7816e7b8-ebe3-40c7-90f6-3c726602c07b",
    "ref": "9908786",
    "title": "رمضان عاد بموكب الرحمات",
    "reciter": "المبتهل علي الحسيني",
    "dur": 217
  },
  {
    "id": "ee8865c3-1d2a-4e62-b091-4b535cb803d4",
    "ref": "9908884",
    "title": "أشرِق هلالَ النور",
    "reciter": "المبتهل أحمد عطية بري",
    "dur": 188
  },
  {
    "id": "5629402e-7a4a-45f8-ad9c-9ea7d8e1a431",
    "ref": "9909216",
    "title": "رمضان أقبلَ بالنعيم",
    "reciter": "المبتهل عبد اللطيف العزب وهدان",
    "dur": 173
  },
  {
    "id": "9c62c468-5e59-4603-957f-d63c82ff6fd7",
    "ref": "11503747",
    "title": "ابتهال رمضان أقبل",
    "reciter": "المبتهل حسام الأجاوي",
    "dur": 150
  },
  {
    "id": "149adbbf-f626-45bc-8a98-7fc5da10b979",
    "ref": "11503772",
    "title": "رمضان يومك آية",
    "reciter": "المبتهل حسام الأجاوي",
    "dur": 130
  },
  {
    "id": "12bb6b74-fbf4-4fdd-ae3c-199ad8a3ed43",
    "ref": "9971095",
    "title": "يا صائمي رمضان",
    "reciter": "المبتهل سعيد هزاع",
    "dur": 156
  },
  {
    "id": "a96dfcc4-b155-43c9-b8ea-36fc176bc5cb",
    "ref": "9909204",
    "title": "ابتهال أيها الشهر الكريم - رمضان",
    "reciter": "المبتهل محمد عبد الرؤوف السوهاجي",
    "dur": 139
  },
  {
    "id": "e6201907-bdaf-4837-8bff-136a1d00e02b",
    "ref": "8216448",
    "title": "شهر الصيام",
    "reciter": "المبتهل عبد السميع بيومي",
    "dur": 207
  },
  {
    "id": "d574d7e1-d1c9-4e49-95e9-f092fec49c3c",
    "ref": "9779223",
    "title": "الله أكبر عاد الأنس (رمضان)",
    "reciter": "المبتهل طلعت هواش",
    "dur": 209
  },
  {
    "id": "cbbdec5d-5f3c-4b7e-b835-b460cb3391b8",
    "ref": "9581939",
    "title": "رمضان",
    "reciter": "المبتهل محمد الهلباوي",
    "dur": 147
  },
  {
    "id": "3f83f323-95f1-4e68-a79f-fcf54b4a5661",
    "ref": "8975526",
    "title": "دعاء رمضان",
    "reciter": "طه الفشني",
    "dur": 66
  },
  {"id": "4f2d19c9-c93f-49ea-a085-bfa611d05670", "ref": "8745912", "title": "ختام الصوم وإخراج الزكاة", "reciter": "المبتهل سيد النقشبندي", "dur": 253},
  {"id": "2353b2db-39e7-4bc6-a2a1-e69c001b5d7a", "ref": "9068459", "title": "يا عين جودي بالدموع وودعي شهر الصيام", "reciter": "المبتهل محمد عمران", "dur": 438},
  {"id": "3e4e6300-85c7-437b-bf48-e0a5da4121de", "ref": "8745904", "title": "حيوا أناسًا زكاة الفطر تشغلهم", "reciter": "المبتهل سيد النقشبندي", "dur": 196},
  {"id": "27017a40-713d-42af-a440-44520d5d66ef", "ref": "9654233", "title": "دعاء ختم القرآن الكريم", "reciter": "الشيخ عبد الباسط عبد الصمد", "dur": 294}
]);
  var API = 'https://api.misrquran.gov.eg/api/MediaService/GetVideoHlsUrl?videoRefno=';
  var PAGE = 'https://misrquran.gov.eg/audio-details/';
  var HLS_SRC = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js';
  var API_TIMEOUT = 8000;


  var AR = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

  var L = (document.documentElement.lang || 'ar').toLowerCase().indexOf('en') === 0;
  var T = L ? {
    digits: null, ramadan: 'Ramadan',
    play: 'Play: ', pause: 'Pause: ',
    src: 'Official page ↗', srcAria: 'Official recording page: ',
    album: 'Ibtihalat — Egyptian Quran Radio',
    radioTitle: 'Quran Radio of Egypt',
    msg: {
      offline: 'You are offline right now. Reconnect and try again.',
      api: 'Cannot reach the radio archive right now. Try again in a moment.',
      stream: 'The stream stopped at the source. Try again.',
      unsupported: 'This browser cannot play this audio.',
      tap: 'The browser blocked playback. Tap play again.',
      list: 'Cannot show the ibtihalat list right now.'
    }
  } : {
    digits: AR, ramadan: 'رمضان',
    play: 'تشغيل: ', pause: 'إيقاف: ',
    src: 'الموقع الرسمي ↗', srcAria: 'صفحة التسجيل الرسمية: ',
    album: 'ابتهالات — إذاعة القرآن الكريم',
    radioTitle: 'إذاعة القرآن الكريم من القاهرة',
    msg: {
      offline: 'النت واقف عندك دلوقتي. رجّع النت وجرّب تاني.',
      api: 'مش قادر أوصل لأرشيف الإذاعة دلوقتي. جرّب تاني بعد لحظة.',
      stream: 'البث وقف من عند المصدر. جرّب تاني.',
      unsupported: 'المتصفح ده مش بيدعم تشغيل الصوت ده.',
      tap: 'المتصفح منع التشغيل لوحده. دوس على الزرار تاني.',
      list: 'مش قادر أعرض قايمة الابتهالات دلوقتي.'
    }
  };

  var MSG = T.msg;
  


  function fmt(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    var m = Math.floor(sec / 60), s = sec % 60;
    var out = m + ':' + (s < 10 ? '0' + s : s);
    return T.digits ? out.replace(/\d/g, function (d) { return T.digits[+d]; }) : out;
  }

  var sheet = document.getElementById('ibt-sheet');
  var scrim = document.getElementById('ibt-scrim');
  var btn = document.getElementById('ibt-button');
  var closeBtn = document.getElementById('ibt-close');
  var list = document.getElementById('ibt-list');
  var now = document.getElementById('ibt-now');
  var nowTitle = document.getElementById('ibt-now-title');
  var nowTime = document.getElementById('ibt-now-time');
  var track = document.getElementById('ibt-track');
  var fill = document.getElementById('ibt-fill');
  var errBox = document.getElementById('ibt-error');
  if (!sheet || !btn || !list) return;

  var audio = new Audio();
  audio.preload = 'none';
  try { audio.style.display = 'none'; document.body.appendChild(audio); } catch (e) {}

  var hls = null, hlsLoading = false, hlsWaiters = [];
  var cur = -1, state = 'idle', isOpen = false, lastFocus = null, built = false;

  function ensureHls() {
    return new Promise(function (res) {
      if (window.Hls) return res();
      hlsWaiters.push(res);
      if (hlsLoading) return;
      hlsLoading = true;
      var sc = document.createElement('script');
      sc.src = HLS_SRC;
      var done = function () {
        var q = hlsWaiters; hlsWaiters = []; hlsLoading = false;
        q.forEach(function (fn) { fn(); });
      };
      sc.onload = done; sc.onerror = done;
      document.head.appendChild(sc);
    });
  }

  function destroyHls() {
    if (hls) { try { hls.destroy(); } catch (e) {} hls = null; }
  }

  function showError(msg) {
    if (!errBox) return;
    errBox.textContent = msg;
    errBox.hidden = false;
  }
  function clearError() { if (errBox) { errBox.hidden = true; errBox.textContent = ''; } }

  function setFill(pct) {
    if (fill) fill.style.width = Math.max(0, Math.min(100, pct)) + '%';
    if (track) track.setAttribute('aria-valuenow', String(Math.round(Math.max(0, Math.min(100, pct)))));
  }

  function rowOf(i) { return list.querySelector('[data-i="' + i + '"]'); }

  function paint() {
    for (var i = 0; i < DATA.length; i++) {
      var row = rowOf(i);
      if (!row) continue;
      row.classList.toggle('is-current', i === cur);
      row.classList.toggle('is-playing', i === cur && state === 'playing');
      row.classList.toggle('is-loading', i === cur && state === 'loading');
      var b = row.querySelector('.ibt-play');
      if (b) {
        b.setAttribute('aria-pressed', (i === cur && state === 'playing') ? 'true' : 'false');
        b.setAttribute('aria-label', ((i === cur && state === 'playing') ? T.pause : T.play) + DATA[i].title);
      }
    }
    if (btn) btn.classList.toggle('is-playing', state === 'playing');
    if (now) now.hidden = (cur < 0);
    if (now) now.classList.toggle('is-loading', state === 'loading');
  }

  function buildList() {
    if (built) return;
    built = true;
    list.textContent = '';
    DATA.forEach(function (item, i) {
      if (i === RAMADAN_START) {
        var sec = document.createElement('li');
        sec.className = 'ibt-sec';
        sec.textContent = T.ramadan;
        list.appendChild(sec);
      }
      var li = document.createElement('li');
      li.className = 'ibt-item';
      li.setAttribute('data-i', String(i));

      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ibt-play';
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-label', T.play + item.title);
      b.innerHTML = '<svg class="ibt-play-glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.4v13.2L19 12 8 5.4Z" fill="currentColor"/></svg>' +
        '<svg class="ibt-pause-glyph" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5" width="3.6" height="14" rx="1.2" fill="currentColor"/><rect x="13.4" y="5" width="3.6" height="14" rx="1.2" fill="currentColor"/></svg>';
      b.addEventListener('click', function () { onRow(i); });

      var txt = document.createElement('div');
      txt.className = 'ibt-txt';
      var h = document.createElement('p');
      h.className = 'ibt-title';
      h.textContent = item.title;
      var meta = document.createElement('p');
      meta.className = 'ibt-meta';
      meta.textContent = item.reciter + ' · ' + fmt(item.dur);
      txt.appendChild(h); txt.appendChild(meta);

      var src = document.createElement('a');
      src.className = 'ibt-src';
      src.href = PAGE + item.id;
      src.target = '_blank';
      src.rel = 'noopener noreferrer';
      src.textContent = T.src;
      src.setAttribute('aria-label', T.srcAria + item.title);

      li.appendChild(b); li.appendChild(txt); li.appendChild(src);
      list.appendChild(li);
    });
  }

  function stopRadio() {
    try {
      var q = window.__qr;
      if (q && q.state && (q.state() === 'playing' || q.state() === 'loading')) q.stop();
    } catch (e) {}
  }

  function restoreRadioMeta() {
    if (!('mediaSession' in navigator)) return;
    try {
      if (window.MediaMetadata) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: T.radioTitle, artist: 'رمضان كريم', album: 'بث مباشر',
          artwork: [{ src: './icon-logo-192.png', sizes: '192x192', type: 'image/png' },
                    { src: './icon-logo-512.png', sizes: '512x512', type: 'image/png' }]
        });
      }
    } catch (e) {}
  }

  function setMeta(item) {
    if (!('mediaSession' in navigator)) return;
    try {
      if (window.MediaMetadata) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: item.title, artist: item.reciter, album: T.album,
          artwork: [{ src: './icon-logo-192.png', sizes: '192x192', type: 'image/png' },
                    { src: './icon-logo-512.png', sizes: '512x512', type: 'image/png' }]
        });
      }
    } catch (e) {}
  }

  function syncPlayback() {
    if (!('mediaSession' in navigator)) return;
    try { navigator.mediaSession.playbackState = (state === 'playing') ? 'playing' : 'paused'; } catch (e) {}
  }

  function reset(keepError) {
    try { audio.pause(); } catch (e) {}
    destroyHls();
    try { audio.removeAttribute('src'); } catch (e) {}
    cur = -1; state = 'idle';
    setFill(0);
    if (!keepError) clearError();
    paint(); syncPlayback();
    restoreRadioMeta();
  }

  function fail(msg) {
    destroyHls();
    try { audio.pause(); } catch (e) {}
    state = 'idle';
    if (now) now.classList.remove('is-loading');
    showError(msg);
    paint(); syncPlayback();
  }

  function fetchUrl(ref) {
    return new Promise(function (res, rej) {
      if (!window.fetch) return rej(new Error('unsupported'));
      var ctrl = ('AbortController' in window) ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); rej(new Error('timeout')); }, API_TIMEOUT);
      fetch(API + encodeURIComponent(ref), ctrl ? { signal: ctrl.signal, cache: 'no-store' } : { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
        .then(function (j) {
          clearTimeout(timer);
          var u = j && j.response && j.response.video_url;
          if (!u) throw new Error('nourl');
          res(u);
        })
        .catch(function (e) { clearTimeout(timer); rej(e); });
    });
  }

  function onRow(i) {
    if (cur === i && state === 'playing') { audio.pause(); state = 'idle'; paint(); syncPlayback(); return; }
    if (cur === i && state === 'loading') { return; }
    play(i);
  }

  function play(i) {
    var item = DATA[i];
    if (!item) return;
    stopRadio();
    if (cur !== i) { destroyHls(); try { audio.pause(); } catch (e) {} }
    cur = i; state = 'loading';
    clearError();
    if (nowTitle) nowTitle.textContent = item.title;
    if (nowTime) nowTime.textContent = fmt(0) + ' / ' + fmt(item.dur);
    setFill(0);
    paint();

    if (navigator.onLine === false) { fail(MSG.offline); return; }

    var url = null, halted = false;
    var nativeHls = !!audio.canPlayType('application/vnd.apple.mpegurl');
    ensureHls()
      .then(function () {
        if (!window.Hls && !nativeHls) {
          halted = true;
          fail(MSG.unsupported);
          return Promise.reject(new Error('halt'));
        }
        return fetchUrl(item.ref);
      })
      .then(function (u) {
        if (cur !== i) return;
        url = u;
        if (window.Hls && Hls.isSupported()) {
          destroyHls();
          hls = new Hls({ enableWorker: true });
          hls.on(Hls.Events.ERROR, function (ev, d) { if (d && d.fatal && cur === i) fail(MSG.stream); });
          hls.loadSource(url);
          hls.attachMedia(audio);
        } else if (audio.canPlayType('application/vnd.apple.mpegurl')) {
          audio.src = url;
        } else {
          fail(MSG.unsupported);
          return;
        }
        var p = audio.play();
        if (p && p.then) {
          return p.then(function () {
            if (cur !== i) return;
            state = 'playing'; setMeta(item); paint(); syncPlayback();
          });
        }
        state = 'playing'; setMeta(item); paint(); syncPlayback();
      })
      .catch(function (e) {
        if (halted || cur !== i) return;
        if (e && e.name === 'NotAllowedError') { fail(MSG.tap); return; }
        fail(url ? MSG.stream : MSG.api);
      });
  }

  /* ---- progress + errors ---- */
  audio.addEventListener('timeupdate', function () {
    if (cur < 0) return;
    var d = (isFinite(audio.duration) && audio.duration > 0) ? audio.duration : (DATA[cur] ? DATA[cur].dur : 0);
    if (d) setFill((audio.currentTime / d) * 100);
    if (nowTime) nowTime.textContent = fmt(audio.currentTime) + ' / ' + fmt(d);
  });
  audio.addEventListener('ended', function () { state = 'idle'; setFill(0); paint(); syncPlayback(); restoreRadioMeta(); });
  audio.addEventListener('error', function () { if (cur >= 0) fail(MSG.stream); });

  if (track) {
    var seek = function (ev) {
      if (cur < 0) return;
      var r = track.getBoundingClientRect();
      var x = (ev.clientX - r.left) / (r.width || 1);
      if (document.documentElement.dir === 'rtl') x = 1 - x;
      var d = (isFinite(audio.duration) && audio.duration > 0) ? audio.duration : DATA[cur].dur;
      try { audio.currentTime = Math.max(0, Math.min(1, x)) * d; } catch (e) {}
    };
    track.addEventListener('click', seek);
    track.addEventListener('keydown', function (ev) {
      if (cur < 0) return;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
        ev.preventDefault();
        var step = ev.key === 'ArrowRight' ? 5 : -5;
        try { audio.currentTime = Math.max(0, audio.currentTime + step); } catch (e) {}
      }
    });
  }

  /* ---- panel ---- */
  function open() {
    if (isOpen) return;
    isOpen = true;
    lastFocus = document.activeElement;
    buildList();
    paint();
    if (scrim) { scrim.hidden = false; }
    requestAnimationFrame(function () {
      if (scrim) scrim.classList.add('is-open');
      sheet.classList.add('is-open');
    });
    sheet.setAttribute('aria-hidden', 'false');
    btn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('ibt-locked');
    try { closeBtn.focus({ preventScroll: true }); } catch (e) { try { closeBtn.focus(); } catch (e2) {} }
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    sheet.classList.remove('is-open');
    if (scrim) scrim.classList.remove('is-open');
    sheet.setAttribute('aria-hidden', 'true');
    btn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('ibt-locked');
    setTimeout(function () { if (!isOpen && scrim) scrim.hidden = true; }, 260);
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }

  btn.addEventListener('click', function () { isOpen ? close() : open(); });
  if (closeBtn) closeBtn.addEventListener('click', close);
  if (scrim) scrim.addEventListener('click', close);
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && isOpen) close(); });

  /* radio and ibtihal never play together */
  var radioBtn = document.getElementById('quran-radio');
  if (radioBtn) {
    radioBtn.addEventListener('click', function () {
      if (state === 'playing' || state === 'loading') { try { audio.pause(); } catch (e) {} state = 'idle'; paint(); syncPlayback(); }
    }, true);
  }

  /* lock-screen controls follow whichever is playing */
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('play', function () {
        if (cur >= 0 && state !== 'playing') { play(cur); return; }
        if (window.__qr && window.__qr.start) window.__qr.start();
      });
      navigator.mediaSession.setActionHandler('pause', function () {
        if (state === 'playing' || state === 'loading') { try { audio.pause(); } catch (e) {} state = 'idle'; paint(); syncPlayback(); return; }
        if (window.__qr && window.__qr.stop) window.__qr.stop();
      });
      navigator.mediaSession.setActionHandler('stop', function () {
        reset();
        if (window.__qr && window.__qr.stop) window.__qr.stop();
      });
    } catch (e) {}
  }

  window.__ibt = {
    data: DATA,
    state: function () { return state; },
    current: function () { return cur; },
    open: open, close: close
  };
})();
