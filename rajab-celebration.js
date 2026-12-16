/* Ramadan Kareem — Rajab celebration.
   A continuous overlay: gold lanterns and crescents keep falling from the top of the page for as
   long as the page stays open inside a celebration window (see WINDOWS), on every load, for every
   visitor. No storage flag. It draws over the page but never blocks it: the layer is
   pointer-events:none, fixed, and touches no existing element, no layout, no scroll.
   Outside every window it draws nothing and leaves no node behind.
   prefers-reduced-motion: no falling, a still festive accent that simply stays.
   To take it down: set ENABLED = false (one line), or remove the <script> tag from the two pages. */
(function () {
  'use strict';
  var ENABLED = true;     /* <-- the one-line switch: false turns the celebration off everywhere */

  /* Celebration windows. The overlay renders only while the real clock is inside one of these,
     and does nothing at all (no field, no canvas, no node) outside them.
     A window is the evening Dar al-Ifta announces the crescent: the evening before the first day
     of the month: the evening before the month's first day in hijri.js. New entries are added once
     that is announced, never guessed. Shape (the two evenings below are the site's current estimates,
     Sha'ban 1 = 9 Jan 2027 and Ramadan 1 = 8 Feb 2027 — check hijri.js before adding either):
       { start: '2027-01-08T18:00:00+02:00', end: '2027-01-08T23:00:00+02:00' },  // Sha'ban
       { start: '2027-02-07T18:00:00+02:00', end: '2027-02-07T23:00:00+02:00' }   // Ramadan */
  var WINDOWS = [
    { start: '2026-12-09T18:00:00+02:00', end: '2026-12-09T23:00:00+02:00' }   /* tonight */
  ];

  function stamp(v) { return typeof v === 'number' ? v : Date.parse(v); }

  /* the window the clock is inside right now, or null */
  function windowAt(now) {
    for (var i = 0; i < WINDOWS.length; i++) {
      var s = stamp(WINDOWS[i].start), e = stamp(WINDOWS[i].end);
      if (now >= s && now < e) return { start: s, end: e };
    }
    return null;
  }

  if (!ENABLED) return;
  var WIN = windowAt(Date.now());
  if (!WIN) {
    /* outside every window: draw nothing, leave no node behind */
    if (document.currentScript) document.currentScript.remove();
    return;
  }
  if (window.__rkRajabCelebration) return;
  window.__rkRajabCelebration = true;

  var reduceMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  /* ---------- artwork, drawn once into offscreen sprites ---------- */

  var SPRITE_SCALE = 2;   /* render at 2x for crisp edges */

  function sprite(wCss, hCss, draw) {
    var pad = Math.max(wCss, hCss) * 0.55;
    var w = wCss + pad * 2, h = hCss + pad * 2;
    var cv = document.createElement('canvas');
    cv.width = Math.ceil(w * SPRITE_SCALE);
    cv.height = Math.ceil(h * SPRITE_SCALE);
    var c = cv.getContext('2d');
    c.scale(SPRITE_SCALE, SPRITE_SCALE);
    c.translate(w / 2, h / 2);
    draw(c);
    return { cv: cv, w: w, h: h };
  }

  /* Fanoos: ring + thread, gold cap, tapered glowing body, finial. Palette from the page. */
  function lanternArt(c, s) {
    var i;
    /* thread */
    c.strokeStyle = 'rgba(228,199,131,.7)';
    c.lineWidth = Math.max(1, s * 0.045);
    c.beginPath(); c.moveTo(0, -2.0 * s); c.lineTo(0, -1.52 * s); c.stroke();
    /* ring */
    c.beginPath(); c.arc(0, -1.46 * s, s * 0.13, 0, Math.PI * 2); c.stroke();

    /* cap */
    var cap = c.createLinearGradient(0, -1.44 * s, 0, -0.98 * s);
    cap.addColorStop(0, '#fff2c9');
    cap.addColorStop(0.55, '#e4c783');
    cap.addColorStop(1, '#a8741f');
    c.fillStyle = cap;
    c.beginPath();
    c.moveTo(-0.56 * s, -0.98 * s);
    c.lineTo(-0.3 * s, -1.42 * s);
    c.lineTo(0.3 * s, -1.42 * s);
    c.lineTo(0.56 * s, -0.98 * s);
    c.closePath();
    c.fill();

    /* body */
    c.save();
    c.shadowColor = 'rgba(242,203,109,.85)';
    c.shadowBlur = s * 1.1;
    var body = c.createLinearGradient(-s, 0, s, 0);
    body.addColorStop(0, '#8f6520');
    body.addColorStop(0.16, '#d9b45a');
    body.addColorStop(0.42, '#fff2c9');
    body.addColorStop(0.62, '#f2cb6d');
    body.addColorStop(0.88, '#c08f34');
    body.addColorStop(1, '#7d5619');
    c.fillStyle = body;
    c.beginPath();
    c.moveTo(-0.46 * s, -0.94 * s);
    c.bezierCurveTo(-1.0 * s, -0.6 * s, -1.02 * s, 0.3 * s, -0.6 * s, 0.78 * s);
    c.lineTo(0.6 * s, 0.78 * s);
    c.bezierCurveTo(1.02 * s, 0.3 * s, 1.0 * s, -0.6 * s, 0.46 * s, -0.94 * s);
    c.closePath();
    c.fill();
    c.restore();

    /* lit panel */
    var glow = c.createRadialGradient(0, -0.06 * s, s * 0.06, 0, -0.06 * s, s * 0.72);
    glow.addColorStop(0, 'rgba(255,250,226,.98)');
    glow.addColorStop(0.55, 'rgba(255,238,186,.72)');
    glow.addColorStop(1, 'rgba(255,224,150,0)');
    c.fillStyle = glow;
    c.beginPath();
    c.ellipse(0, -0.05 * s, s * 0.5, s * 0.66, 0, 0, Math.PI * 2);
    c.fill();

    /* ribs */
    c.strokeStyle = 'rgba(140,96,28,.34)';
    c.lineWidth = Math.max(0.7, s * 0.035);
    for (i = -1; i <= 1; i += 2) {
      c.beginPath();
      c.moveTo(i * 0.24 * s, -0.9 * s);
      c.quadraticCurveTo(i * 0.42 * s, -0.05 * s, i * 0.3 * s, 0.74 * s);
      c.stroke();
    }

    /* finial */
    var fin = c.createLinearGradient(0, 0.72 * s, 0, 1.1 * s);
    fin.addColorStop(0, '#f2cb6d');
    fin.addColorStop(1, '#a8741f');
    c.fillStyle = fin;
    c.beginPath();
    c.moveTo(-0.22 * s, 0.74 * s);
    c.lineTo(0.22 * s, 0.74 * s);
    c.lineTo(0.12 * s, 0.94 * s);
    c.lineTo(0.12 * s, 1.02 * s);
    c.lineTo(-0.12 * s, 1.02 * s);
    c.lineTo(-0.12 * s, 0.94 * s);
    c.closePath();
    c.fill();
  }

  /* Crescent in the same gold, same weight as the page's own. */
  function crescentArt(c, r) {
    c.save();
    c.shadowColor = 'rgba(242,203,109,.8)';
    c.shadowBlur = r * 0.75;
    var g = c.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, '#fff6da');
    g.addColorStop(0.5, '#f2cb6d');
    g.addColorStop(1, '#c08f34');
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, r, 0.6, Math.PI * 2 - 0.6);
    c.arc(r * 0.44, 0, r * 0.84, Math.PI * 2 - 0.92, 0.92, true);
    c.closePath();
    c.fill();
    c.restore();
  }

  /* three size buckets per type, so each particle is one drawImage */
  var LANTERN_SIZES = [15, 21, 28];   /* s: half body width in px */
  var CRESCENT_SIZES = [9, 13, 18];   /* r in px */
  var lanterns = [], crescents = [];
  var built = false;

  function build() {
    if (built) return;
    built = true;
    LANTERN_SIZES.forEach(function (s) {
      lanterns.push(sprite(s * 2.2, s * 3.4, function (c) { lanternArt(c, s); }));
    });
    CRESCENT_SIZES.forEach(function (r) {
      crescents.push(sprite(r * 2.2, r * 2.2, function (c) { crescentArt(c, r); }));
    });
  }

  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

  /* ---------- the falling run ---------- */

  function run() {
    build();
    var root = document.createElement('div');
    root.setAttribute('aria-hidden', 'true');
    root.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;' +
      'pointer-events:none;user-select:none;z-index:2147482000;overflow:hidden;contain:strict;' +
      'opacity:1;transition:opacity .9s ease;';
    var cv = document.createElement('canvas');
    cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;';
    root.appendChild(cv);
    var ctx = cv.getContext('2d', { alpha: true, desynchronized: true });
    var W = 0, H = 0, dpr = 1, parts = [], raf = 0, last = 0;
    var still = !!(reduceMQ && reduceMQ.matches);

    function size() {
      W = window.innerWidth;
      H = window.innerHeight;
      /* crisp on retina without an unbounded pixel bill: at most ~1.3 M device pixels */
      dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1300000 / Math.max(1, W * H)));
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    size();

    var small = W < 600;
    var N = still ? (small ? 8 : 12) : (small ? 34 : 46);

    /* place a piece: first=true fills the screen so the field is already falling when the page
       opens; first=false sends a recycled piece back above the top edge. */
    function reset(p, first) {
      var hPx = p.sp.h * p.scale;
      p.x = Math.random() * W;
      p.y = first ? (Math.random() * (H + hPx) - hPx)
                  : (-hPx - 20 - Math.random() * H * 0.12);
      p.vy = (H + 140) / ((5600 + Math.random() * 2400) / 1000);
      p.amp = 8 + Math.random() * 22;
      p.freq = 0.28 + Math.random() * 0.42;
      p.ph = Math.random() * 6.283;
      p.rot = (Math.random() - 0.5) * 0.5;
      p.rotV = (Math.random() - 0.5) * 0.5;
      p.a = 0.72 + Math.random() * 0.24;
      p.t = Math.random() * 6.283;
    }

    function makeParticles() {
      parts = [];
      var i, kind;
      for (i = 0; i < N; i++) {
        kind = Math.random() < 0.6 ? 'l' : 'c';
        var sp = kind === 'l' ? pick(lanterns) : pick(crescents);
        var p = { sp: sp, scale: (small ? 0.82 : 1) * (0.78 + Math.random() * 0.42) };
        reset(p, true);
        parts.push(p);
      }
      if (still) {
        /* a still accent: scattered in the top band and the side margins, never centred on text */
        parts.forEach(function (p, i) {
          p.x = (i % 2 ? W * (0.06 + Math.random() * 0.16) : W * (0.78 + Math.random() * 0.16));
          p.y = 40 + Math.random() * H * 0.55;
          p.a = 0.5 + Math.random() * 0.22;
          p.rot = (Math.random() - 0.5) * 0.4;
        });
      }
    }
    makeParticles();

    function draw(dt) {
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        var w = p.sp.w * p.scale, h = p.sp.h * p.scale;
        if (!still) {
          p.y += p.vy * dt;
          p.t += dt;
          /* recycle: a piece that leaves the bottom re-enters above the top, forever */
          if (p.y - h / 2 > H + 60) { reset(p, false); continue; }
        }
        var x = still ? p.x : p.x + Math.sin(p.t * p.freq * 6.283 + p.ph) * p.amp;
        var rot = still ? p.rot : p.rot + p.rotV * p.t + Math.sin(p.t * p.freq * 6.283 + p.ph) * 0.07;
        ctx.globalAlpha = p.a;
        ctx.translate(x, p.y);
        ctx.rotate(rot);
        ctx.drawImage(p.sp.cv, -w / 2, -h / 2, w, h);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      ctx.globalAlpha = 1;
    }

    function stop() {
      cancelAnimationFrame(raf);
      if (root.parentNode) root.parentNode.removeChild(root);
      window.__rkRajabCelebrationRunning = false;
    }

    function frame(now) {
      /* the window's end applies to a tab that was already open when it passed, too */
      if (Date.now() >= WIN.end) { stop(); return; }
      /* dt is clamped, so a stall or a tab coming back never teleports the pieces */
      if (!last) last = now;
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      draw(dt);
      raf = requestAnimationFrame(frame);
    }

    function onResize() {
      size();
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].x > W || parts[i].x < 0) parts[i].x = Math.random() * W;
      }
      if (still) draw(0);
    }

    document.body.appendChild(root);
    window.__rkRajabCelebrationRunning = true;

    if (still) {
      /* static: paint once and leave it. No animation loop, no CPU. */
      draw(0);
      setTimeout(stop, Math.max(0, WIN.end - Date.now()));
    } else {
      raf = requestAnimationFrame(frame);
    }

    var rz;
    window.addEventListener('resize', function () {
      clearTimeout(rz);
      rz = setTimeout(onResize, 180);
    }, { passive: true });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        cancelAnimationFrame(raf);
      } else if (!still) {
        /* resume from where the pieces are: dt starts fresh, so nothing jumps */
        last = 0;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(frame);
      }
    });
  }

  function startWhenReady() {
    if (document.hidden) {
      document.addEventListener('visibilitychange', function once() {
        document.removeEventListener('visibilitychange', once);
        if (!document.hidden) run();
      });
      return;
    }
    run();
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(startWhenReady, 900);
  } else {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(startWhenReady, 900); });
  }
})();
