/* كود JS بتاع زرار الموسيقى — متقسم ٣ أجزاء، كل جزء كان في ملف مختلف.
   مفيش هنا أي حاجة عن أداة الفيديو (tool.js): موسيقى الفيديو لسه شغالة من music-0*.b64 في جذر الريبو. */

/* ============================================================
   الجزء ١ — كان inline في آخر الـ hero في index.html و en/index.html
   (تحت <audio id="ramadan-music" preload="none" loop></audio>)
   في en/index.html المسارات كانت ../music-0X.b64
   ============================================================ */
/*
          <audio id="ramadan-music" preload="none" loop></audio>
          <script>
          (function(){
            var audio = document.getElementById('ramadan-music');
            var toggle = document.getElementById('music-toggle');
            var loading = null;
            function ensureSrc(){
              if (audio.dataset.ready) return Promise.resolve();
              if (loading) return loading;
              loading = Promise.all(['./music-00.b64','./music-01.b64','./music-02.b64','./music-03.b64','./music-04.b64'].map(function(u){ return fetch(u).then(function(r){ return r.text(); }); }))
                .then(function(parts){ return parts.join(''); })
                .then(function(t){
                  var bin = atob(t.replace(/\s+/g,''));
                  var bytes = new Uint8Array(bin.length);
                  for (var i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
                  audio.src = URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));
                  audio.dataset.ready = '1';
                });
              return loading;
            }
            toggle.addEventListener('click', function(ev){
              if (audio.dataset.ready) return;
              ev.stopImmediatePropagation();
              ev.preventDefault();
              ensureSrc().then(function(){ toggle.click(); });
            }, true);
          })();
          </script>
*/

/* ============================================================
   الجزء ٢ — كان في app.js
   ============================================================ */
/*
  // جوه const nodes = { ... }
    audio: byId('ramadan-music'),
    musicToggle: byId('music-toggle'),
    musicLabel: byId('music-label'),
    ambienceStatus: byId('ambience-status'),

  // جوه T (النسخة الإنجليزية)
    musicOn: 'Play Ramadan music', musicOff: 'Stop the music',
    musicStopped: 'Music stopped', musicPlaying: 'Soft Ramadan music playing',
    musicFail: 'Could not play the music; please try again.',

  // جوه T (النسخة العربية)
    musicOn: 'تشغيل موسيقى رمضانية', musicOff: 'إيقاف الموسيقى',
    musicStopped: 'تم إيقاف الموسيقى', musicPlaying: 'تعمل الآن موسيقى رمضانية هادئة',
    musicFail: 'تعذّر تشغيل الموسيقى؛ يمكنك المحاولة مجددًا.',

  // قبل nodes.share.addEventListener('click', shareCountdown);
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

  // وبعد nodes.share.addEventListener('click', shareCountdown);
  nodes.musicToggle.addEventListener('click', toggleMusic);
*/

/* ============================================================
   الجزء ٣ — كان جوه سكريبت إذاعة القرآن في الصفحتين
   ============================================================ */
/*
    function stopMusic(){
      var mt=document.getElementById('music-toggle');
      if(mt && mt.getAttribute('aria-pressed')==='true') mt.click();
    }
  // وكانت بتتنادى في start() و startNow():
  //   start(){ setState('loading'); stopMusic(); ensureHls(startNow); }
  //   setState('loading'); stopMusic();
*/

/* ============================================================
   الجزء ٤ — كان في surprise.js
   ============================================================ */
/*
  function musicOn() {
    var m = document.getElementById('music-toggle');
    return !!m && m.getAttribute('aria-pressed') === 'true';
  }
  // وبدل  chime();  كانت:  if (musicOn()) chime();
*/
