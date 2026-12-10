/* Ramadan Kareem - "مفاجأة / Surprise" button: a 5.6 s celebration (confetti, crescents, lanterns, then a big flying greeting).
   Self-cleaning: everything it adds is removed at the end. Revert = remove this script tag and restore the old button. */
(function () {
  var btn = document.getElementById('surprise-btn');
  var dateTrigger = document.getElementById('date-highlight');
  if (!btn && !dateTrigger) return;
  var isAR = (document.documentElement.lang || 'ar').toLowerCase().indexOf('ar') === 0;
  var DURATION = 5600, FX_END = 3300;
  var current = null;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');

  function chime() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC();
      var t0 = ctx.currentTime + 0.02;
      [784, 988, 1319].forEach(function (f, i) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        var t = t0 + i * 0.14;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.05, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
        o.connect(g); g.connect(ctx.destination);
        o.start(t); o.stop(t + 0.95);
      });
      setTimeout(function () { try { ctx.close(); } catch (e) {} }, 1800);
    } catch (e) {}
  }

  function cleanup() {
    if (!current) return;
    cancelAnimationFrame(current.raf);
    clearTimeout(current.timer);
    if (current.root && current.root.parentNode) current.root.parentNode.removeChild(current.root);
    current = null;
  }

  function crescent(c, s) {
    c.beginPath(); c.arc(0, 0, s, 0.55, Math.PI * 2 - 0.55);
    c.arc(s * 0.42, 0, s * 0.82, Math.PI * 2 - 0.9, 0.9, true);
    c.closePath(); c.fill();
  }
  function lantern(c, s) {
    c.fillStyle = '#e4c783'; c.fillRect(-s * 0.08, -s * 1.1, s * 0.16, s * 0.4);
    c.fillStyle = '#f2cb6d';
    c.beginPath(); c.moveTo(-s * 0.4, -s * 0.7); c.lineTo(s * 0.4, -s * 0.7); c.lineTo(s * 0.55, -s * 0.2);
    c.lineTo(s * 0.35, s * 0.7); c.lineTo(-s * 0.35, s * 0.7); c.lineTo(-s * 0.55, -s * 0.2); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,248,214,.9)'; c.beginPath(); c.ellipse(0, 0, s * 0.18, s * 0.34, 0, 0, Math.PI * 2); c.fill();
  }

  function fire() {
    cleanup();
    var small = window.innerWidth < 600;
    var still = reduce && reduce.matches;
    var root = document.createElement('div');
    root.setAttribute('aria-hidden', 'true');
    root.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;height:100dvh;pointer-events:none;z-index:2147483000;overflow:hidden;contain:strict;';
    var msg = document.createElement('div');
    msg.textContent = isAR ? 'رمضان كريم' : 'Ramadan Kareem';
    msg.className = 'rk-surprise-msg';
    root.appendChild(msg);
    var canvas = null, c = null, W = 0, H = 0, parts = [];
    if (!still) {
      canvas = document.createElement('canvas');
      canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;';
      root.appendChild(canvas);
      var dpr = Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      c = canvas.getContext('2d'); c.scale(dpr, dpr);
      var colors = ['#e4c783', '#f2cb6d', '#1f8a57', '#2fa36b', '#ffffff', '#fff3d0'];
      var nConf = small ? 40 : 90, nCres = small ? 4 : 8, nLan = small ? 3 : 6, i;
      for (i = 0; i < nConf; i++) {
        var a = -Math.PI / 2 + (Math.random() - 0.5) * 1.5, sp = (small ? 420 : 620) * (0.5 + Math.random() * 0.7);
        parts.push({ k: 0, x: W / 2, y: H * 0.55, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, w: 6 + Math.random() * 6, h: 3 + Math.random() * 4,
          r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12, col: colors[(Math.random() * colors.length) | 0], delay: 0 });
      }
      for (i = 0; i < nCres + nLan; i++) {
        var isC = i < nCres;
        parts.push({ k: isC ? 1 : 2, x: Math.random() * W, y: -40 - Math.random() * H * 0.5, vx: (Math.random() - 0.5) * 30, vy: 90 + Math.random() * 90,
          s: isC ? 11 + Math.random() * 9 : 12 + Math.random() * 8, r: (Math.random() - 0.5) * 0.6, vr: (Math.random() - 0.5) * 1.2,
          sw: Math.random() * 6.28, col: Math.random() < 0.5 ? '#f2cb6d' : '#ffffff', delay: Math.random() * 0.5 });
      }
    }
    document.body.appendChild(root);
    var start = performance.now(), last = start;
    current = { root: root, raf: 0, timer: setTimeout(cleanup, DURATION + 80) };
    function frame(now) {
      if (!current || current.root !== root) return;
      var t = now - start, dt = Math.min((now - last) / 1000, 0.05); last = now;
      if (t >= DURATION) { cleanup(); return; }
      if (c && t >= FX_END) { c.clearRect(0, 0, W, H); if (canvas.parentNode) canvas.parentNode.removeChild(canvas); c = null; }
      if (c) {
        c.clearRect(0, 0, W, H);
        var fade = t > FX_END - 700 ? Math.max(0, (FX_END - t) / 700) : 1;
        for (var j = 0; j < parts.length; j++) {
          var p = parts[j];
          if (p.delay > t / 1000) continue;
          if (p.k === 0) {
            p.vy += 900 * dt; p.vx *= 0.992; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
            c.save(); c.globalAlpha = fade; c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.col; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); c.restore();
          } else {
            p.y += p.vy * dt; p.sw += dt * 2; p.x += (p.vx + Math.sin(p.sw) * 30) * dt; p.r += p.vr * dt;
            c.save(); c.globalAlpha = fade * 0.95; c.translate(p.x, p.y); c.rotate(p.r + Math.sin(p.sw) * 0.2);
            c.fillStyle = p.col; if (p.k === 1) crescent(c, p.s); else lantern(c, p.s); c.restore();
          }
        }
      }
      current.raf = requestAnimationFrame(frame);
    }
    current.raf = requestAnimationFrame(frame);
    chime();
  }

  /* the expected-date highlight in the date card opens the same celebration */
  window.rkCelebrate = fire;
  if (btn) btn.addEventListener('click', fire);
  if (dateTrigger) dateTrigger.addEventListener('click', fire);
  var st = document.createElement('style');
  st.textContent = '.rk-surprise-msg{position:absolute;left:50%;top:46%;transform:translate(-50%,-50%) scale(.4);opacity:0;white-space:nowrap;line-height:1.3;padding:0 .1em;' +
    'font-family:Amiri,"Noto Naskh Arabic",serif;font-weight:700;font-size:clamp(60px,17vw,260px);' +
    'background:linear-gradient(180deg,#fff3d0 0%,#f2cb6d 48%,#c99a3c 100%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;' +
    'filter:drop-shadow(0 0 26px rgba(242,203,109,.55)) drop-shadow(0 6px 22px rgba(0,0,0,.65));animation:rkSurpriseMsg 2.3s cubic-bezier(.2,.8,.2,1) 3.15s both}' +
    '@keyframes rkSurpriseMsg{0%{opacity:0;transform:translate(-50%,10vh) scale(.4)}22%{opacity:1;transform:translate(-50%,-52%) scale(1.1)}34%{transform:translate(-50%,-50%) scale(1)}' +
    '78%{opacity:1;transform:translate(-50%,-50%) scale(1.03)}100%{opacity:0;transform:translate(-50%,-55%) scale(1.1)}}';
  document.head.appendChild(st);
})();
