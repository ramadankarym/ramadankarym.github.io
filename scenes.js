// Procedural Ramadan scene renderer. All drawing is deterministic in `t` (seconds)
// so the live preview and the recorded video show the same animation.
export const FORMATS = [
    { id: 'story', width: 1080, height: 1920 },
    { id: 'square', width: 1080, height: 1080 },
    { id: 'wide', width: 1920, height: 1080 },
];
// Deterministic PRNG so stars and particles are stable frame to frame.
function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
function makeStars(seed, count, maxY) {
    const rnd = mulberry32(seed);
    const stars = [];
    for (let i = 0; i < count; i++) {
        stars.push({ x: rnd(), y: rnd() * maxY, r: 0.6 + rnd() * 1.9, phase: rnd() * Math.PI * 2, speed: 0.6 + rnd() * 1.6 });
    }
    return stars;
}
function drawStars(ctx, W, H, t, stars) {
    ctx.save();
    for (const s of stars) {
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        ctx.globalAlpha = tw;
        ctx.fillStyle = '#fff7e0';
        ctx.beginPath();
        ctx.arc(s.x * W, s.y * H, s.r * (W / 1080), 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}
function drawCrescent(ctx, cx, cy, R, glow) {
    ctx.save();
    // soft halo
    const halo = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 2.4 * glow);
    halo.addColorStop(0, 'rgba(255, 205, 105, 0.28)');
    halo.addColorStop(0.5, 'rgba(255, 190, 90, 0.09)');
    halo.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 2.4 * glow, 0, Math.PI * 2);
    ctx.fill();
    // crescent sliver: outer disc minus offset bite disc, drawn as one path
    const bx = cx + R * 0.42, by = cy - R * 0.18, rb = R * 0.86;
    const d = Math.hypot(bx - cx, by - cy);
    const theta = Math.atan2(by - cy, bx - cx);
    const alpha = Math.acos(Math.min(1, (R * R + d * d - rb * rb) / (2 * R * d)));
    const a1 = theta + alpha, a2 = theta - alpha;
    const b1 = Math.atan2(cy + R * Math.sin(a2) - by, cx + R * Math.cos(a2) - bx);
    const b2 = Math.atan2(cy + R * Math.sin(a1) - by, cx + R * Math.cos(a1) - bx);
    const body = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
    body.addColorStop(0, '#ffe9ad');
    body.addColorStop(0.55, '#f6c860');
    body.addColorStop(1, '#d99a2b');
    ctx.fillStyle = body;
    ctx.shadowColor = 'rgba(255, 200, 100, 0.5)';
    ctx.shadowBlur = R * 0.3;
    ctx.beginPath();
    ctx.arc(cx, cy, R, a1, a2 + Math.PI * 2, false);
    ctx.arc(bx, by, rb, b1, b2, true);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}
// A stylized fanous (Ramadan lantern), swaying around its hanging point.
function drawLantern(ctx, x, yTop, len, s, sway, glowPulse) {
    ctx.save();
    ctx.translate(x, yTop);
    ctx.rotate(sway);
    // hanging string
    ctx.strokeStyle = 'rgba(230, 200, 140, 0.55)';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, len);
    ctx.stroke();
    ctx.translate(0, len);
    const w = 90 * s; // body half-width
    const h = 150 * s; // body height
    const capH = 34 * s;
    // warm halo behind the lantern
    const halo = ctx.createRadialGradient(0, h * 0.55, 4, 0, h * 0.55, w * 3.2);
    halo.addColorStop(0, `rgba(255, 176, 66, ${0.34 * glowPulse})`);
    halo.addColorStop(1, 'rgba(255, 176, 66, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, h * 0.55, w * 3.2, 0, Math.PI * 2);
    ctx.fill();
    // top cap (little dome + ring)
    ctx.fillStyle = '#8a5a1d';
    ctx.beginPath();
    ctx.arc(0, 0, 7 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-w * 0.62, capH);
    ctx.quadraticCurveTo(0, -capH * 1.3, w * 0.62, capH);
    ctx.closePath();
    ctx.fillStyle = '#a86e24';
    ctx.fill();
    // glass body: glowing trapezoid
    const glass = ctx.createLinearGradient(0, capH, 0, capH + h);
    glass.addColorStop(0, `rgba(255, 214, 120, ${0.92 * glowPulse})`);
    glass.addColorStop(0.5, `rgba(255, 166, 54, ${0.95 * glowPulse})`);
    glass.addColorStop(1, `rgba(214, 108, 24, ${0.92 * glowPulse})`);
    ctx.beginPath();
    ctx.moveTo(-w * 0.62, capH);
    ctx.lineTo(w * 0.62, capH);
    ctx.lineTo(w, capH + h);
    ctx.lineTo(-w, capH + h);
    ctx.closePath();
    ctx.fillStyle = glass;
    ctx.fill();
    // ribs
    ctx.strokeStyle = 'rgba(96, 48, 8, 0.55)';
    ctx.lineWidth = 3 * s;
    for (const fx of [-0.62, -0.2, 0.2, 0.62]) {
        ctx.beginPath();
        ctx.moveTo(w * fx, capH);
        ctx.lineTo(w * fx * 1.6, capH + h);
        ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-w * 0.62, capH);
    ctx.lineTo(w * 0.62, capH);
    ctx.moveTo(-w, capH + h);
    ctx.lineTo(w, capH + h);
    ctx.stroke();
    // bottom ring + finial
    ctx.fillStyle = '#8a5a1d';
    ctx.beginPath();
    ctx.moveTo(-w, capH + h);
    ctx.lineTo(w, capH + h);
    ctx.lineTo(w * 0.45, capH + h + 26 * s);
    ctx.lineTo(-w * 0.45, capH + h + 26 * s);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, capH + h + 38 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}
function drawMosque(ctx, W, H, baseY, color) {
    ctx.save();
    ctx.fillStyle = color;
    const u = W / 1080; // unit
    ctx.beginPath();
    ctx.rect(0, baseY, W, H - baseY);
    // main building
    ctx.rect(W * 0.30, baseY - 150 * u, W * 0.40, 150 * u);
    // main dome
    ctx.moveTo(W * 0.32, baseY - 150 * u);
    ctx.quadraticCurveTo(W * 0.5, baseY - 430 * u, W * 0.68, baseY - 150 * u);
    // dome finial
    ctx.rect(W * 0.5 - 4 * u, baseY - 320 * u, 8 * u, 30 * u);
    // side domes
    ctx.moveTo(W * 0.20, baseY - 100 * u);
    ctx.quadraticCurveTo(W * 0.27, baseY - 240 * u, W * 0.34, baseY - 100 * u);
    ctx.moveTo(W * 0.66, baseY - 100 * u);
    ctx.quadraticCurveTo(W * 0.73, baseY - 240 * u, W * 0.80, baseY - 100 * u);
    ctx.rect(W * 0.18, baseY - 100 * u, W * 0.18, 100 * u);
    ctx.rect(W * 0.64, baseY - 100 * u, W * 0.18, 100 * u);
    // minarets
    for (const mx of [W * 0.08, W * 0.88]) {
        ctx.rect(mx, baseY - 420 * u, 34 * u, 420 * u);
        ctx.rect(mx - 8 * u, baseY - 300 * u, 50 * u, 14 * u); // balcony
        ctx.moveTo(mx - 4 * u, baseY - 420 * u);
        ctx.quadraticCurveTo(mx + 17 * u, baseY - 520 * u, mx + 38 * u, baseY - 420 * u);
    }
    ctx.fill();
    // gold tip on the main dome finial
    ctx.fillStyle = 'rgba(255, 214, 130, 0.95)';
    ctx.beginPath();
    ctx.arc(W * 0.5, baseY - 327 * u, 8 * u, 0, Math.PI * 2);
    ctx.fill();
    // lit windows
    ctx.fillStyle = 'rgba(255, 190, 90, 0.85)';
    for (let i = 0; i < 5; i++) {
        const wx = W * 0.36 + i * W * 0.07;
        ctx.beginPath();
        ctx.moveTo(wx, baseY - 40 * u);
        ctx.lineTo(wx, baseY - 90 * u);
        ctx.quadraticCurveTo(wx + 14 * u, baseY - 118 * u, wx + 28 * u, baseY - 90 * u);
        ctx.lineTo(wx + 28 * u, baseY - 40 * u);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();
}
function makeParticles(seed, count) {
    const rnd = mulberry32(seed);
    const ps = [];
    for (let i = 0; i < count; i++) {
        ps.push({ x: rnd(), y0: rnd(), r: 1.5 + rnd() * 5, speed: 0.02 + rnd() * 0.05, phase: rnd() * Math.PI * 2, drift: 10 + rnd() * 30 });
    }
    return ps;
}
function drawParticles(ctx, W, H, t, ps, color) {
    ctx.save();
    for (const p of ps) {
        const yFrac = ((p.y0 - t * p.speed) % 1 + 1) % 1;
        const x = p.x * W + Math.sin(t * 0.7 + p.phase) * p.drift * (W / 1080);
        const fade = Math.sin(yFrac * Math.PI); // fade in/out over the journey
        ctx.globalAlpha = 0.55 * fade;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, yFrac * H, p.r * (W / 1080), 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}
// n-point star path (alternating outer/inner radius).
function starPath(ctx, cx, cy, rOut, rIn, n, rot) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
        const r = i % 2 === 0 ? rOut : rIn;
        const a = rot + (i * Math.PI) / n - Math.PI / 2;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.closePath();
}
// Pointed mihrab-style arch path.
function archPath(ctx, cx, baseY, w, h) {
    const topY = baseY - h;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, baseY);
    ctx.lineTo(cx - w / 2, topY + h * 0.45);
    ctx.quadraticCurveTo(cx - w / 2, topY + h * 0.06, cx, topY);
    ctx.quadraticCurveTo(cx + w / 2, topY + h * 0.06, cx + w / 2, topY + h * 0.45);
    ctx.lineTo(cx + w / 2, baseY);
    ctx.closePath();
}
// Slow-breathing lattice of gold 8-point stars.
function drawGeoLattice(ctx, W, H, t, alpha) {
    const u = Math.min(W, H) / 1080;
    const step = 150 * u;
    const pulse = 0.9 + 0.1 * Math.sin(t * 0.5);
    ctx.save();
    ctx.strokeStyle = `rgba(214, 178, 94, ${alpha})`;
    ctx.lineWidth = 1.3 * u;
    for (let y = step / 2; y < H + step; y += step) {
        for (let x = step / 2; x < W + step; x += step) {
            starPath(ctx, x, y, step * 0.44 * pulse, step * 0.18 * pulse, 8, Math.PI / 8);
            ctx.stroke();
        }
    }
    ctx.restore();
}
// Animated steam wisps above a cup.
function drawSteam(ctx, x, y, s, t, phase) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 240, 210, 0.4)';
    ctx.lineWidth = 3 * s;
    ctx.lineCap = 'round';
    for (let k = 0; k < 2; k++) {
        const ph = phase + k * 1.7;
        ctx.beginPath();
        for (let i = 0; i <= 12; i++) {
            const f = i / 12;
            const yy = y - f * 62 * s;
            const xx = x + (k - 0.5) * 9 * s + Math.sin(t * 1.5 + ph + f * 4) * 9 * s * f;
            if (i) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy);
        }
        ctx.globalAlpha = 0.4 + 0.25 * Math.sin(t * 1.2 + ph);
        ctx.stroke();
    }
    ctx.restore();
}
// Bowl of dates.
function drawDatesBowl(ctx, cx, cy, s) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#5a3a16';
    ctx.beginPath();
    ctx.moveTo(-70 * s, 0);
    ctx.quadraticCurveTo(0, 58 * s, 70 * s, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7a5020';
    ctx.beginPath();
    ctx.ellipse(0, 0, 70 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a1f0c';
    const rnd = mulberry32(99);
    for (let i = 0; i < 9; i++) {
        const dx = (rnd() - 0.5) * 100 * s;
        const dy = -4 * s - rnd() * 12 * s;
        ctx.beginPath();
        ctx.ellipse(dx, dy, 14 * s, 8 * s, rnd() * 0.8 - 0.4, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 190, 110, 0.25)';
    ctx.beginPath();
    ctx.ellipse(-20 * s, -10 * s, 8 * s, 4 * s, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}
// Small glowing drink cup with steam.
function drawCup(ctx, x, y, s, t, phase) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#6e451a';
    ctx.beginPath();
    ctx.moveTo(-22 * s, -30 * s);
    ctx.lineTo(22 * s, -30 * s);
    ctx.lineTo(16 * s, 0);
    ctx.lineTo(-16 * s, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 190, 90, 0.5)';
    ctx.fillRect(-19 * s, -22 * s, 38 * s, 8 * s);
    drawSteam(ctx, 0, -34 * s, s, t, phase);
    ctx.restore();
}
// Tall minaret silhouette with balconies and spire.
function drawMinaretSil(ctx, x, baseY, h, w, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.rect(x - w / 2, baseY - h, w, h);
    ctx.rect(x - w * 0.85, baseY - h * 0.62, w * 1.7, h * 0.035);
    ctx.rect(x - w * 0.8, baseY - h * 0.38, w * 1.6, h * 0.03);
    ctx.rect(x - w * 0.7, baseY - h * 1.08, w * 1.4, h * 0.09);
    ctx.moveTo(x - w * 0.7, baseY - h * 1.08);
    ctx.quadraticCurveTo(x, baseY - h * 1.16, x + w * 0.7, baseY - h * 1.08);
    ctx.rect(x - w * 0.05, baseY - h * 1.20, w * 0.10, h * 0.05);
    ctx.fill();
    // gold tip on the finial
    ctx.fillStyle = 'rgba(255, 214, 130, 0.95)';
    ctx.beginPath();
    ctx.arc(x, baseY - h * 1.205, w * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}
// Per-template static state (stars, particles) so we don't reseed per frame.
const CACHE = {};
function stateFor(key, seed) {
    if (!CACHE[key]) {
        CACHE[key] = { stars: makeStars(seed, 90, 0.75), particles: makeParticles(seed + 7, 42) };
    }
    return CACHE[key];
}
function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
function fitFontSize(ctx, txt, weight, family, maxWidth, maxSize, minSize) {
    // Largest font size at which `txt` fits `maxWidth`, never below `minSize`.
    let hi = Math.max(maxSize, minSize);
    ctx.font = `${weight} ${hi}px ${family}`;
    if (ctx.measureText(txt).width <= maxWidth) return hi;
    let lo = minSize;
    for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        ctx.font = `${weight} ${mid}px ${family}`;
        if (ctx.measureText(txt).width <= maxWidth) lo = mid; else hi = mid;
    }
    return Math.max(minSize, lo);
}

// Lay a line out on one row, or break it on the best word boundary into two
// balanced rows when that buys a meaningfully larger type size.
function layoutLine(ctx, txt, weight, family, maxW, cap, floor, comfort) {
    const single = fitFontSize(ctx, txt, weight, family, maxW, cap, floor);
    // the floor keeps type readable, but it must never push a line past the margins
    ctx.font = `${weight} ${single}px ${family}`;
    const overflows = ctx.measureText(txt).width > maxW + 0.5;
    // only break a line that is genuinely too small on this canvas, or does not fit
    const shouldWrap = overflows || single < comfort;
    const words = txt.split(/\s+/).filter(Boolean);
    if (words.length < 2) return { rows: [txt], size: overflows ? fitFontSize(ctx, txt, weight, family, maxW, cap, 1) : single };
    let best = null;
    for (let i = 1; i < words.length; i++) {
        const a = words.slice(0, i).join(' ');
        const b = words.slice(i).join(' ');
        const sa = fitFontSize(ctx, a, weight, family, maxW, cap, 1);
        const sb = fitFontSize(ctx, b, weight, family, maxW, cap, 1);
        const size = Math.min(sa, sb);
        if (!best || size > best.size) best = { rows: [a, b], size };
    }
    if (overflows && best) return best;
    if (shouldWrap && best && best.size > single * 1.14) return best;
    return { rows: [txt], size: single };
}

// The brand name is set as the mark itself: the first word on top at full size and the
// second under it at 80% of it, both centred on each other, instead of one long line.
function layoutWordmark(ctx, words, family, maxWidth, maxSize, minSize) {
    const SCALE = [1, 0.8];
    const probe = 100;
    ctx.font = `400 ${probe}px ${family}`;
    const widest = Math.max(...words.map((w, i) => ctx.measureText(w).width * (SCALE[i] || 1)));
    const at = (size) => widest * size / probe;
    const rows = (size) => words.map((w, i) => size * (SCALE[i] || 1));
    let hi = Math.max(maxSize, minSize);
    if (at(hi) <= maxWidth) return { rows: words, size: hi, rowSizes: rows(hi) };
    let lo = minSize;
    for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (at(mid) <= maxWidth) lo = mid; else hi = mid;
    }
    const size = Math.max(minSize, lo);
    return { rows: words, size, rowSizes: rows(size) };
}

// ---------- text ink ----------
// One colour for the whole greeting: white or gold. Every choice is checked against
// the light behind the words, and a choice that would disappear on that light is swapped for
// the readable shade of the same family, so no card is ever left with unreadable type.
const INK_FAMILIES = {
    white: { hero: [255, 253, 247], body: [255, 250, 238], quiet: [255, 245, 220] },
    gold: { hero: [246, 200, 96], body: [255, 226, 160], quiet: [255, 212, 135] },
};

function relLum(rgb) {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
}

function contrastRatio(a, b) {
    const hi = Math.max(a, b) + 0.05, lo = Math.min(a, b) + 0.05;
    return hi / lo;
}

// Average lightness of the artwork behind the type (0 = black, 1 = white), read from a
// 24x12 downsample of the band the words sit in.
function backdropLuma(ctx, W, top, height) {
    try {
        const c = document.createElement('canvas');
        c.width = 24; c.height = 12;
        const g = c.getContext('2d');
        g.drawImage(ctx.canvas, 0, Math.max(0, Math.round(top)), W, Math.max(1, Math.round(height)), 0, 0, 24, 12);
        const d = g.getImageData(0, 0, 24, 12).data;
        let sum = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) { sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; n++; }
        return n ? sum / n : 0.18;
    } catch (e) { return 0.18; }
}

// Returns null when no ink was asked for, so every existing call keeps its own palette.
// The chosen colour is kept; behind it the soft band thickens just enough to reach a 4.5:1
// contrast, so the words never disappear into the artwork.
function inkPalette(choice, bg) {
    if (!choice) return null;
    const name = ['white', 'gold'].indexOf(choice) >= 0 ? choice : 'gold';
    const fam = INK_FAMILIES[name];
    const heroLum = relLum(fam.hero);
    let alpha = 0;
    if (contrastRatio(heroLum, bg) < 4.5) {
        const target = (heroLum + 0.05) / 4.5 - 0.05;
        alpha = Math.abs(0.02 - bg) < 0.02 ? 0.9 : (target - bg) / (0.02 - bg);
    }
    const rgb = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
    return {
        key: name,
        hero: rgb(fam.hero, 1),
        body: rgb(fam.body, 0.97),
        quiet: rgb(fam.quiet, 0.9),
        glow: 'rgba(0, 0, 0, 0.45)',
        glowStrong: 'rgba(0, 0, 0, 0.55)',
        band: '3, 10, 8',
        bandAlpha: Math.max(0, Math.min(0.9, alpha)),
    };
}

// One shared type system for every template:
//   line 1  900 weight, fills the safe width (or breaks to two balanced rows)
//   line 2  700 weight, up to 0.82x line 1 so it always reads at phone size
//   name    500 weight, up to 0.40x line 1
// templates whose artwork owns the middle of the frame, so the type stays where it was tuned
let currentTemplate = '';
// The band of the frame each template's artwork leaves clear, as fractions of the
// frame height: [top, bottom]. The greeting text is centred inside that band, so
// every drawing keeps its own breathing room and there is no per-template offset
// maths to redo. A new template adds one line here; anything not listed falls back
// to DEFAULT_SAFE_ZONE.
export const SAFE_ZONES = {
    night: [0.18, 0.60],       // houses and the drummer sit on the bottom fifth
    lanterns: [0.44, 0.78],    // the patterned wall covers the whole frame
    crescent: [0.18, 0.60],    // lit horizon band along the bottom
    mosque: [0.18, 0.55],      // dome and minarets reach up to .58
    fanous: [0.38, 0.90],      // lanterns hang in the top third
    calligraphy: [0.44, 0.78], // the panel sits over the dotted arch, as before
    iftar: [0.18, 0.60],       // cannon and table across the bottom
    geo: [0.60, 0.92],         // mandala in the middle
    dawn: [0.18, 0.68],        // low mosque silhouette
    quran: [0.18, 0.58],       // open book and light rays
    suhoor: [0.18, 0.38],      // window and table leave the top free
    clock: [0.52, 0.92],       // clock face sits in the upper middle
    taraweeh: [0.44, 0.78],    // arch fills the frame
    misbaha: [0.50, 0.92],     // bead arc in the middle
    zeina: [0.33, 0.58],       // lanterns above, city below
    gate: [0.62, 0.92],        // gate and ground in the top two thirds
    qadr: [0.18, 0.58],        // minaret skyline along the bottom
    najma: [0.60, 0.92],       // star motif in the middle
    qandeel: [0.40, 0.92],     // hanging lamps in the top third
    sajjada: [0.18, 0.43],     // prayer rug fills the lower half
    mabkhara: [0.18, 0.58],    // burner and smoke in the lower half
    pyramids: [0.18, 0.64],    // pyramids on the bottom third
    daymosque: [0.68, 0.94],   // bright mosque fills the middle
    windows: [0.66, 0.92],     // arched windows fill the middle
    door: [0.16, 0.48],        // iftar table below, arch above
    minaret: [0.18, 0.58],     // minarets along the bottom
    dome: [0.18, 0.58],        // dome along the bottom
    tanoura: [0.44, 0.78],     // dancer fills the frame
    canopy: [0.44, 0.78],      // lanterns fill the frame
    medallion: [0.70, 0.92],   // medallion in the upper middle
};
const DEFAULT_SAFE_ZONE = [0.18, 0.78];

export function drawTextBlock(ctx, W, H, cy, t, text, accent, zoneIn, zoneAlt, opts) {
    opts = opts || {};
    // square and wide canvases scale the art by height, so some templates need a different free zone
    let zone = (zoneAlt && W / H > 0.7) ? zoneAlt : zoneIn;
    // Placement ب (approved): in the portrait greeting video the type sits in the
    // middle of the frame with the artwork above and below it, instead of hugging
    // whichever edge its template was tuned for. Three templates keep their own
    // placement because their artwork fills the middle of the frame (the iftar
    // table, the tanoura dancer, the gate lantern), and square/wide keep theirs.
    // portrait: every template declares the band its artwork leaves clear and the
    // block centres itself in it, so no template needs its own offset
    if (H > W) {
        const z = SAFE_ZONES[currentTemplate] || DEFAULT_SAFE_ZONE;
        zone = [z[0], z[1]];
        cy = (z[0] + z[1]) / 2 * H;
    }
    const u = W / 1080;
    const appear = easeOutCubic(Math.min(1, t / 1.4));
    const breathe = 1 + 0.012 * Math.sin(t * 1.1);
    const family = text.font;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = text.dir;

    const margin = Math.max(42 * u, W * 0.065);
    const maxW = W - margin * 2;
    const hasPhotoEarly = !!(text.photo && text.photo.width);
    const cap1 = hasPhotoEarly ? Math.min(H * 0.125, 240 * u) : Math.min(H * 0.15, 290 * u);
    const floor1 = Math.max(26 * u, W * 0.03);
    const clean = (v) => (v || '').trim();
    const opener = clean(text.opener);
    const line1 = clean(text.line1);
    const brandTitle = /^(رمضان كريم|Ramadan Kareem)$/i.test(line1);
    const titleFamily = brandTitle ? `Lalezar, ${family}` : family;
    const wmWords = brandTitle ? line1.split(/\s+/).filter(Boolean) : null;
    const line2 = clean(text.line2);
    const closing = clean(text.closing);
    // أي حقل ناقص في الكائن ما يطبعش «undefined» جوه كارت التهنئة
    const nameLine = `${text.namePrefix || ''}${text.name || ''}`.trim();
    const extra = !!(opener || closing);
    const comfort = Math.min(W, H) * 0.085;

    // Five-level hierarchy, every level its own size:
    //   title 1.00 > description <=.82/.70 > closing wish <=.54 > opener <=.46 > signature <=.38
    const SZ = text.sizes || {};
    const sc = (k) => (SZ[k] > 0 ? SZ[k] : 1);
    const main = line1 ? (wmWords && wmWords.length === 2
        ? layoutWordmark(ctx, wmWords, titleFamily, maxW, cap1 * sc('line1'), floor1 * Math.min(1, sc('line1')))
        : layoutLine(ctx, line1, brandTitle ? 400 : 900, titleFamily, maxW, cap1 * sc('line1'), floor1 * Math.min(1, sc('line1')), comfort))
        : { rows: [], size: cap1 * 0.8 };
    let size1 = main.size;
    const base1 = size1 / sc('line1');
    const items = [];
    const add = (key, txt, weight, cap, min, cmf, gap) => {
        if (!txt) return;
        const L = layoutLine(ctx, txt, weight, family, maxW, cap, min, cmf);
        items.push({ key, rows: L.rows, size: L.size, gap });
    };
    if (opener) add('opener', opener, 600, base1 * 0.46 * sc('opener'), base1 * 0.30 * Math.min(1, sc('opener')), comfort * 0.6, 1.30);
    if (line1) items.push({ key: 'line1', rows: main.rows, size: size1, gap: 1.35, rowSizes: main.rowSizes });
    // the rule that sits between the title and this line needs a little more air than the
    // plain stack did, so the diamond never touches the letters above or below it
    if (line2) add('line2', line2, 700, base1 * (extra ? 0.70 : 0.82) * sc('line2'), base1 * 0.46 * Math.min(1, sc('line2')), comfort * 0.8, (hasPhotoEarly || opts.noOrn) ? 1.42 : 2.05);
    if (closing) add('closing', closing, 600, base1 * 0.54 * sc('closing'), base1 * 0.34 * Math.min(1, sc('closing')), comfort * 0.65, 1.5);
    if (nameLine) {
        const L = layoutLine(ctx, nameLine, 500, family, maxW, base1 * 0.38 * sc('name'), 1, comfort * 0.5);
        items.push({ key: 'name', rows: L.rows, size: L.size, gap: 1.55 });
    }
    // keep levels strictly ordered even when a long line had to shrink
    const by = (k) => items.find((i) => i.key === k);
    const ord = ['line1', 'line2', 'closing', 'opener', 'name'].map(by).filter(Boolean);
    for (let i = 1; i < ord.length; i++) {
        const lim = ord[i - 1].size * 0.80 * Math.max(1, sc(ord[i].key) / sc(ord[i - 1].key));
        if (ord[i].size > lim) ord[i].size = lim;
    }
    if (by('opener') && by('name') && by('name').size > by('opener').size * 0.9) by('name').size = by('opener').size * 0.9;

    if (!items.length) { ctx.restore(); return; }
    // rows are usually one size, but the brand mark sets its second word smaller, so every
    // vertical measure goes through these helpers instead of assuming one row size
    const rowSize = (it, i) => (it.rowSizes ? it.rowSizes[i] : it.size);
    const pitchOf = (it, i) => (it.rowSizes ? it.rowSizes[i] * 0.80 : it.size * 1.30);
    const rowOffsets = (it) => {
        const o = [0];
        for (let i = 1; i < it.rows.length; i++) o.push(o[i - 1] + pitchOf(it, i - 1));
        return o;
    };
    const bottomOf = (it) => {
        const o = rowOffsets(it);
        return o[o.length - 1] + rowSize(it, it.rows.length - 1) * 0.5;
    };
    const blockExtent = () => {
        let y = 0; const centers = []; let prev = null;
        items.forEach((it) => {
            if (prev) y += (prev.size + it.size) / 2 * it.gap - (prev.rows.length - 1) * 0 ;
            // distance from previous item's last row to this item's first row
            centers.push(y);
            y += rowOffsets(it)[it.rows.length - 1];
            prev = it;
        });
        const first = items[0], last = items[items.length - 1];
        return { centers, top: -first.size / 2, bottom: y + rowSize(last, last.rows.length - 1) / 2 };
    };
    // keep the whole block inside the canvas height (matters on 16:9 and with all 5 fields)
    let ext = blockExtent();
    // each template passes the art-free zone it wants the text to live in
    const zoneH = zone ? (zone[1] - zone[0]) * H : H * 0.80;
    // optional photo: reserved as part of the block, so it never lands on the art or the type
    const hasPhoto = !!(text.photo && text.photo.width);
    const photoD = hasPhoto ? Math.min(W * 0.34, zoneH * (W / H > 1.4 ? 0.2 : 0.30), 360 * u) : 0;
    const gapP = hasPhoto ? photoD * 0.16 : 0;
    const reserved = photoD + gapP;
    const maxBlock = Math.min(H * 0.80, zoneH) - reserved;
    let crowded = false;
    if (ext.bottom - ext.top > maxBlock) {
        // never shrink below 52% so the type stays readable; any overflow past the zone gets a stronger band
        // the stacked brand mark is taller than one line of the same size, so a card titled
        // with it may have to shrink a little further before it sits inside its own zone
        const f = Math.max(brandTitle ? 0.40 : 0.52, maxBlock / (ext.bottom - ext.top));
        crowded = f > maxBlock / (ext.bottom - ext.top) + 1e-6;
        items.forEach((it) => { it.size *= f; if (it.rowSizes) it.rowSizes = it.rowSizes.map((s) => s * f); });
        ext = blockExtent();
    }
    const spanTop = ext.top, spanBottom = ext.bottom;
    const groupTop = spanTop - reserved;
    let shift = cy - (groupTop + spanBottom) / 2;
    const edge = H * 0.04;
    const zTop = zone ? Math.max(edge, zone[0] * H) : edge;
    const zBot = zone ? Math.min(H - edge, zone[1] * H) : H - edge;
    if (groupTop + shift < zTop) shift = zTop - groupTop;
    if (spanBottom + shift > zBot) shift = zBot - spanBottom;
    if (groupTop + shift < edge) shift = edge - groupTop;
    if (spanBottom + shift > H - edge) shift = H - edge - spanBottom;
    // a band narrower than the block still has to keep the type off the drawing, so the
    // block hangs from the bottom of the band instead of being centred in it
    const shallow = (spanBottom - spanTop + reserved) > (zBot - zTop) + 1e-6;
    if (shallow) {
        shift = zBot - spanBottom;
        if (groupTop + shift < edge) shift = edge - groupTop;
    }
    window.__rkdbg = { tpl: currentTemplate, top: spanTop + shift, bottom: spanBottom + shift, zone, shallow, H };
    const blockH = spanBottom - spanTop;
    const top = spanTop + shift;
    const rise = (1 - appear) * 60 * u;
    const size1f = (by('line1') || items[0]).size;

    const bandCy = (top - reserved + spanBottom + shift) / 2;
    const bandH = Math.max((blockH + reserved) * 1.4, size1f * 2.4);
    const ink = inkPalette(text.ink, backdropLuma(ctx, W, bandCy - bandH / 2, bandH));

    // soft full-width band behind the type so it keeps contrast on busy artwork
    if (opts.panel) {
        const pTop = top - reserved - 26 * u, pBot = spanBottom + shift + 26 * u;
        const pw = Math.min(W - margin * 0.9, W * 0.9), px = (W - pw) / 2, rr = 34 * u;
        ctx.save();
        ctx.globalAlpha = appear;
        ctx.beginPath();
        ctx.moveTo(px + rr, pTop); ctx.arcTo(px + pw, pTop, px + pw, pBot, rr); ctx.arcTo(px + pw, pBot, px, pBot, rr);
        ctx.arcTo(px, pBot, px, pTop, rr); ctx.arcTo(px, pTop, px + pw, pTop, rr); ctx.closePath();
        ctx.fillStyle = 'rgba(4, 10, 14, 0.62)'; ctx.fill();
        ctx.lineWidth = Math.max(1.5, 2 * u); ctx.strokeStyle = 'rgba(255, 226, 160, 0.35)'; ctx.stroke();
        ctx.restore();
    }
    const bandRgb = ink ? ink.band : '3, 10, 8';
    const bandBase = crowded ? 0.62 : 0.34;
    const bandMid = Math.max(bandBase, ink ? ink.bandAlpha : 0);
    const band = ctx.createLinearGradient(0, bandCy - bandH / 2, 0, bandCy + bandH / 2);
    band.addColorStop(0, `rgba(${bandRgb}, 0)`);
    band.addColorStop(0.5, `rgba(${bandRgb}, ${bandMid})`);
    band.addColorStop(1, `rgba(${bandRgb}, 0)`);
    ctx.globalAlpha = appear;
    ctx.fillStyle = band;
    ctx.fillRect(0, bandCy - bandH / 2, W, bandH);

    // optional personal photo: thin light frame, sits in the free zone above the type
    if (hasPhoto) {
        const appearP = easeOutCubic(Math.max(0, Math.min(1, (t - 0.15) / 1.2)));
        const r = photoD / 2;
        const py = top - gapP - r;
        ctx.globalAlpha = appearP;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
        ctx.shadowBlur = 22 * u;
        ctx.beginPath(); ctx.arc(W / 2, py, r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(3, 10, 8, 0.5)'; ctx.fill();
        ctx.shadowBlur = 0;
        ctx.save();
        ctx.beginPath(); ctx.arc(W / 2, py, r, 0, Math.PI * 2); ctx.clip();
        const img = text.photo;
        const ir = Math.max((r * 2) / img.width, (r * 2) / img.height);
        const dw = img.width * ir, dh = img.height * ir;
        ctx.drawImage(img, W / 2 - dw / 2, py - dh / 2, dw, dh);
        ctx.restore();
        ctx.lineWidth = Math.max(2, 3 * u);
        ctx.strokeStyle = 'rgba(255, 246, 224, 0.92)';
        ctx.beginPath(); ctx.arc(W / 2, py, r, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = Math.max(1, 1.5 * u);
        ctx.strokeStyle = 'rgba(255, 246, 224, 0.4)';
        ctx.beginPath(); ctx.arc(W / 2, py, r + 11 * u, 0, Math.PI * 2); ctx.stroke();
    }

    // One ornament rule, set in the gap between the greeting title and the line under it.
    // No rule above or below the block: the words carry the frame on their own.
    if (!hasPhoto && !opts.noOrn) {
        const iTitle = items.findIndex((it) => it.key === 'line1');
        let iNext = -1;
        for (let i = iTitle + 1; iTitle >= 0 && i < items.length; i++) { iNext = i; break; }
        if (iTitle >= 0 && iNext > iTitle) {
            const a = items[iTitle], b = items[iNext];
            const aBottom = ext.centers[iTitle] + bottomOf(a);
            const bTop = ext.centers[iNext] - b.size * 0.5;
            const oy = (aBottom + bTop) / 2 + shift;
            const ow = Math.min(W * 0.22, 180 * u);
            ctx.save();
            ctx.globalAlpha = appear * 0.85;
            ctx.strokeStyle = 'rgba(255, 226, 160, 0.8)'; ctx.fillStyle = 'rgba(255, 226, 160, 0.9)';
            ctx.lineWidth = Math.max(1.5, 2 * u); ctx.shadowBlur = 0;
            ctx.beginPath(); ctx.moveTo(W / 2 - ow, oy); ctx.lineTo(W / 2 - 16 * u, oy); ctx.moveTo(W / 2 + 16 * u, oy); ctx.lineTo(W / 2 + ow, oy); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(W / 2, oy - 9 * u); ctx.lineTo(W / 2 + 9 * u, oy); ctx.lineTo(W / 2, oy + 9 * u); ctx.lineTo(W / 2 - 9 * u, oy); ctx.closePath(); ctx.fill();
            ctx.restore();
        }
    }

    const style = ink ? {
        opener:  { w: 600, delay: 0.10, rise: 0.8, fill: ink.body, sh: ink.glow, blur: 18 },
        line1:   { w: 900, delay: 0.00, rise: 1.0, fill: ink.hero, sh: ink.glowStrong, blur: 34 },
        line2:   { w: 700, delay: 0.45, rise: 0.6, fill: ink.body, sh: ink.glow, blur: 14 },
        closing: { w: 600, delay: 0.70, rise: 0.5, fill: ink.body, sh: ink.glow, blur: 12 },
        name:    { w: 500, delay: 0.95, rise: 0.4, fill: ink.quiet, sh: ink.glow, blur: 12 },
    } : {
        opener:  { w: 600, delay: 0.10, rise: 0.8, fill: 'rgba(255, 226, 160, 0.92)', sh: 'rgba(255, 190, 90, 0.35)', blur: 18 },
        line1:   { w: 900, delay: 0.00, rise: 1.0, fill: accent, sh: 'rgba(255, 190, 90, 0.55)', blur: 34 },
        line2:   { w: 700, delay: 0.45, rise: 0.6, fill: 'rgba(255, 246, 224, 0.96)', sh: 'rgba(0, 0, 0, 0.45)', blur: 14 },
        closing: { w: 600, delay: 0.70, rise: 0.5, fill: 'rgba(255, 212, 135, 0.97)', sh: 'rgba(0, 0, 0, 0.45)', blur: 12 },
        name:    { w: 500, delay: 0.95, rise: 0.4, fill: 'rgba(255, 246, 224, 0.84)', sh: 'rgba(0, 0, 0, 0.4)', blur: 12 },
    };
    items.forEach((it, idx) => {
        const st = style[it.key];
        const ap = easeOutCubic(Math.max(0, Math.min(1, (t - st.delay) / 1.4)));
        ctx.globalAlpha = it.key === 'line1' ? appear : ap;
        const isWordmark = brandTitle && it.key === 'line1';
        const offs = rowOffsets(it);
        ctx.shadowColor = st.sh;
        ctx.shadowBlur = st.blur * u;
        ctx.fillStyle = st.fill;
        it.rows.forEach((row, i) => {
            const size = rowSize(it, i) * (it.key === 'line1' ? breathe : 1);
            ctx.font = `${isWordmark ? 400 : st.w} ${size}px ${isWordmark ? titleFamily : family}`;
            ctx.fillText(row, W / 2, ext.centers[idx] + offs[i] + shift + rise * st.rise);
        });
    });
    ctx.restore();
}
// ---------------------------------------------------------------------------
// New Egyptian-Islamic template set (Nov 2026). Keys are unchanged so tool.js
// state and links keep working; names were updated in tool.js STR.templates.
// ---------------------------------------------------------------------------

// Dark radial scrim so text stays readable over busy art.
function drawScrim(ctx, W, cy, r) {
    const g = ctx.createRadialGradient(W / 2, cy, r * 0.1, W / 2, cy, r);
    g.addColorStop(0, 'rgba(2, 8, 10, 0.52)');
    g.addColorStop(0.7, 'rgba(2, 8, 10, 0.30)');
    g.addColorStop(1, 'rgba(2, 8, 10, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(W / 2, cy, r, 0, Math.PI * 2);
    ctx.fill();
}
// Classic Egyptian fanous: crowned hexagonal glass body, pierced caps, finial.
function drawFanousEgy(ctx, x, yTop, len, s, sway, glowPulse, t) {
    ctx.save();
    ctx.translate(x, yTop);
    ctx.rotate(sway);
    ctx.strokeStyle = 'rgba(230, 200, 140, 0.55)';
    ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, len); ctx.stroke();
    ctx.translate(0, len);
    const w = 74 * s;       // body half-width
    const glassH = 130 * s; // glass height
    const crownH = 46 * s;
    // halo
    const halo = ctx.createRadialGradient(0, crownH + glassH * 0.5, 4, 0, crownH + glassH * 0.5, w * 3.4);
    halo.addColorStop(0, `rgba(255, 176, 66, ${0.36 * glowPulse})`);
    halo.addColorStop(1, 'rgba(255, 176, 66, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(0, crownH + glassH * 0.5, w * 3.4, 0, Math.PI * 2); ctx.fill();
    // ring + crown (conical cap) + tiny crescent finial
    ctx.fillStyle = '#7c4f16';
    ctx.beginPath(); ctx.arc(0, 0, 6 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-w * 0.92, crownH);
    ctx.lineTo(0, -crownH * 0.35);
    ctx.lineTo(w * 0.92, crownH);
    ctx.closePath();
    ctx.fillStyle = '#a86e24'; ctx.fill();
    // crescent finial on the crown
    ctx.save();
    ctx.translate(0, -crownH * 0.62);
    ctx.fillStyle = '#f6c860';
    ctx.beginPath(); ctx.arc(0, 0, 9 * s, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(3.6 * s, -2 * s, 7.6 * s, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // neck band with pierced holes
    ctx.fillStyle = '#8a5a1d';
    ctx.fillRect(-w * 0.92, crownH - 6 * s, w * 1.84, 12 * s);
    ctx.fillStyle = 'rgba(20, 10, 4, 0.8)';
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.arc(i * w * 0.24, crownH, 2.6 * s, 0, Math.PI * 2); ctx.fill(); }
    // glass body: hexagonal (two trapezoids)
    const gy = crownH + 6 * s;
    const glass = ctx.createLinearGradient(0, gy, 0, gy + glassH);
    glass.addColorStop(0, `rgba(255, 216, 128, ${0.94 * glowPulse})`);
    glass.addColorStop(0.5, `rgba(255, 166, 54, ${0.96 * glowPulse})`);
    glass.addColorStop(1, `rgba(206, 100, 22, ${0.94 * glowPulse})`);
    ctx.beginPath();
    ctx.moveTo(-w * 0.62, gy);
    ctx.lineTo(w * 0.62, gy);
    ctx.lineTo(w, gy + glassH * 0.5);
    ctx.lineTo(w * 0.62, gy + glassH);
    ctx.lineTo(-w * 0.62, gy + glassH);
    ctx.lineTo(-w, gy + glassH * 0.5);
    ctx.closePath();
    ctx.fillStyle = glass; ctx.fill();
    // glass ribs
    ctx.strokeStyle = 'rgba(96, 48, 8, 0.6)';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(-w * 0.62, gy); ctx.lineTo(-w, gy + glassH * 0.5); ctx.lineTo(-w * 0.62, gy + glassH);
    ctx.moveTo(w * 0.62, gy); ctx.lineTo(w, gy + glassH * 0.5); ctx.lineTo(w * 0.62, gy + glassH);
    ctx.moveTo(0, gy); ctx.lineTo(0, gy + glassH);
    ctx.stroke();
    // base cap + finial
    ctx.fillStyle = '#8a5a1d';
    ctx.beginPath();
    ctx.moveTo(-w * 0.62, gy + glassH);
    ctx.lineTo(w * 0.62, gy + glassH);
    ctx.lineTo(w * 0.30, gy + glassH + 30 * s);
    ctx.lineTo(-w * 0.30, gy + glassH + 30 * s);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(0, gy + glassH + 42 * s, 6 * s, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
}
// Ottoman pencil minaret (Citadel style).
function drawPencilMinaret(ctx, x, baseY, h, w, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.rect(x - w / 2, baseY - h, w, h);
    // two balcony rings
    ctx.rect(x - w * 0.95, baseY - h * 0.66, w * 1.9, h * 0.035);
    ctx.rect(x - w * 0.85, baseY - h * 0.44, w * 1.7, h * 0.032);
    // conical cap
    ctx.moveTo(x - w * 0.55, baseY - h);
    ctx.lineTo(x, baseY - h * 1.22);
    ctx.lineTo(x + w * 0.55, baseY - h);
    ctx.fill();
    ctx.restore();
}
// Muhammad Ali (Citadel) mosque: grand dome on a tall drum, flanking semi-domes,
// corner pavilions, an arcaded prayer hall and two pencil minarets above the citadel wall.
// Drawn in a 1000 x 680 unit box; s converts units to pixels.
function drawCitadel(ctx, W, H, baseY, color, s) {
    const g = ctx;
    const warm = 'rgba(255, 214, 150, 0.6)';
    const lit = 'rgba(255, 190, 95, 0.38)';
    const gold = 'rgba(255, 224, 150, 0.95)';
    g.save();
    g.translate(W / 2, baseY);
    g.scale(s, s);
    g.fillStyle = color;
    g.strokeStyle = color;

    // ---- citadel rampart with crenellations and two round towers
    g.beginPath();
    g.rect(-470, -42, 940, 42);
    for (let x = -466; x < 466; x += 38) g.rect(x, -54, 20, 12);
    g.fill();
    for (const tx of [-415, 415]) {
        g.beginPath();
        g.rect(tx - 38, -104, 76, 104);
        g.fill();
        g.beginPath();
        g.moveTo(tx - 46, -104);
        g.bezierCurveTo(tx - 45, -140, tx - 24, -152, tx, -153);
        g.bezierCurveTo(tx + 24, -152, tx + 45, -140, tx + 46, -104);
        g.closePath(); g.fill();
    }

    // ---- prayer hall, two storeys
    g.beginPath();
    g.rect(-270, -290, 540, 248);
    g.fill();

    // ---- semi-domes flanking the drum
    for (const cxd of [-160, 160]) {
        const half = () => {
            g.beginPath();
            g.moveTo(cxd - 128, -290);
            g.bezierCurveTo(cxd - 126, -352, cxd - 68, -390, cxd, -392);
            g.bezierCurveTo(cxd + 68, -390, cxd + 126, -352, cxd + 128, -290);
            g.closePath();
        };
        half(); g.fill();
        g.strokeStyle = warm; g.lineWidth = 2.2; half(); g.stroke();
    }
    // small roof domes between the semi-domes and the corner pavilions
    for (const cxd of [-248, 248]) {
        const cap = () => {
            g.beginPath();
            g.moveTo(cxd - 46, -290);
            g.bezierCurveTo(cxd - 45, -322, cxd - 25, -334, cxd, -335);
            g.bezierCurveTo(cxd + 25, -334, cxd + 45, -322, cxd + 46, -290);
            g.closePath();
        };
        cap(); g.fill();
        g.strokeStyle = warm; g.lineWidth = 1.8; cap(); g.stroke();
    }
    g.strokeStyle = color;

    // ---- corner pavilions
    for (const px of [-270, 270]) {
        g.beginPath();
        g.rect(px - 42, -304, 84, 262);
        g.fill();
        const cap = () => {
            g.beginPath();
            g.moveTo(px - 50, -304);
            g.bezierCurveTo(px - 48, -346, px - 25, -358, px, -359);
            g.bezierCurveTo(px + 25, -358, px + 48, -346, px + 50, -304);
            g.closePath();
        };
        cap(); g.fill();
        g.strokeStyle = warm; g.lineWidth = 2; cap(); g.stroke();
        g.strokeStyle = color;
        g.beginPath(); g.rect(px - 2, -380, 4, 22); g.fill();
    }

    // ---- drum under the grand dome
    g.beginPath();
    g.rect(-118, -392, 236, 102);
    g.fill();
    g.fillStyle = lit;
    for (let i = -5; i <= 5; i++) {
        const wx = i * 21;
        g.beginPath();
        g.moveTo(wx - 5, -308);
        g.lineTo(wx - 5, -340);
        g.quadraticCurveTo(wx, -351, wx + 5, -340);
        g.lineTo(wx + 5, -308);
        g.closePath(); g.fill();
    }
    g.fillStyle = color;

    // ---- grand dome (Ottoman profile, slight point)
    const domePath = () => {
        g.beginPath();
        g.moveTo(-138, -392);
        g.bezierCurveTo(-136, -478, -74, -530, 0, -534);
        g.bezierCurveTo(74, -530, 136, -478, 138, -392);
        g.closePath();
    };
    domePath(); g.fill();
    g.strokeStyle = warm; g.lineWidth = 2.6; domePath(); g.stroke();
    g.fillStyle = color;
    g.beginPath(); g.rect(-3, -552, 6, 20); g.fill();
    g.fillStyle = gold;
    g.beginPath(); g.arc(0, -556, 5.5, 0, Math.PI * 2); g.fill();

    // ---- two pencil minarets rising from the hall corners
    for (const mx of [-300, 300]) {
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(mx - 14, -290);
        g.lineTo(mx - 8, -566);
        g.lineTo(mx + 8, -566);
        g.lineTo(mx + 14, -290);
        g.closePath(); g.fill();
        for (const by of [-352, -470]) {
            g.beginPath();
            g.rect(mx - 21, by, 42, 10);
            g.rect(mx - 14, by - 7, 28, 7);
            g.fill();
        }
        g.beginPath();
        g.moveTo(mx - 19, -566);
        g.lineTo(mx, -654);
        g.lineTo(mx + 19, -566);
        g.closePath(); g.fill();
        g.strokeStyle = warm; g.lineWidth = 2;
        g.beginPath(); g.moveTo(mx - 19, -566); g.lineTo(mx, -654); g.lineTo(mx + 19, -566); g.stroke();
        g.fillStyle = gold;
        g.beginPath(); g.arc(mx, -660, 5, 0, Math.PI * 2); g.fill();
    }

    // ---- arcade and window rows, warm lit
    g.fillStyle = lit;
    for (let i = -2; i <= 2; i++) {
        const ax = i * 96;
        g.beginPath();
        g.moveTo(ax - 22, -42);
        g.lineTo(ax - 22, -96);
        g.quadraticCurveTo(ax - 19, -124, ax, -132);
        g.quadraticCurveTo(ax + 19, -124, ax + 22, -96);
        g.lineTo(ax + 22, -42);
        g.closePath(); g.fill();
    }
    for (const rowY of [-176, -244]) {
        for (let i = -5; i <= 5; i++) {
            const wx = i * 44;
            if (Math.abs(wx) > 236) continue;
            g.beginPath();
            g.moveTo(wx - 8, rowY + 30);
            g.lineTo(wx - 8, rowY + 10);
            g.quadraticCurveTo(wx, rowY - 1, wx + 8, rowY + 10);
            g.lineTo(wx + 8, rowY + 30);
            g.closePath(); g.fill();
        }
    }
    g.restore();
}

// Old Cairo house block with a mashrabiya bay and lit windows.
function drawHouse(ctx, x, baseY, w, h, color, litSeed, t) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.fillRect(x, baseY - h, w, h);
    // cornice
    ctx.fillRect(x - w * 0.04, baseY - h, w * 1.08, h * 0.05);
    // mashrabiya bay window (protruding lattice box)
    const bw = w * 0.42, bh = h * 0.30;
    const bx = x + w * 0.30, by = baseY - h * 0.62;
    ctx.fillRect(bx - bw * 0.08, by, bw * 1.16, bh);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(bx + (bw / 4) * i, by + 3); ctx.lineTo(bx + (bw / 4) * i, by + bh - 3); ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(bx, by + (bh / 3) * i); ctx.lineTo(bx + bw, by + (bh / 3) * i); ctx.stroke();
    }
    // lit windows, some gently flickering
    const rnd = mulberry32(litSeed);
    for (let i = 0; i < 3; i++) {
        const wx = x + w * (0.14 + rnd() * 0.7), wy = baseY - h * (0.12 + rnd() * 0.35);
        const ww = w * 0.10, wh = h * 0.09;
        const on = rnd() > 0.25;
        const flick = on ? (0.65 + 0.35 * Math.sin(t * (1 + rnd() * 2) + rnd() * 6)) : 0.14;
        ctx.fillStyle = `rgba(255, 186, 92, ${flick})`;
        ctx.fillRect(wx, wy, ww, wh);
    }
    ctx.restore();
}
// Mesaharaty silhouette: galabeya figure with drum, stick arm and hand lantern.
function drawMesaharaty(ctx, x, baseY, s, t, color) {
    ctx.save();
    ctx.translate(x, baseY);
    const bob = Math.sin(t * 6) * 3 * s;
    ctx.translate(0, bob);
    ctx.fillStyle = color;
    // legs (alternating stride)
    const step = Math.sin(t * 6);
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = 7 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-4 * s, -52 * s); ctx.lineTo(-4 * s + step * 12 * s, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(5 * s, -52 * s); ctx.lineTo(5 * s - step * 12 * s, 0); ctx.stroke();
    ctx.restore();
    // galabeya body
    ctx.beginPath();
    ctx.moveTo(-16 * s, -52 * s);
    ctx.quadraticCurveTo(-20 * s, -110 * s, -10 * s, -128 * s);
    ctx.lineTo(10 * s, -128 * s);
    ctx.quadraticCurveTo(20 * s, -110 * s, 16 * s, -52 * s);
    ctx.closePath(); ctx.fill();
    // head + taqiyah cap
    ctx.beginPath(); ctx.arc(0, -142 * s, 11 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -147 * s, 10 * s, Math.PI, Math.PI * 2); ctx.fill();
    // drum at the waist front
    ctx.beginPath(); ctx.ellipse(16 * s, -86 * s, 12 * s, 15 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(230, 200, 140, 0.25)'; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.ellipse(16 * s, -86 * s, 12 * s, 15 * s, 0, 0, Math.PI * 2); ctx.stroke();
    // stick arm (striking)
    const strike = Math.sin(t * 6) * 0.5;
    ctx.save();
    ctx.translate(8 * s, -116 * s);
    ctx.rotate(-0.9 + strike);
    ctx.strokeStyle = color; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(26 * s, 22 * s); ctx.stroke();
    ctx.restore();
    // lantern arm (left, hanging low) + little glow
    ctx.save();
    ctx.translate(-8 * s, -116 * s);
    const sw = 0.18 * Math.sin(t * 2.4);
    ctx.rotate(0.5 + sw);
    ctx.strokeStyle = color; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-20 * s, 30 * s); ctx.stroke();
    ctx.translate(-20 * s, 30 * s);
    const glow = 0.75 + 0.25 * Math.sin(t * 2.1);
    const hg = ctx.createRadialGradient(0, 14 * s, 1, 0, 14 * s, 34 * s);
    hg.addColorStop(0, `rgba(255, 186, 92, ${0.5 * glow})`);
    hg.addColorStop(1, 'rgba(255, 186, 92, 0)');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(0, 14 * s, 34 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(-6 * s, 0, 12 * s, 22 * s);
    ctx.fillStyle = `rgba(255, 200, 110, ${0.9 * glow})`;
    ctx.fillRect(-3.5 * s, 4 * s, 7 * s, 12 * s);
    ctx.restore();
    ctx.restore();
}
// Felucca with a lateen sail.
function drawFelucca(ctx, x, y, s, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    // hull
    ctx.beginPath();
    ctx.moveTo(-46 * s, 0);
    ctx.quadraticCurveTo(0, 18 * s, 50 * s, -2 * s);
    ctx.lineTo(42 * s, 8 * s);
    ctx.quadraticCurveTo(0, 24 * s, -40 * s, 8 * s);
    ctx.closePath(); ctx.fill();
    // mast + lateen yard + triangular sail
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -58 * s); ctx.closePath();
    ctx.strokeStyle = color; ctx.lineWidth = 3 * s; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-30 * s, -8 * s);
    ctx.lineTo(30 * s, -62 * s);
    ctx.lineTo(-2 * s, -6 * s);
    ctx.closePath();
    ctx.fillStyle = 'rgba(238, 224, 190, 0.85)';
    ctx.fill();
    ctx.restore();
}
// Nile water: dark band with animated gold shimmer under the moon.
function drawWater(ctx, W, topY, H, t, moonX) {
    ctx.save();
    const g = ctx.createLinearGradient(0, topY, 0, H);
    g.addColorStop(0, '#0a1830');
    g.addColorStop(1, '#040a18');
    ctx.fillStyle = g;
    ctx.fillRect(0, topY, W, H - topY);
    const rnd = mulberry32(77);
    for (let i = 0; i < 60; i++) {
        const fy = rnd();
        const y = topY + fy * (H - topY);
        const spread = 40 + fy * 190;
        const x = moonX + (rnd() - 0.5) * spread * 2;
        const len = (8 + rnd() * 46) * (0.4 + fy);
        const a = (0.05 + 0.30 * (1 - fy)) * (0.5 + 0.5 * Math.sin(t * (1.2 + rnd() * 2) + rnd() * 6.28));
        ctx.strokeStyle = `rgba(255, 205, 110, ${a})`;
        ctx.lineWidth = 1.5 + fy * 2.5;
        ctx.beginPath(); ctx.moveTo(x - len / 2, y); ctx.lineTo(x + len / 2, y); ctx.stroke();
    }
    ctx.restore();
}
// Khayamiya (Egyptian tentmaker) applique pattern, slowly breathing.
// ===== Khayamiya v3: tentmakers' appliqué panel — grid of medallions on red =====
function khRound(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}
function khStitch(ctx, draw, color, lw, dash, offset) {
    ctx.save();
    ctx.setLineDash([dash, dash * 0.8]);
    ctx.lineDashOffset = offset || 0;
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    draw();
    ctx.stroke();
    ctx.restore();
}
function khBead(ctx, x, y, r, P, kind) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = kind ? P.navy : P.cream;
    ctx.fill();
    const n = 8;
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.20, 0, Math.PI * 2);
        ctx.fillStyle = kind ? P.cream : P.navy;
        ctx.fill();
    }
    ctx.beginPath(); ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
    ctx.fillStyle = P.yellow;
    ctx.fill();
    ctx.restore();
}
function khMedallion(ctx, cx, cy, R, kind, rot, P, fine) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    if (kind === 0) {
        ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.fillStyle = P.cream; ctx.fill();
        starPath(ctx, 0, 0, R * 0.86, R * 0.40, 12, 0);
        ctx.fillStyle = P.navy; ctx.fill();
        starPath(ctx, 0, 0, R * 0.52, R * 0.22, 12, Math.PI / 12);
        ctx.fillStyle = P.cream; ctx.fill();
        ctx.beginPath(); ctx.arc(0, 0, R * 0.18, 0, Math.PI * 2);
        ctx.fillStyle = P.yellow; ctx.fill();
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * R * 0.94, Math.sin(a) * R * 0.94, R * 0.07, 0, Math.PI * 2);
            ctx.fillStyle = P.yellow; ctx.fill();
        }
    } else if (kind === 1) {
        ctx.beginPath(); ctx.arc(0, 0, R * 0.96, 0, Math.PI * 2);
        ctx.strokeStyle = P.cream; ctx.lineWidth = R * 0.06; ctx.stroke();
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            ctx.save();
            ctx.rotate(a);
            ctx.beginPath();
            ctx.moveTo(0, -R * 0.16);
            ctx.quadraticCurveTo(R * 0.34, -R * 0.58, 0, -R * 0.94);
            ctx.quadraticCurveTo(-R * 0.34, -R * 0.58, 0, -R * 0.16);
            ctx.closePath();
            ctx.fillStyle = i % 2 ? P.navy : P.cream;
            ctx.fill();
            ctx.restore();
        }
        ctx.beginPath(); ctx.arc(0, 0, R * 0.24, 0, Math.PI * 2);
        ctx.fillStyle = P.yellow; ctx.fill();
        ctx.beginPath(); ctx.arc(0, 0, R * 0.10, 0, Math.PI * 2);
        ctx.fillStyle = P.navy; ctx.fill();
    } else if (kind === 2) {
        ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.fillStyle = P.navy; ctx.fill();
        const oct = (r, rot2) => {
            ctx.beginPath();
            for (let i = 0; i < 8; i++) {
                const a = rot2 + (i / 8) * Math.PI * 2;
                const x = Math.cos(a) * r, y = Math.sin(a) * r;
                if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
            }
            ctx.closePath();
        };
        oct(R * 0.80, Math.PI / 8); ctx.strokeStyle = P.cream; ctx.lineWidth = R * 0.07; ctx.stroke();
        oct(R * 0.56, 0); ctx.strokeStyle = P.yellow; ctx.lineWidth = R * 0.06; ctx.stroke();
        ctx.strokeStyle = P.cream; ctx.lineWidth = R * 0.05;
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
            ctx.moveTo(Math.cos(a) * R * 0.30, Math.sin(a) * R * 0.30);
            ctx.lineTo(Math.cos(a + Math.PI / 2) * R * 0.30, Math.sin(a + Math.PI / 2) * R * 0.30);
        }
        ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, R * 0.13, 0, Math.PI * 2);
        ctx.fillStyle = P.yellow; ctx.fill();
    } else if (kind === 3) {
        ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.fillStyle = P.cream; ctx.fill();
        ctx.beginPath(); ctx.arc(0, 0, R * 0.86, 0, Math.PI * 2);
        ctx.fillStyle = P.redDark; ctx.fill();
        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * R * 0.66, Math.sin(a) * R * 0.66, R * 0.13, 0, Math.PI * 2);
            ctx.fillStyle = i % 2 ? P.yellow : P.cream;
            ctx.fill();
        }
        starPath(ctx, 0, 0, R * 0.40, R * 0.18, 8, 0);
        ctx.fillStyle = P.navy; ctx.fill();
        ctx.beginPath(); ctx.arc(0, 0, R * 0.12, 0, Math.PI * 2);
        ctx.fillStyle = P.yellow; ctx.fill();
    } else {
        ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.fillStyle = P.cream; ctx.fill();
        ctx.beginPath();
        const p = [[0, -R * 0.92], [R * 0.30, -R * 0.30], [R * 0.92, 0], [R * 0.30, R * 0.30], [0, R * 0.92], [-R * 0.30, R * 0.30], [-R * 0.92, 0], [-R * 0.30, -R * 0.30]];
        ctx.moveTo(p[0][0], p[0][1]);
        for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
        ctx.closePath();
        ctx.fillStyle = P.navy; ctx.fill();
        starPath(ctx, 0, 0, R * 0.36, R * 0.16, 4, Math.PI / 4);
        ctx.fillStyle = P.yellow; ctx.fill();
        if (fine) {
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
                ctx.beginPath();
                ctx.arc(Math.cos(a) * R * 0.62, Math.sin(a) * R * 0.62, R * 0.055, 0, Math.PI * 2);
                ctx.fillStyle = P.yellow; ctx.fill();
            }
        }
    }
    ctx.restore();
}
function drawKhayamiya(ctx, W, H, t) {
    const short = Math.min(W, H);
    const mu = short / 1080;
    const fine = W >= 300;
    const P = {
        red: '#bf2b2f',
        redDark: '#8f1c21',
        redLight: '#d4403c',
        navy: '#1b2a52',
        cream: '#f3ecdd',
        yellow: '#f2b731',
        green: '#1c6b4c'
    };

    const bg = ctx.createLinearGradient(0, 0, W * 0.25, H);
    bg.addColorStop(0, P.red);
    bg.addColorStop(0.5, '#b32529');
    bg.addColorStop(1, '#8d1a1f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalAlpha = 0.06;
    ctx.strokeStyle = '#ffd9c0';
    ctx.lineWidth = Math.max(1, 1.2 * mu);
    const step = Math.max(4, 5 * mu);
    for (let x = 0; x < W; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.restore();

    const m = W * 0.028;
    const bw = W * 0.052;
    const drawBand = (x, y, w, h, horiz) => {
        ctx.save();
        ctx.fillStyle = P.redDark;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = P.yellow;
        ctx.lineWidth = Math.max(1, 2.4 * mu);
        ctx.strokeRect(x, y, w, h);
        const len = horiz ? w : h;
        const n = Math.max(2, Math.round(len / (Math.min(w, h) * 1.15)));
        for (let i = 0; i < n; i++) {
            const c = (i + 0.5) / n;
            const bx = horiz ? x + c * w : x + w / 2;
            const by = horiz ? y + h / 2 : y + c * h;
            khBead(ctx, bx, by, Math.min(w, h) * 0.30, P, i % 2);
        }
        ctx.restore();
    };
    drawBand(m, m, W - m * 2, bw, true);
    drawBand(m, H - m - bw, W - m * 2, bw, true);
    drawBand(m, m + bw, bw, H - m * 2 - bw * 2, false);
    drawBand(W - m - bw, m + bw, bw, H - m * 2 - bw * 2, false);

    const ix = m + bw, iy = m + bw, iw = W - (m + bw) * 2, ih = H - (m + bw) * 2;
    const gap = 0.22;
    const cols = 3;
    const cell = iw / (cols + (cols - 1) * gap);
    const rows = Math.max(2, Math.floor((ih + gap * cell) / (cell * (1 + gap))));
    const gridH = rows * cell + (rows - 1) * gap * cell;
    const oy = iy + (ih - gridH) / 2;
    const ox = ix + (iw - (cols * cell + (cols - 1) * gap * cell)) / 2;

    const strip = gap * cell;
    const drawStrip = (x, y, w, h, horiz) => {
        ctx.save();
        ctx.fillStyle = P.redDark;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = P.yellow;
        ctx.lineWidth = Math.max(1, 1.6 * mu);
        ctx.strokeRect(x, y, w, h);
        const len = horiz ? w : h;
        const n = Math.max(2, Math.round(len / (strip * 1.5)));
        for (let i = 0; i < n; i++) {
            const c = (i + 0.5) / n;
            const bx = horiz ? x + c * w : x + w / 2;
            const by = horiz ? y + h / 2 : y + c * h;
            ctx.beginPath();
            if (horiz) {
                ctx.moveTo(bx - strip * 0.28, by - h * 0.22);
                ctx.lineTo(bx, by + h * 0.22);
                ctx.lineTo(bx + strip * 0.28, by - h * 0.22);
            } else {
                ctx.moveTo(bx - w * 0.22, by - strip * 0.28);
                ctx.lineTo(bx + w * 0.22, by);
                ctx.lineTo(bx - w * 0.22, by + strip * 0.28);
            }
            ctx.closePath();
            ctx.fillStyle = i % 2 ? P.cream : P.yellow;
            ctx.fill();
        }
        ctx.restore();
    };
    for (let c = 1; c < cols; c++) {
        drawStrip(ox + c * cell + (c - 1) * gap * cell, oy, strip, gridH, false);
    }
    for (let r = 1; r < rows; r++) {
        drawStrip(ox, oy + r * cell + (r - 1) * gap * cell, cols * cell + (cols - 1) * gap * cell, strip, true);
    }

    const pulse = 0.85 + 0.15 * Math.sin(t * 0.9);
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const x = ox + c * cell + c * gap * cell;
            const y = oy + r * cell + r * gap * cell;
            const cx = x + cell / 2, cy = y + cell / 2;
            const shade = ((r * 3 + c) % 3);
            ctx.fillStyle = shade === 0 ? P.red : (shade === 1 ? P.redLight : '#b32a2b');
            ctx.fillRect(x, y, cell, cell);
            ctx.strokeStyle = P.cream;
            ctx.lineWidth = Math.max(1, 2 * mu);
            ctx.strokeRect(x + cell * 0.055, y + cell * 0.055, cell * 0.89, cell * 0.89);
            ctx.strokeStyle = P.yellow;
            ctx.lineWidth = Math.max(1, 1.4 * mu);
            ctx.strokeRect(x + cell * 0.105, y + cell * 0.105, cell * 0.79, cell * 0.79);
            if (fine) {
                for (const q of [[0.12, 0.12], [0.88, 0.12], [0.12, 0.88], [0.88, 0.88]]) {
                    ctx.save();
                    ctx.translate(x + cell * q[0], y + cell * q[1]);
                    starPath(ctx, 0, 0, cell * 0.045, cell * 0.019, 8, 0);
                    ctx.fillStyle = P.yellow;
                    ctx.fill();
                    ctx.restore();
                }
            }
            const kind = (r * 3 + c) % 5;
            const dir = (r + c) % 2 ? 1 : -1;
            const rot = dir * t * (0.035 + 0.012 * ((r + c) % 3));
            khMedallion(ctx, cx, cy, cell * 0.392 * (1 + 0.012 * Math.sin(t * 1.2 + r + c)), kind, rot, P, fine);
        }
    }

    const sw = ((t * 0.07) % 1.5) - 0.25;
    const lg = ctx.createLinearGradient(W * (sw - 0.28), 0, W * (sw + 0.28), H * 0.5);
    lg.addColorStop(0, 'rgba(255, 236, 200, 0)');
    lg.addColorStop(0.5, 'rgba(255, 236, 200, ' + (0.10 * pulse).toFixed(3) + ')');
    lg.addColorStop(1, 'rgba(255, 236, 200, 0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, W, H);
}
// Mashrabiya lattice inside an arch, over a warm backlight.
function drawMashrabiyaWindow(ctx, cx, baseY, w, h, t) {
    ctx.save();
    archPath(ctx, cx, baseY, w, h);
    ctx.clip();
    // warm backlight, gently sweeping
    const sweep = 0.5 + 0.3 * Math.sin(t * 0.4);
    const bg = ctx.createRadialGradient(cx + (sweep - 0.5) * w, baseY - h * 0.45, 10, cx, baseY - h * 0.5, w);
    bg.addColorStop(0, 'rgba(255, 190, 100, 0.85)');
    bg.addColorStop(0.6, 'rgba(200, 120, 50, 0.55)');
    bg.addColorStop(1, 'rgba(90, 45, 20, 0.35)');
    ctx.fillStyle = bg;
    ctx.fillRect(cx - w, baseY - h, w * 2, h);
    // lattice: offset rows of turned-wood beads
    const step = w / 14;
    ctx.fillStyle = 'rgba(26, 13, 6, 0.92)';
    let row = 0;
    for (let y = baseY - h; y < baseY + step; y += step * 0.87, row++) {
        for (let x = cx - w; x < cx + w; x += step) {
            const xx = x + (row % 2) * step * 0.5;
            ctx.beginPath(); ctx.arc(xx, y, step * 0.34, 0, Math.PI * 2); ctx.fill();
        }
    }
    ctx.restore();
    // gold frame
    ctx.save();
    archPath(ctx, cx, baseY, w, h);
    ctx.strokeStyle = 'rgba(230, 195, 110, 0.9)';
    ctx.lineWidth = 4 * (Math.min(w, h) / 400);
    ctx.stroke();
    ctx.restore();
}
// Ramadan cannon silhouette (barrel, big wheel, trail).
function drawCannon(ctx, x, baseY, s, color) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.fillStyle = color;
    // trail + carriage
    ctx.beginPath();
    ctx.moveTo(-10 * s, 0);
    ctx.lineTo(70 * s, 0);
    ctx.lineTo(30 * s, -26 * s);
    ctx.lineTo(-10 * s, -26 * s);
    ctx.closePath(); ctx.fill();
    // barrel (angled up-left)
    ctx.save();
    ctx.translate(-6 * s, -40 * s);
    ctx.rotate(0.5);
    ctx.beginPath();
    ctx.roundRect(-90 * s, -13 * s, 104 * s, 26 * s, 12 * s);
    ctx.fill();
    // muzzle ring
    ctx.fillRect(-92 * s, -16 * s, 10 * s, 32 * s);
    ctx.restore();
    // big spoked wheel
    const wy = -26 * s, wr = 30 * s;
    ctx.beginPath(); ctx.arc(10 * s, wy, wr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.arc(10 * s, wy, wr * 0.72, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 4 * s;
    for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath(); ctx.moveTo(10 * s, wy); ctx.lineTo(10 * s + Math.cos(a) * wr * 0.7, wy + Math.sin(a) * wr * 0.7); ctx.stroke();
    }
    ctx.restore();
}
// Interlaced 12-point girih medallion.
function drawGirihMedallion(ctx, cx, cy, r, rot, alpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = 'rgba(240, 205, 120, 0.95)';
    ctx.lineWidth = Math.max(1.5, r * 0.016);
    // two overlaid 12-point star polygons
    for (const off of [0, Math.PI / 12]) {
        ctx.beginPath();
        for (let i = 0; i < 12; i++) {
            const a1 = off + (i * 2 * Math.PI) / 12;
            const a2 = off + ((i + 5) * 2 * Math.PI) / 12;
            const x1 = Math.cos(a1) * r, y1 = Math.sin(a1) * r;
            const x2 = Math.cos(a2) * r, y2 = Math.sin(a2) * r;
            if (i === 0) ctx.moveTo(x1, y1); else ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
        }
        ctx.stroke();
    }
    // outer ring + inner rosette
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 12; i++) {
        const a = (i * 2 * Math.PI) / 12;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.30, Math.sin(a) * r * 0.30, r * 0.12, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.restore();
}
// Spiral (Ibn Tulun) minaret.
function drawSpiralMinaret(ctx, x, baseY, h, w, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.rect(x - w / 2, baseY - h, w, h);
    // external spiral staircase bands
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 190, 110, 0.28)';
    ctx.lineWidth = w * 0.22;
    for (let i = 0; i < 5; i++) {
        const y0 = baseY - h + (i + 0.5) * (h / 5);
        ctx.beginPath();
        ctx.moveTo(x - w * 0.9, y0 + h * 0.06);
        ctx.quadraticCurveTo(x, y0 - h * 0.05, x + w * 0.9, y0 + h * 0.06);
        ctx.stroke();
    }
    ctx.restore();
    // top pavilion + dome cap
    ctx.rect(x - w * 0.8, baseY - h * 1.10, w * 1.6, h * 0.10);
    ctx.moveTo(x - w * 0.5, baseY - h * 1.10);
    ctx.quadraticCurveTo(x, baseY - h * 1.24, x + w * 0.5, baseY - h * 1.10);
    ctx.fill();
    ctx.restore();
}
// Mamluk ornate minaret (tiered shafts + balconies + lantern top).
function drawMamlukMinaret(ctx, x, baseY, h, w, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    // tier 1 (square), tier 2 (octagonal, narrower), tier 3 (round shaft)
    ctx.rect(x - w * 0.7, baseY - h * 0.45, w * 1.4, h * 0.45);
    ctx.rect(x - w * 0.5, baseY - h * 0.78, w, h * 0.33);
    ctx.rect(x - w * 0.32, baseY - h * 1.02, w * 0.64, h * 0.24);
    // balconies
    ctx.rect(x - w * 0.9, baseY - h * 0.48, w * 1.8, h * 0.03);
    ctx.rect(x - w * 0.7, baseY - h * 0.80, w * 1.4, h * 0.028);
    // lantern pavilion + bulb
    ctx.rect(x - w * 0.5, baseY - h * 1.12, w, h * 0.10);
    ctx.moveTo(x - w * 0.34, baseY - h * 1.12);
    ctx.quadraticCurveTo(x, baseY - h * 1.26, x + w * 0.34, baseY - h * 1.12);
    ctx.fill();
    // gold tip
    ctx.fillStyle = 'rgba(255, 224, 150, 0.9)';
    ctx.beginPath(); ctx.arc(x, baseY - h * 1.24, w * 0.12, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
}
function drawBird(ctx, x, y, s, flap, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 8 * s, y - flap);
    ctx.quadraticCurveTo(x, y + 3 * s, x + 8 * s, y - flap);
    ctx.stroke();
    ctx.restore();
}

export function drawScene(ctx, template, W, H, t, text) {
    currentTemplate = template;
    const u = W / 1080;
    const mu = Math.min(W, H) / 1080;
    t *= 1.3; // 30% faster motion in every template
    if (RK_NEW_SCENES[template]) { RK_NEW_SCENES[template](ctx, W, H, t, text, u, mu); return; }
    if (template === 'night') {
        // المسحراتي: old Cairo alley, the dawn caller with his drum and lantern.
        const st = stateFor('night', 11);
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#0a1129');
        sky.addColorStop(0.6, '#18264d');
        sky.addColorStop(1, '#2d3f6e');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);
        drawStars(ctx, W, H, t, st.stars);
        drawCrescent(ctx, W * 0.78, H * 0.13, 76 * mu * 1.2, 1 + 0.05 * Math.sin(t * 0.8));
        // far houses (darker, taller band)
        // ارتفاع الشارع مربوط بعرض التصميم مش بنسبة من الطول: في الستوري ١٠٨٠×١٩٢٠
        // كان بيفضل شريط ١٩٢ بكسل فاضي تحت المشهد وبيبان كأن الفيديو مقطوع.
        const gy = H - Math.min(H * 0.10, W * (H > W * 1.3 ? 0.06 : 0.125));
        const far = '#131c38';
        drawHouse(ctx, -W * 0.05, gy, W * 0.30, H * 0.34, far, 5, t);
        drawHouse(ctx, W * 0.22, gy, W * 0.26, H * 0.28, far, 6, t);
        drawHouse(ctx, W * 0.55, gy, W * 0.30, H * 0.36, far, 7, t);
        drawHouse(ctx, W * 0.82, gy, W * 0.24, H * 0.30, far, 8, t);
        // near houses with lit windows
        const near = '#0a0e1e';
        drawHouse(ctx, W * 0.02, gy, W * 0.26, H * 0.22, near, 15, t);
        drawHouse(ctx, W * 0.60, gy, W * 0.30, H * 0.24, near, 16, t);
        drawHouse(ctx, W * 0.88, gy, W * 0.20, H * 0.20, near, 17, t);
        // street: تدرّج خفيف بدل لون مسطّح، عشان يبان أرض مش شريط أسود
        const street = ctx.createLinearGradient(0, gy, 0, H);
        street.addColorStop(0, '#0a1020');
        street.addColorStop(0.55, '#05080f');
        street.addColorStop(1, '#02040a');
        ctx.fillStyle = street;
        ctx.fillRect(0, gy, W, H - gy);
        // the mesaharaty walks in the middle of the alley
        drawMesaharaty(ctx, W * 0.42, gy + 2, mu * 1.75, t, '#04060f');
        drawParticles(ctx, W, H, t, st.particles.slice(0, 18), 'rgba(255, 209, 128, 0.5)');
        drawScrim(ctx, W, H * 0.42, H * 0.34);
        drawTextBlock(ctx, W, H, H * 0.385, t, text, '#ffd98a', [0.17, 0.6]);
    }
    else if (template === 'lanterns') {
        // خيامية: Egyptian tentmaker applique, bold rosettes on dark cloth.
        drawKhayamiya(ctx, W, H, t);
        const st = stateFor('lanterns', 23);
        drawParticles(ctx, W, H, t, st.particles.slice(0, 20), 'rgba(255, 214, 140, 0.55)');
        drawScrim(ctx, W, H * 0.5, H * 0.40);
        drawTextBlock(ctx, W, H, H * 0.500, t, text, '#ffe3a1', [0.12, 0.88], null, { panel: true });
    }
    else if (template === 'crescent') {
        // هلال النيل: crescent over the Nile, a felucca drifting past.
        const st = stateFor('crescent', 37);
        const sky = ctx.createLinearGradient(0, 0, 0, H * 0.62);
        sky.addColorStop(0, '#05091a');
        sky.addColorStop(0.6, '#0d1a3d');
        sky.addColorStop(1, '#1d3260');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H * 0.62);
        drawStars(ctx, W, H * 0.62, t, st.stars);
        drawCrescent(ctx, W * 0.66, H * 0.15, 96 * mu * 1.15, 1 + 0.06 * Math.sin(t * 0.7));
        // far bank silhouette (palm + low houses)
        const by = H * 0.62;
        ctx.fillStyle = '#050c1c';
        ctx.fillRect(0, by - 6 * mu, W, 8 * mu);
        for (let i = 0; i < 6; i++) {
            const px = W * (0.05 + i * 0.17);
            ctx.beginPath();
            ctx.moveTo(px, by - 4 * mu);
            ctx.lineTo(px, by - 26 * mu);
            ctx.lineWidth = 3 * mu;
            ctx.strokeStyle = '#050c1c';
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(px, by - 28 * mu, 9 * mu, Math.PI, Math.PI * 2);
            ctx.fillStyle = '#050c1c';
            ctx.fill();
        }
        drawWater(ctx, W, by, H, t, W * 0.66);
        // felucca glides slowly across
        const fx = ((t * 0.028) % 1.4 - 0.2) * W;
        drawFelucca(ctx, fx, H * 0.78, mu * 1.5, '#03060e');
        // its lantern
        const lg = ctx.createRadialGradient(fx + 30 * mu, H * 0.775, 1, fx + 30 * mu, H * 0.775, 26 * mu);
        lg.addColorStop(0, 'rgba(255, 200, 110, 0.55)');
        lg.addColorStop(1, 'rgba(255, 200, 110, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.arc(fx + 30 * mu, H * 0.775, 26 * mu, 0, Math.PI * 2); ctx.fill();
        drawTextBlock(ctx, W, H, H * 0.530, t, text, '#ffd98a', [0.22, 0.88]);
    }
    else if (template === 'mosque') {
        // القلعة: the Citadel mosque at dusk, gold horizon.
        const st = stateFor('mosque', 51);
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#18264e');
        sky.addColorStop(0.55, '#5c3d63');
        sky.addColorStop(0.8, '#c96f4a');
        sky.addColorStop(1, '#eda25e');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);
        drawStars(ctx, W, H * 0.4, t, st.stars.slice(0, 45));
        // horizon glow
        const hz = ctx.createRadialGradient(W / 2, H * 0.88, 10, W / 2, H * 0.88, W * 0.65);
        hz.addColorStop(0, 'rgba(255, 205, 120, 0.5)');
        hz.addColorStop(1, 'rgba(255, 205, 120, 0)');
        ctx.fillStyle = hz;
        ctx.fillRect(0, 0, W, H);
        drawCrescent(ctx, W * 0.84, H * 0.10, 46 * mu, 1 + 0.05 * Math.sin(t * 0.75));
        // drifting birds
        ctx.strokeStyle = 'rgba(20, 16, 30, 0.8)';
        ctx.lineWidth = 2.4 * mu;
        ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
            const bx = ((t * 0.02 + i * 0.3) % 1.2 - 0.1) * W;
            const byy = H * (0.18 + i * 0.05);
            const flap = Math.sin(t * 5 + i) * 4 * mu;
            ctx.beginPath();
            ctx.moveTo(bx - 8 * mu, byy - flap);
            ctx.quadraticCurveTo(bx, byy + 3 * mu, bx + 8 * mu, byy - flap);
            ctx.stroke();
        }
        // hill + citadel
        const gy = H * 0.90;
        ctx.fillStyle = '#0a0d18';
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.quadraticCurveTo(W * 0.3, gy - 40 * mu, W * 0.62, gy - 18 * mu);
        ctx.quadraticCurveTo(W * 0.85, gy - 4 * mu, W, gy - 14 * mu);
        ctx.lineTo(W, H);
        ctx.lineTo(0, H);
        ctx.closePath();
        ctx.fill();
        const cs = Math.min((W * 0.80) / 1000, (H * 0.47) / 680);
        drawCitadel(ctx, W, H, gy - 14 * mu, '#070a14', cs);
        drawParticles(ctx, W, H, t, st.particles.slice(0, 20), 'rgba(255, 209, 128, 0.6)');
        drawScrim(ctx, W, H * 0.33, H * 0.28);
        drawTextBlock(ctx, W, H, H * 0.370, t, text, '#ffe9b8', [0.1, 0.64]);
    }
    else if (template === 'fanous') {
        // الفانوس: the classic Egyptian fanous, glowing in a bokeh alley.
        const st = stateFor('fanous', 67);
        const bg = ctx.createRadialGradient(W / 2, H * 0.36, 10, W / 2, H * 0.4, Math.max(W, H) * 0.85);
        bg.addColorStop(0, '#14352a');
        bg.addColorStop(1, '#04100b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        // warm bokeh lights drifting gently
        const rnd = mulberry32(201);
        for (let i = 0; i < 12; i++) {
            const bx = rnd() * W;
            const by = rnd() * H;
            const br = (14 + rnd() * 40) * mu;
            const fl = 0.06 + 0.05 * Math.sin(t * (0.6 + rnd()) + rnd() * 6);
            const bgc = ctx.createRadialGradient(bx, by, 1, bx, by, br);
            bgc.addColorStop(0, `rgba(255, 190, 100, ${fl})`);
            bgc.addColorStop(1, 'rgba(255, 190, 100, 0)');
            ctx.fillStyle = bgc;
            ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
        }
        // dim companions
        ctx.save();
        ctx.globalAlpha = 0.4;
        drawFanousEgy(ctx, W * 0.10, -10, H * 0.17, mu * 0.75, 0.05 * Math.sin(t * 0.8 + 1), 0.85 + 0.1 * Math.sin(t * 2.2), t);
        drawFanousEgy(ctx, W * 0.90, -10, H * 0.22, mu * 0.65, 0.06 * Math.sin(t * 0.9 + 2.4), 0.85 + 0.1 * Math.sin(t * 1.8 + 1), t);
        ctx.restore();
        drawFanousEgy(ctx, W * 0.5, -10, H * 0.08, mu * 2.3, 0.03 * Math.sin(t * 0.7), 0.9 + 0.1 * Math.sin(t * 2.0), t);
        drawParticles(ctx, W, H, t, st.particles, 'rgba(255, 196, 100, 0.85)');
        drawScrim(ctx, W, H * 0.74, H * 0.26);
        drawTextBlock(ctx, W, H, H * 0.650, t, text, '#ffe3a1', [0.38, 0.92]);
    }
    else if (template === 'calligraphy') {
        // مشربية: arched mashrabiya screen with a warm glow behind.
        const st = stateFor('calligraphy', 83);
        const bg = ctx.createRadialGradient(W / 2, H * 0.42, 10, W / 2, H * 0.46, Math.max(W, H) * 0.9);
        bg.addColorStop(0, '#0b2d22');
        bg.addColorStop(1, '#03100b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        drawGeoLattice(ctx, W, H, t, 0.06);
        const ww = Math.min(W * 0.66, H * 0.5);
        const wbase = H * 0.58;
        const wh = H * 0.42;
        drawMashrabiyaWindow(ctx, W / 2, wbase, ww, wh, t);
        // crescent finial above the arch
        drawCrescent(ctx, W / 2, wbase - wh - 50 * mu, 30 * mu, 1 + 0.05 * Math.sin(t * 0.8));
        drawParticles(ctx, W, H, t, st.particles.slice(0, 20), 'rgba(255, 209, 128, 0.5)');
        drawScrim(ctx, W, H * 0.56, H * 0.44);
        drawTextBlock(ctx, W, H, H * 0.77, t, text, '#f8d789', [0.56, 0.97], [0.66, 0.99], { panel: W / H < 0.9 });
    }
    else if (template === 'iftar') {
        // مدفع الإفطار: the Ramadan cannon over the city at sunset.
        const st = stateFor('iftar', 97);
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#231844');
        sky.addColorStop(0.5, '#6e3355');
        sky.addColorStop(0.8, '#d96d43');
        sky.addColorStop(1, '#f0a055');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);
        drawStars(ctx, W, H * 0.35, t, st.stars.slice(0, 35));
        drawCrescent(ctx, W * 0.80, H * 0.12, 48 * mu, 1 + 0.05 * Math.sin(t * 0.7));
        // city skyline with twinkling lights
        const cy = H * 0.86;
        ctx.fillStyle = '#14101f';
        const rnd = mulberry32(300);
        let bx = 0;
        while (bx < W) {
            const bw = (30 + rnd() * 70) * u * 3;
            const bh = (40 + rnd() * 90) * mu;
            ctx.fillRect(bx, cy - bh, bw, bh);
            bx += bw + 4 * mu;
        }
        for (let i = 0; i < 40; i++) {
            const lx = rnd() * W, ly = cy - rnd() * 90 * mu;
            const tw2 = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * (1 + rnd() * 3) + rnd() * 6));
            ctx.fillStyle = `rgba(255, 196, 100, ${0.5 * tw2})`;
            ctx.fillRect(lx, ly, 3 * mu, 3 * mu);
        }
        // minarets, a dome and palms rising over the skyline
        drawMinaretSil(ctx, W * 0.14, cy + 4 * mu, 200 * mu, 26 * mu, '#14101f');
        drawMinaretSil(ctx, W * 0.88, cy + 4 * mu, 240 * mu, 30 * mu, '#14101f');
        ctx.fillStyle = '#14101f';
        ctx.beginPath();
        ctx.arc(W * 0.66, cy + 2 * mu, 48 * mu, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(W * 0.66 - 3 * mu, cy - 66 * mu, 6 * mu, 22 * mu);
        ctx.fillStyle = 'rgba(255, 214, 130, 0.9)';
        ctx.beginPath(); ctx.arc(W * 0.66, cy - 68 * mu, 5 * mu, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#14101f';
        for (const px of [W * 0.36, W * 0.48]) {
            ctx.lineWidth = 7 * mu;
            ctx.beginPath();
            ctx.moveTo(px, cy + 4 * mu);
            ctx.quadraticCurveTo(px + 10 * mu, cy - 70 * mu, px + 5 * mu, cy - 108 * mu);
            ctx.stroke();
            ctx.lineWidth = 4.5 * mu;
            for (let f = 0; f < 6; f++) {
                const fa = -Math.PI * (0.12 + f * 0.15);
                ctx.beginPath();
                ctx.moveTo(px + 5 * mu, cy - 108 * mu);
                ctx.quadraticCurveTo(px + 5 * mu + Math.cos(fa) * 46 * mu, cy - 108 * mu + Math.sin(fa) * 34 * mu, px + 5 * mu + Math.cos(fa) * 62 * mu, cy - 108 * mu + Math.sin(fa) * 50 * mu + 16 * mu);
                ctx.stroke();
            }
        }
        // citadel hill + cannon
        const gy = H * 0.94;
        ctx.fillStyle = '#0a0714';
        ctx.beginPath();
        ctx.moveTo(0, gy - 10 * mu);
        ctx.quadraticCurveTo(W * 0.4, gy - 56 * mu, W, gy - 22 * mu);
        ctx.lineTo(W, H);
        ctx.lineTo(0, H);
        ctx.closePath();
        ctx.fill();
        const mzv = drawCannonV2(ctx, W * 0.540, gy - 12 * mu, mu * 2.70, '#0b0817', t);
        // firing cycle: flash + drifting smoke rings every 8s
        const phase = t % 8;
        const mx = mzv.x, my = mzv.y;
        if (phase < 0.6) {
            const fl = 1 - phase / 0.6;
            const fg = ctx.createRadialGradient(mx, my, 2, mx, my, 90 * mu * fl);
            fg.addColorStop(0, `rgba(255, 230, 160, ${0.9 * fl})`);
            fg.addColorStop(1, 'rgba(255, 230, 160, 0)');
            ctx.fillStyle = fg;
            ctx.beginPath(); ctx.arc(mx, my, 90 * mu * fl, 0, Math.PI * 2); ctx.fill();
        }
        if (phase > 0.3 && phase < 4) {
            const sp = (phase - 0.3) / 3.7;
            for (let k = 0; k < 3; k++) {
                const spk = Math.min(1, sp + k * 0.08);
                ctx.strokeStyle = `rgba(220, 210, 200, ${0.35 * (1 - spk)})`;
                ctx.lineWidth = 5 * mu;
                ctx.beginPath();
                ctx.arc(mx - spk * 60 * mu - k * 22 * mu, my - spk * 70 * mu, (14 + spk * 46 + k * 8) * mu, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
        drawScrim(ctx, W, H * 0.36, H * 0.30);
        drawTextBlock(ctx, W, H, H * 0.380, t, text, '#ffe9b8', [0.1, 0.66]);
    }
    else if (template === 'geo') {
        // زخرفة إسلامية: interlaced girih medallion, gold on deep indigo.
        const st = stateFor('geo', 111);
        const bg = ctx.createRadialGradient(W / 2, H * 0.40, 10, W / 2, H * 0.45, Math.max(W, H) * 0.85);
        bg.addColorStop(0, '#101c44');
        bg.addColorStop(1, '#04060f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        drawGeoLattice(ctx, W, H, t, 0.05);
        // corner medallions
        const cm = Math.min(W, H) * 0.09;
        for (const [qx, qy] of [[0.08, 0.08], [0.92, 0.08], [0.08, 0.92], [0.92, 0.92]]) {
            drawGirihMedallion(ctx, W * qx, H * qy, cm, -t * 0.02, 0.35);
        }
        // hero medallion
        const mr = Math.min(W, H) * 0.24;
        const mg = ctx.createRadialGradient(W / 2, H * 0.36, mr * 0.2, W / 2, H * 0.36, mr * 2.4);
        mg.addColorStop(0, 'rgba(255, 205, 105, 0.20)');
        mg.addColorStop(1, 'rgba(255, 205, 105, 0)');
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.arc(W / 2, H * 0.36, mr * 2.4, 0, Math.PI * 2); ctx.fill();
        drawGirihMedallion(ctx, W / 2, H * 0.36, mr, t * 0.03, 1);
        drawCrescent(ctx, W / 2, H * 0.36, mr * 0.24, 1 + 0.05 * Math.sin(t * 0.8));
        drawParticles(ctx, W, H, t, st.particles.slice(0, 24), 'rgba(255, 209, 128, 0.5)');
        drawScrim(ctx, W, H * 0.56, H * 0.44);
        drawTextBlock(ctx, W, H, H * 0.74, t, text, '#f6c860', [0.5, 0.96], [0.6, 0.98], { panel: W / H < 0.9 });
    }
    else if (template === 'dawn') {
        // فجر القاهرة: first light over a mosque silhouette, birds waking up.
        const st = stateFor('dawn', 151);
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#0c1430');
        sky.addColorStop(0.45, '#3b2d5e');
        sky.addColorStop(0.72, '#b05a6a');
        sky.addColorStop(0.92, '#f2a06a');
        sky.addColorStop(1, '#ffd28e');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);
        drawStars(ctx, W, H * 0.3, t, st.stars.slice(0, 30));
        const pulse = 0.85 + 0.15 * Math.sin(t * 0.6);
        const dg = ctx.createRadialGradient(W / 2, H * 0.86, 10, W / 2, H * 0.86, W * 0.75);
        dg.addColorStop(0, `rgba(255, 214, 140, ${0.55 * pulse})`);
        dg.addColorStop(1, 'rgba(255, 214, 140, 0)');
        ctx.fillStyle = dg;
        ctx.fillRect(0, 0, W, H);
        // sweeping dawn light rays fanning from the horizon glow
        for (let i = 0; i < 4; i++) {
            const ang = -Math.PI / 2 + (i - 1.5) * 0.28 + 0.06 * Math.sin(t * 0.9 + i);
            ctx.save();
            ctx.translate(W / 2, H * 0.86);
            ctx.rotate(ang);
            const ray = ctx.createLinearGradient(0, 0, 0, -H);
            ray.addColorStop(0, 'rgba(255, 224, 160, 0.16)');
            ray.addColorStop(1, 'rgba(255, 224, 160, 0)');
            ctx.fillStyle = ray;
            ctx.beginPath();
            ctx.moveTo(-14 * mu, 0);
            ctx.lineTo(14 * mu, 0);
            ctx.lineTo(60 * mu, -H);
            ctx.lineTo(-60 * mu, -H);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
        drawCrescent(ctx, W * 0.16, H * 0.10, 40 * mu, 1 + 0.04 * Math.sin(t * 0.7));
        for (let i = 0; i < 3; i++) {
            const cx2 = ((t * (0.010 + i * 0.005) + i * 0.4) % 1.3 - 0.15) * W;
            const cyy = H * (0.16 + i * 0.08);
            ctx.fillStyle = 'rgba(255, 220, 200, 0.10)';
            ctx.beginPath();
            ctx.ellipse(cx2, cyy, W * 0.15, 9 * mu, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        for (let i = 0; i < 7; i++) {
            const bx = ((t * 0.045 + i * 0.17) % 1.2 - 0.1) * W;
            drawBird(ctx, bx, H * (0.20 + i * 0.045), mu * (0.8 + i * 0.15), Math.sin(t * 5 + i) * 4 * mu, 'rgba(30, 22, 40, 0.85)');
        }
        const gy = H * 0.88;
        ctx.save();
        ctx.translate(W / 2, gy);
        ctx.scale(0.8, 0.8);
        ctx.translate(-W / 2, -gy);
        drawMosque(ctx, W, H, gy, '#0b0a18');
        ctx.restore();
        drawParticles(ctx, W, H, t, st.particles.slice(0, 16), 'rgba(255, 220, 150, 0.5)');
        drawScrim(ctx, W, H * 0.34, H * 0.28);
        drawTextBlock(ctx, W, H, H * 0.340, t, text, '#ffe9b8', [0.1, 0.58]);
    }

    else if (template === 'quran') {
        // المصحف: an open mushaf on a rehl stand, light streaming down.
        const st = stateFor('quran', 167);
        const bg = ctx.createRadialGradient(W / 2, H * 0.44, 10, W / 2, H * 0.48, Math.max(W, H) * 0.85);
        bg.addColorStop(0, '#0e3328');
        bg.addColorStop(1, '#040f0a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        drawGeoLattice(ctx, W, H, t, 0.05);
        // gentle light rays from above
        for (let i = 0; i < 3; i++) {
            const ang = (i - 1) * 0.20 + 0.03 * Math.sin(t * 0.8 + i);
            ctx.save();
            ctx.translate(W / 2, -H * 0.05);
            ctx.rotate(ang);
            const ray = ctx.createLinearGradient(0, 0, 0, H * 0.75);
            ray.addColorStop(0, 'rgba(255, 224, 160, 0.12)');
            ray.addColorStop(1, 'rgba(255, 224, 160, 0)');
            ctx.fillStyle = ray;
            ctx.beginPath();
            ctx.moveTo(-14 * mu, 0);
            ctx.lineTo(14 * mu, 0);
            ctx.lineTo(80 * mu, H * 0.75);
            ctx.lineTo(-80 * mu, H * 0.75);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
        drawCrescent(ctx, W * 0.84, H * 0.09, 40 * mu, 1 + 0.05 * Math.sin(t * 0.8));
        // glow behind the book
        const gy = H * 0.60;
        const glow = ctx.createRadialGradient(W / 2, gy, 10, W / 2, gy, W * 0.48);
        glow.addColorStop(0, `rgba(255, 205, 110, ${0.26 + 0.05 * Math.sin(t * 1.2)})`);
        glow.addColorStop(1, 'rgba(255, 205, 110, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(W / 2, gy, W * 0.48, 0, Math.PI * 2); ctx.fill();
        // rehl (X-shaped stand)
        const bw = Math.min(W * 0.60, H * 0.40);
        ctx.strokeStyle = '#4a2e12';
        ctx.lineWidth = 10 * mu;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(W / 2 - bw * 0.32, gy + 30 * mu);
        ctx.lineTo(W / 2 + bw * 0.28, gy + 150 * mu);
        ctx.moveTo(W / 2 + bw * 0.32, gy + 30 * mu);
        ctx.lineTo(W / 2 - bw * 0.28, gy + 150 * mu);
        ctx.stroke();
        // open book: two curved pages
        const pageH = bw * 0.36;
        ctx.save();
        ctx.translate(W / 2, gy);
        for (const dir of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(0, -pageH * 0.15);
            ctx.quadraticCurveTo(dir * bw * 0.30, -pageH * 0.62, dir * bw * 0.5, -pageH * 0.28);
            ctx.quadraticCurveTo(dir * bw * 0.53, pageH * 0.02, dir * bw * 0.5, pageH * 0.26);
            ctx.quadraticCurveTo(dir * bw * 0.28, pageH * 0.08, 0, pageH * 0.24);
            ctx.closePath();
            const pg = ctx.createLinearGradient(0, -pageH * 0.5, 0, pageH * 0.3);
            pg.addColorStop(0, '#f7ecc9');
            pg.addColorStop(1, '#e6d29e');
            ctx.fillStyle = pg;
            ctx.fill();
            ctx.strokeStyle = 'rgba(120, 86, 34, 0.65)';
            ctx.lineWidth = 2 * mu;
            ctx.stroke();
            // gold script lines on each page
            ctx.strokeStyle = 'rgba(150, 110, 40, 0.55)';
            ctx.lineWidth = 2.2 * mu;
            for (let li = 0; li < 4; li++) {
                const ly = -pageH * 0.20 + li * pageH * 0.13;
                ctx.beginPath();
                ctx.moveTo(dir * bw * 0.10, ly);
                ctx.quadraticCurveTo(dir * bw * 0.27, ly - 4 * mu, dir * bw * 0.44, ly + 2 * mu);
                ctx.stroke();
            }
        }
        ctx.restore();
        // illuminated medallion centered over the seam
        drawGirihMedallion(ctx, W / 2, gy - pageH * 0.1, 26 * mu, t * 0.05, 0.9);
        drawParticles(ctx, W, H, t, st.particles.slice(0, 22), 'rgba(255, 214, 140, 0.6)');
        drawScrim(ctx, W, H * 0.27, H * 0.23);
        drawTextBlock(ctx, W, H, H * 0.285, t, text, '#ffe3a1', [0.07, 0.5]);
    }
    else if (template === 'suhoor') {
        // سفرة السحور: a pre-dawn table by an arched window, crescent still out.
        const st = stateFor('suhoor', 181);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a0f24');
        bg.addColorStop(1, '#1d1540');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        drawStars(ctx, W, H * 0.30, t, st.stars.slice(35, 70));
        // arched window on the left, night sky inside
        const wx = W * 0.27, wbase = H * 0.68, ww = W * 0.37, wh = H * 0.32;
        ctx.save();
        archPath(ctx, wx, wbase, ww, wh);
        ctx.clip();
        const nsky = ctx.createLinearGradient(0, wbase - wh, 0, wbase);
        nsky.addColorStop(0, '#0a1130');
        nsky.addColorStop(1, '#2a3a6e');
        ctx.fillStyle = nsky;
        ctx.fillRect(wx - ww / 2, wbase - wh, ww, wh);
        ctx.translate(wx - ww / 2, wbase - wh);
        drawStars(ctx, ww, wh, t, st.stars.slice(0, 30));
        ctx.restore();
        drawCrescent(ctx, wx + ww * 0.15, wbase - wh * 0.64, 34 * mu, 1 + 0.05 * Math.sin(t * 0.8));
        // window frame + mullions
        ctx.strokeStyle = 'rgba(214, 178, 94, 0.6)';
        ctx.lineWidth = 5 * mu;
        archPath(ctx, wx, wbase, ww, wh);
        ctx.stroke();
        ctx.lineWidth = 2.5 * mu;
        ctx.beginPath();
        ctx.moveTo(wx, wbase);
        ctx.lineTo(wx, wbase - wh + ww * 0.30);
        ctx.moveTo(wx - ww / 2, wbase - wh * 0.42);
        ctx.lineTo(wx + ww / 2, wbase - wh * 0.42);
        ctx.stroke();
        // warm interior light from the right
        const wl = ctx.createRadialGradient(W, H * 0.45, 10, W, H * 0.45, W * 0.9);
        wl.addColorStop(0, 'rgba(255, 190, 100, 0.15)');
        wl.addColorStop(1, 'rgba(255, 190, 100, 0)');
        ctx.fillStyle = wl;
        ctx.fillRect(0, 0, W, H);
        // hanging fanous, top right
        drawFanousEgy(ctx, W * 0.85, -10, H * 0.07, mu * 1.1, 0.04 * Math.sin(t * 0.8), 0.85 + 0.1 * Math.sin(t * 2.1), t);
        // table
        const ty = H * 0.84;
        ctx.fillStyle = '#120a1e';
        ctx.fillRect(0, ty, W, H - ty);
        ctx.fillStyle = 'rgba(214, 178, 94, 0.22)';
        ctx.fillRect(0, ty, W, 3 * mu);
        // the spread: dallah, dates bowl, two steaming cups
        ctx.save();
        ctx.translate(W * 0.86, ty);
        ctx.scale(2.1, 2.1);
        ctx.fillStyle = '#3a2410';
        ctx.beginPath();
        ctx.moveTo(-24 * mu, 0);
        ctx.quadraticCurveTo(-32 * mu, -58 * mu, -10 * mu, -76 * mu);
        ctx.lineTo(10 * mu, -76 * mu);
        ctx.quadraticCurveTo(32 * mu, -58 * mu, 24 * mu, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#3a2410';
        ctx.lineWidth = 6 * mu;
        ctx.beginPath();
        ctx.moveTo(-8 * mu, -68 * mu);
        ctx.quadraticCurveTo(-38 * mu, -82 * mu, -32 * mu, -106 * mu);
        ctx.stroke();
        ctx.fillRect(-12 * mu, -84 * mu, 24 * mu, 8 * mu);
        ctx.beginPath(); ctx.arc(0, -90 * mu, 5 * mu, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255, 200, 110, 0.5)';
        ctx.lineWidth = 2 * mu;
        ctx.beginPath();
        ctx.moveTo(24 * mu, -2 * mu);
        ctx.quadraticCurveTo(32 * mu, -58 * mu, 10 * mu, -76 * mu);
        ctx.stroke();
        ctx.restore();
        drawDatesBowl(ctx, W * 0.53, ty - 4 * mu, mu * 1.9);
        drawCup(ctx, W * 0.30, ty, mu * 2.1, t, 0.4);
        drawCup(ctx, W * 0.69, ty, mu * 1.6, t, 2.2);
        drawParticles(ctx, W, H, t, st.particles.slice(0, 18), 'rgba(255, 209, 128, 0.5)');
        drawScrim(ctx, W, H * 0.21, H * 0.22);
        drawTextBlock(ctx, W, H, H * 0.350, t, text, '#ffd98a', [0.1, 0.6], [0.06, 0.52]);
    }
    else if (template === 'clock') {
        // ساعة رمضان: an ornate pocket watch on night blue, hands sweeping.
        const st = stateFor('clock', 199);
        const bg = ctx.createRadialGradient(W / 2, H * 0.38, 10, W / 2, H * 0.42, Math.max(W, H) * 0.85);
        bg.addColorStop(0, '#0d1838');
        bg.addColorStop(1, '#03060f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        drawGeoLattice(ctx, W, H, t, 0.04);
        drawStars(ctx, W, H, t, st.stars.slice(0, 40));
        const cxp = W / 2, cyp = H * 0.38, cr = Math.min(W, H) * 0.20;
        // chain from the top + crown loop
        ctx.strokeStyle = 'rgba(214, 178, 94, 0.55)';
        ctx.lineWidth = 4 * mu;
        ctx.beginPath();
        ctx.moveTo(cxp, 0);
        ctx.quadraticCurveTo(cxp + 12 * mu, cyp - cr - 70 * mu, cxp, cyp - cr - 30 * mu);
        ctx.stroke();
        ctx.beginPath(); ctx.arc(cxp, cyp - cr - 18 * mu, 15 * mu, 0, Math.PI * 2); ctx.stroke();
        // glow
        const cg = ctx.createRadialGradient(cxp, cyp, cr * 0.2, cxp, cyp, cr * 2.2);
        cg.addColorStop(0, `rgba(255, 205, 105, ${0.20 + 0.04 * Math.sin(t * 1.1)})`);
        cg.addColorStop(1, 'rgba(255, 205, 105, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(cxp, cyp, cr * 2.2, 0, Math.PI * 2); ctx.fill();
        // case + face
        ctx.beginPath(); ctx.arc(cxp, cyp, cr, 0, Math.PI * 2);
        ctx.fillStyle = '#0a1428';
        ctx.fill();
        ctx.lineWidth = 9 * mu;
        ctx.strokeStyle = '#d6b25e';
        ctx.stroke();
        ctx.beginPath(); ctx.arc(cxp, cyp, cr * 0.88, 0, Math.PI * 2);
        ctx.lineWidth = 2 * mu;
        ctx.strokeStyle = 'rgba(214, 178, 94, 0.5)';
        ctx.stroke();
        // Arabic-Indic numerals
        const nums = ['١٢', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩', '١٠', '١١'];
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#e9cf8f';
        ctx.font = `700 ${Math.round(cr * 0.13)}px Cairo, sans-serif`;
        for (let i = 0; i < 12; i++) {
            const a = i * Math.PI / 6 - Math.PI / 2;
            ctx.fillText(nums[i], cxp + Math.cos(a) * cr * 0.74, cyp + Math.sin(a) * cr * 0.74);
        }
        ctx.restore();
        // small crescent on the face
        drawCrescent(ctx, cxp, cyp - cr * 0.38, cr * 0.10, 1);
        // hands: minute turns every 10s, hour slower
        const minA = (t / 10) * Math.PI * 2 - Math.PI / 2;
        const hrA = (t / 120) * Math.PI * 2 - Math.PI / 2;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#f6c860';
        ctx.lineWidth = 5 * mu;
        ctx.beginPath(); ctx.moveTo(cxp, cyp); ctx.lineTo(cxp + Math.cos(minA) * cr * 0.62, cyp + Math.sin(minA) * cr * 0.62); ctx.stroke();
        ctx.lineWidth = 8 * mu;
        ctx.beginPath(); ctx.moveTo(cxp, cyp); ctx.lineTo(cxp + Math.cos(hrA) * cr * 0.42, cyp + Math.sin(hrA) * cr * 0.42); ctx.stroke();
        ctx.beginPath(); ctx.arc(cxp, cyp, 7 * mu, 0, Math.PI * 2); ctx.fillStyle = '#f6c860'; ctx.fill();
        drawParticles(ctx, W, H, t, st.particles.slice(0, 18), 'rgba(255, 209, 128, 0.5)');
        drawScrim(ctx, W, H * 0.56, H * 0.44);
        drawTextBlock(ctx, W, H, H * 0.73, t, text, '#f6c860', [0.52, 0.96], [0.6, 0.97]);
    }
    else if (template === 'taraweeh') {
        // التراويح: a glowing mosque interior, arches receding, worshippers bowing in unison.
        const st = stateFor('taraweeh', 211);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#241a0c');
        bg.addColorStop(1, '#0a0603');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        const floorY = H * 0.86;
        // receding mihrab arches
        for (let i = 0; i < 3; i++) {
            const f = 1 - i * 0.20;
            ctx.strokeStyle = `rgba(214, 178, 94, ${0.55 - i * 0.15})`;
            ctx.lineWidth = (6 - i * 1.5) * mu;
            archPath(ctx, W / 2, floorY, W * 0.88 * f, H * 0.62 * f);
            ctx.stroke();
        }
        // warm glow deep in the hall
        const hg = ctx.createRadialGradient(W / 2, floorY - H * 0.22, 10, W / 2, floorY - H * 0.22, W * 0.55);
        hg.addColorStop(0, `rgba(255, 200, 110, ${0.30 + 0.05 * Math.sin(t * 1.3)})`);
        hg.addColorStop(1, 'rgba(255, 200, 110, 0)');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.arc(W / 2, floorY - H * 0.22, W * 0.55, 0, Math.PI * 2); ctx.fill();
        // hanging fanawis
        drawFanousEgy(ctx, W * 0.30, -10, H * 0.08, mu * 0.8, 0.04 * Math.sin(t * 0.8), 0.85 + 0.1 * Math.sin(t * 2.0), t);
        drawFanousEgy(ctx, W * 0.70, -10, H * 0.12, mu * 0.7, 0.05 * Math.sin(t * 0.9 + 2), 0.85 + 0.1 * Math.sin(t * 1.7 + 1), t);
        drawFanousEgy(ctx, W * 0.5, -10, H * 0.04, mu * 0.6, 0.04 * Math.sin(t * 0.7 + 4), 0.85 + 0.1 * Math.sin(t * 2.4 + 2), t);
        // a row of worshippers in unison
        const bow = Math.max(0, Math.sin(t * 0.9)) * 0.5;
        for (let i = 0; i < 6; i++) {
            const fx = W * (0.15 + i * 0.14);
            const fs = mu * (1.05 + 0.12 * Math.sin(i * 2.1));
            ctx.save();
            ctx.translate(fx, floorY);
            ctx.scale(fs, fs);
            ctx.fillStyle = '#05030c';
            const lean = bow * 34;
            ctx.beginPath();
            ctx.moveTo(-16, 0);
            ctx.quadraticCurveTo(-18 - lean * 0.4, -70, -6 - lean, -96);
            ctx.quadraticCurveTo(0 - lean, -104, 6 - lean, -96);
            ctx.quadraticCurveTo(18 - lean * 0.4, -70, 16, 0);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath(); ctx.arc(-lean * 1.1, -110, 10, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        }
        // floor sheen
        ctx.fillStyle = 'rgba(214, 178, 94, 0.08)';
        ctx.fillRect(0, floorY, W, H - floorY);
        drawParticles(ctx, W, H, t, st.particles.slice(0, 16), 'rgba(255, 214, 140, 0.45)');
        drawScrim(ctx, W, H * 0.28, H * 0.24);
        drawTextBlock(ctx, W, H, H * 0.520, t, text, '#ffe9b8', [0.2, 0.84], null, { panel: true });
    }
    else if (template === 'misbaha') {
        // المسبحة: amber prayer beads draped on dark cloth, a glow traveling bead to bead.
        const st = stateFor('misbaha', 223);
        const bg = ctx.createRadialGradient(W / 2, H * 0.44, 10, W / 2, H * 0.48, Math.max(W, H) * 0.85);
        bg.addColorStop(0, '#0e241c');
        bg.addColorStop(1, '#040d09');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        drawGeoLattice(ctx, W, H, t, 0.04);
        // draped strand: U-shaped bezier
        const x0 = W * 0.12, y0 = H * 0.12;
        const x1 = W * 0.88, y1 = H * 0.12;
        const cxx = W * 0.5, cyy = H * 0.70;
        const N = 27;
        const pts = [];
        for (let i = 0; i < N; i++) {
            const f = i / (N - 1);
            pts.push([
                (1 - f) * (1 - f) * x0 + 2 * (1 - f) * f * cxx + f * f * x1,
                (1 - f) * (1 - f) * y0 + 2 * (1 - f) * f * cyy + f * f * y1,
            ]);
        }
        // string
        ctx.strokeStyle = 'rgba(214, 178, 94, 0.4)';
        ctx.lineWidth = 2 * mu;
        ctx.beginPath();
        pts.forEach(([px, py], i) => { if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
        ctx.stroke();
        // beads with a traveling glow
        const glowI = Math.floor(t * 6) % N;
        for (let i = 0; i < N; i++) {
            const [px, py] = pts[i];
            const isGlow = i === glowI;
            const br = 10 * mu;
            if (isGlow) {
                const gg = ctx.createRadialGradient(px, py, 1, px, py, br * 3);
                gg.addColorStop(0, 'rgba(255, 220, 150, 0.8)');
                gg.addColorStop(1, 'rgba(255, 200, 110, 0)');
                ctx.fillStyle = gg;
                ctx.beginPath(); ctx.arc(px, py, br * 3, 0, Math.PI * 2); ctx.fill();
            }
            const bgc = ctx.createRadialGradient(px - br * 0.35, py - br * 0.35, 1, px, py, br * 1.15);
            bgc.addColorStop(0, isGlow ? '#ffe0a0' : '#e8a04c');
            bgc.addColorStop(1, '#7a4413');
            ctx.fillStyle = bgc;
            ctx.beginPath(); ctx.arc(px, py, br, 0, Math.PI * 2); ctx.fill();
        }
        // tassel at the bottom of the U with a crescent charm
        const [tx2, ty2] = pts[Math.floor(N / 2)];
        ctx.strokeStyle = '#d6b25e';
        ctx.lineWidth = 3 * mu;
        ctx.beginPath(); ctx.moveTo(tx2, ty2 + 12 * mu); ctx.lineTo(tx2, ty2 + 40 * mu); ctx.stroke();
        ctx.fillStyle = '#d6b25e';
        ctx.beginPath();
        ctx.moveTo(tx2 - 10 * mu, ty2 + 40 * mu);
        ctx.lineTo(tx2 + 10 * mu, ty2 + 40 * mu);
        ctx.lineTo(tx2 + 6 * mu, ty2 + 58 * mu);
        ctx.lineTo(tx2 - 6 * mu, ty2 + 58 * mu);
        ctx.closePath();
        ctx.fill();
        for (let k = -3; k <= 3; k++) {
            ctx.strokeStyle = 'rgba(214, 178, 94, 0.7)';
            ctx.lineWidth = 2 * mu;
            ctx.beginPath();
            ctx.moveTo(tx2 + k * 3 * mu, ty2 + 58 * mu);
            ctx.lineTo(tx2 + k * 4.5 * mu, ty2 + 92 * mu);
            ctx.stroke();
        }
        drawCrescent(ctx, tx2, ty2 + 76 * mu, 9 * mu, 1 + 0.05 * Math.sin(t * 0.9));
        drawParticles(ctx, W, H, t, st.particles.slice(0, 16), 'rgba(255, 209, 128, 0.45)');
        drawScrim(ctx, W, H * 0.56, H * 0.44);
        drawTextBlock(ctx, W, H, H * 0.72, t, text, '#ffe3a1', [0.44, 0.96], [0.5, 0.98]);
    }
    else {
        // minaret → مآذن القاهرة: Cairo skyline of historic minarets at dusk.
        const st = stateFor('minaret', 131);
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#131c40');
        sky.addColorStop(0.55, '#43305e');
        sky.addColorStop(0.82, '#a05a52');
        sky.addColorStop(1, '#e0915a');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);
        drawStars(ctx, W, H * 0.4, t, st.stars);
        drawCrescent(ctx, W * 0.22, H * 0.13, 60 * mu, 1 + 0.05 * Math.sin(t * 0.65));
        // drifting thin clouds
        for (let i = 0; i < 3; i++) {
            const cx2 = ((t * (0.008 + i * 0.004) + i * 0.4) % 1.3 - 0.15) * W;
            const cyy = H * (0.2 + i * 0.09);
            ctx.fillStyle = 'rgba(240, 210, 190, 0.10)';
            ctx.beginPath();
            ctx.ellipse(cx2, cyy, W * 0.16, 10 * mu, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        // skyline
        const gy = H * 0.93;
        ctx.fillStyle = '#0a0a16';
        ctx.fillRect(0, gy, W, H - gy);
        // domes between the minarets
        ctx.beginPath();
        ctx.moveTo(W * 0.30, gy);
        ctx.quadraticCurveTo(W * 0.40, gy - 80 * mu, W * 0.50, gy);
        ctx.moveTo(W * 0.62, gy);
        ctx.quadraticCurveTo(W * 0.70, gy - 60 * mu, W * 0.78, gy);
        ctx.fill();
        drawSpiralMinaret(ctx, W * 0.10, gy, H * 0.26, 38 * mu, '#0a0a16');
        drawMamlukMinaret(ctx, W * 0.28, gy, H * 0.34, 42 * mu, '#0a0a16');
        drawPencilMinaret(ctx, W * 0.52, gy, H * 0.29, 26 * mu, '#0a0a16');
        drawMamlukMinaret(ctx, W * 0.68, gy, H * 0.40, 44 * mu, '#0a0a16');
        drawPencilMinaret(ctx, W * 0.90, gy, H * 0.27, 24 * mu, '#0a0a16');
        // twinkling city lights at the base
        const rnd = mulberry32(400);
        for (let i = 0; i < 30; i++) {
            const lx = rnd() * W, ly = gy - rnd() * 20 * mu;
            const tw2 = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * (1 + rnd() * 3) + rnd() * 6));
            ctx.fillStyle = `rgba(255, 196, 100, ${0.55 * tw2})`;
            ctx.fillRect(lx, ly, 3 * mu, 3 * mu);
        }
        drawParticles(ctx, W, H, t, st.particles.slice(0, 16), 'rgba(255, 209, 128, 0.5)');
        drawScrim(ctx, W, H * 0.32, H * 0.28);
        drawTextBlock(ctx, W, H, H * 0.390, t, text, '#ffe9b8', [0.14, 0.64]);
    }
}

// 1) زينة رمضان: strings of bulbs strung across a night street, a fanous hanging between them.
function sceneZeina(ctx, W, H, t, text, u, mu) {
    const st = stateFor('zeina', 311);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#070e24');
    sky.addColorStop(0.55, '#122347');
    sky.addColorStop(1, '#1e3259');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    drawStars(ctx, W, H * 0.55, t, st.stars);
    drawCrescent(ctx, W * 0.19, H * 0.11, 68 * mu, 1 + 0.05 * Math.sin(t * 0.9));
    const strings = [
        { y: H * 0.14, sag: H * 0.075, n: 8, r: 6.4 * mu, ph: 0, fanous: true },
        { y: H * 0.27, sag: H * 0.095, n: 10, r: 7.6 * mu, ph: 1.9, fanous: false },
        { y: H * 0.40, sag: H * 0.070, n: 9, r: 5.6 * mu, ph: 3.4, fanous: false }
    ];
    for (const s of strings) {
        const x0 = -W * 0.06;
        const x1 = W * 1.06;
        const pt = (p) => ({ x: x0 + (x1 - x0) * p, y: s.y + Math.sin(p * Math.PI) * s.sag });
        ctx.strokeStyle = 'rgba(226, 205, 159, 0.22)';
        ctx.lineWidth = 1.6 * mu;
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
            const q = pt(i / 40);
            if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y);
        }
        ctx.stroke();
        for (let i = 1; i < s.n; i++) {
            const p = i / s.n;
            const q = pt(p);
            const wave = 0.5 + 0.5 * Math.sin(t * 2.4 - p * 7 + s.ph);
            const gl = 0.30 + 0.70 * wave;
            const g = ctx.createRadialGradient(q.x, q.y, 1, q.x, q.y, s.r * 6);
            g.addColorStop(0, 'rgba(255, 214, 130, ' + (0.55 * gl).toFixed(3) + ')');
            g.addColorStop(1, 'rgba(255, 214, 130, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(q.x, q.y, s.r * 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 242, 206, ' + (0.20 + 0.75 * gl).toFixed(3) + ')';
            ctx.beginPath();
            ctx.arc(q.x, q.y, s.r, 0, Math.PI * 2);
            ctx.fill();
        }
        if (s.fanous) {
            const q = pt(0.80);
            drawFanousEgy(ctx, q.x, q.y, H * 0.10, mu * 1.05, 0.05 * Math.sin(t * 0.9), 0.90 + 0.10 * Math.sin(t * 2.2), t);
        }
    }
    const gy = H * 0.88;
    // far roof band, so the silhouettes read against it and no sky leaks between houses
    ctx.fillStyle = '#0b1426';
    ctx.fillRect(0, gy - H * 0.24, W, H - gy + H * 0.24);
    drawHouse(ctx, -W * 0.04, gy, W * 0.32, H * 0.17, '#04070f', 31, t);
    drawHouse(ctx, W * 0.64, gy, W * 0.36, H * 0.19, '#04070f', 33, t);
    drawHouse(ctx, W * 0.26, gy, W * 0.40, H * 0.12, '#060a14', 35, t);
    ctx.fillStyle = '#03060d';
    ctx.fillRect(0, gy, W, H - gy);
    drawParticles(ctx, W, H, t, st.particles.slice(0, 20), 'rgba(255, 214, 140, 0.55)');
    drawScrim(ctx, W, H * 0.66, H * 0.34);
    drawTextBlock(ctx, W, H, H * 0.655, t, text, '#ffe6ae', [0.42, 0.90]);
}
// 3) بوابة القاهرة: a Fatimid gate at night, warm light pouring out of the pointed arch.
function sceneGate(ctx, W, H, t, text, u, mu) {
    const st = stateFor('gate', 433);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#070c18');
    bg.addColorStop(1, '#03060d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    drawStars(ctx, W, H * 0.34, t, st.stars);
    // stone wall with two towers, seen straight on
    const wallW = W * 0.84;
    const wallX = (W - wallW) / 2;
    const wallY = H * 0.24;
    const wallH = H * 0.30;
    const wallB = wallY + wallH;
    const stone = '#1e2836';
    const stoneDark = '#151d29';
    ctx.fillStyle = stone;
    ctx.fillRect(wallX, wallY, wallW, wallH);
    ctx.fillStyle = stoneDark;
    ctx.fillRect(wallX - W * 0.025, wallY - H * 0.085, wallW * 0.19, wallH + H * 0.085);
    ctx.fillRect(wallX + wallW - wallW * 0.165, wallY - H * 0.085, wallW * 0.19, wallH + H * 0.085);
    // crenellations
    ctx.fillStyle = stoneDark;
    const cw = wallW / 11;
    for (let i = 0; i < 11; i++) ctx.fillRect(wallX + i * cw + cw * 0.18, wallY - H * 0.028, cw * 0.64, H * 0.030);
    for (let i = 0; i < 3; i++) {
        ctx.fillRect(wallX - W * 0.020 + i * cw * 0.62, wallY - H * 0.112, cw * 0.42, H * 0.030);
        ctx.fillRect(wallX + wallW - wallW * 0.160 + i * cw * 0.62, wallY - H * 0.112, cw * 0.42, H * 0.030);
    }
    // stone courses and joints
    ctx.strokeStyle = 'rgba(226, 205, 159, 0.09)';
    ctx.lineWidth = 1.3 * mu;
    for (let i = 1; i < 6; i++) {
        const yy = wallY + (wallH / 6) * i;
        ctx.beginPath();
        ctx.moveTo(wallX, yy);
        ctx.lineTo(wallX + wallW, yy);
        ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(226, 205, 159, 0.06)';
    for (let i = 0; i < 9; i++) {
        const xx = wallX + (wallW / 9) * (i + 0.5);
        ctx.beginPath();
        ctx.moveTo(xx, wallY);
        ctx.lineTo(xx, wallB);
        ctx.stroke();
    }
    // arrow slits in the towers
    ctx.fillStyle = '#080d15';
    for (const tx of [wallX - W * 0.005, wallX + wallW - wallW * 0.105]) {
        ctx.fillRect(tx, wallY - H * 0.045, 6 * mu, H * 0.05);
    }
    // the pointed arch opening
    const aw = wallW * 0.27;
    const ah = wallH * 0.78;
    ctx.save();
    archPath(ctx, W / 2, wallB, aw, ah);
    const inner = ctx.createLinearGradient(0, wallB - ah, 0, wallB);
    inner.addColorStop(0, '#1a1109');
    inner.addColorStop(0.45, 'rgba(140, 84, 30, 0.55)');
    inner.addColorStop(1, 'rgba(255, 178, 92, 0.80)');
    ctx.fillStyle = inner;
    ctx.fill();
    ctx.clip();
    // light shaft sweeping inside the arch
    const sweep = ((t * 0.13) % 1.7 - 0.35) * aw;
    const shaft = ctx.createLinearGradient(W / 2 + sweep - aw * 0.26, 0, W / 2 + sweep + aw * 0.26, 0);
    shaft.addColorStop(0, 'rgba(255, 244, 214, 0)');
    shaft.addColorStop(0.5, 'rgba(255, 244, 214, 0.30)');
    shaft.addColorStop(1, 'rgba(255, 244, 214, 0)');
    ctx.fillStyle = shaft;
    ctx.fillRect(W / 2 - aw, wallB - ah, aw * 2, ah);
    ctx.restore();
    // stone rim and gold inner line around the arch
    ctx.strokeStyle = '#2b374a';
    ctx.lineWidth = 11 * mu;
    archPath(ctx, W / 2, wallB, aw, ah);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(228, 199, 131, 0.72)';
    ctx.lineWidth = 3 * mu;
    archPath(ctx, W / 2, wallB, aw * 0.90, ah * 0.94);
    ctx.stroke();
    // hanging fanous in the arch
    drawFanousEgy(ctx, W / 2, wallB - ah * 0.94, ah * 0.17, mu * 1.15, 0.05 * Math.sin(t * 0.9), 0.9 + 0.1 * Math.sin(t * 2.1), t);
    // glow spilling onto the street
    const spill = ctx.createRadialGradient(W / 2, wallB, 10, W / 2, wallB, W * 0.62);
    spill.addColorStop(0, 'rgba(255, 186, 104, ' + (0.24 + 0.04 * Math.sin(t * 1.4)).toFixed(3) + ')');
    spill.addColorStop(1, 'rgba(255, 186, 104, 0)');
    ctx.fillStyle = spill;
    ctx.beginPath();
    ctx.arc(W / 2, wallB, W * 0.62, 0, Math.PI * 2);
    ctx.fill();
    // street
    const streetG = ctx.createLinearGradient(0, wallB, 0, H);
    streetG.addColorStop(0, '#0a0e17');
    streetG.addColorStop(1, '#02040a');
    ctx.fillStyle = streetG;
    ctx.fillRect(0, wallB, W, H - wallB);
    drawParticles(ctx, W, H, t, st.particles.slice(0, 22), 'rgba(255, 214, 140, 0.55)');
    drawScrim(ctx, W, H * 0.75, H * 0.30);
    drawTextBlock(ctx, W, H, H * 0.735, t, text, '#ffe6ae', [0.66, 0.97]);
}
// 4) ليلة القدر: a meteor sky over a low mosque skyline, a shaft of light coming down.
function sceneQadr(ctx, W, H, t, text, u, mu) {
    const st = stateFor('qadr', 467);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#04081b');
    sky.addColorStop(0.55, '#0a1436');
    sky.addColorStop(1, '#14224a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    drawStars(ctx, W, H * 0.78, t, st.stars);
    const halo = ctx.createRadialGradient(W / 2, H * 0.16, 10, W / 2, H * 0.16, H * 0.62);
    halo.addColorStop(0, 'rgba(255, 226, 160, ' + (0.14 + 0.05 * Math.sin(t * 0.9)).toFixed(3) + ')');
    halo.addColorStop(1, 'rgba(255, 226, 160, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);
    drawCrescent(ctx, W * 0.78, H * 0.13, 60 * mu, 1 + 0.06 * Math.sin(t * 0.8));
    const rnd = mulberry32(907);
    for (let i = 0; i < 7; i++) {
        const period = 2.6 + rnd() * 2.4;
        const ph = rnd() * period;
        const sx = W * (0.05 + rnd() * 0.9);
        const sy = H * (0.05 + rnd() * 0.36);
        const len = (150 + rnd() * 170) * mu;
        const ang = Math.PI * (0.14 + rnd() * 0.12);
        const p = ((t + ph) % period) / 1.05;
        if (p > 1) continue;
        const x2 = sx + Math.cos(ang) * len * p;
        const y2 = sy + Math.sin(ang) * len * p;
        const x1 = x2 - Math.cos(ang) * len * 0.24;
        const y1 = y2 - Math.sin(ang) * len * 0.24;
        const g = ctx.createLinearGradient(x1, y1, x2, y2);
        g.addColorStop(0, 'rgba(255, 240, 200, 0)');
        g.addColorStop(1, 'rgba(255, 248, 224, ' + (0.9 * Math.sin(Math.PI * p)).toFixed(3) + ')');
        ctx.strokeStyle = g;
        ctx.lineWidth = 2.6 * mu;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
    }
    const gy = H * 0.86;
    ctx.fillStyle = '#040814';
    ctx.fillRect(0, gy, W, H - gy);
    ctx.beginPath();
    ctx.moveTo(W * 0.26, gy);
    ctx.quadraticCurveTo(W * 0.36, gy - 78 * mu, W * 0.46, gy);
    ctx.moveTo(W * 0.58, gy);
    ctx.quadraticCurveTo(W * 0.66, gy - 58 * mu, W * 0.74, gy);
    ctx.fill();
    drawPencilMinaret(ctx, W * 0.13, gy, H * 0.22, 22 * mu, '#040814');
    drawMamlukMinaret(ctx, W * 0.33, gy, H * 0.29, 32 * mu, '#040814');
    // dome between the minarets
    ctx.fillStyle = '#040814';
    ctx.beginPath();
    ctx.ellipse(W * 0.63, gy - 10 * mu, W * 0.15, H * 0.085, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(W * 0.63 - W * 0.15, gy - 10 * mu, W * 0.30, 10 * mu);
    ctx.beginPath();
    ctx.arc(W * 0.63, gy - H * 0.085 - 8 * mu, 4 * mu, 0, Math.PI * 2);
    ctx.fill();
    drawMamlukMinaret(ctx, W * 0.86, gy, H * 0.32, 34 * mu, '#040814');
    const rnd2 = mulberry32(913);
    for (let i = 0; i < 26; i++) {
        const lx = rnd2() * W;
        const ly = gy - rnd2() * 18 * mu;
        const tw = 0.5 + 0.5 * Math.sin(t * (1 + rnd2() * 3) + rnd2() * 6);
        ctx.fillStyle = 'rgba(255, 196, 100, ' + (0.5 * tw).toFixed(3) + ')';
        ctx.fillRect(lx, ly, 3 * mu, 3 * mu);
    }
    drawParticles(ctx, W, H, t, st.particles.slice(0, 18), 'rgba(255, 224, 170, 0.55)');
    drawScrim(ctx, W, H * 0.52, H * 0.36);
    drawTextBlock(ctx, W, H, H * 0.515, t, text, '#ffe9b8', [0.26, 0.80]);
}
// 5) نجمة الزخرفة: an eight-point star medallion turning over a counter-turning twin.
function sceneNajma(ctx, W, H, t, text, u, mu) {
    const st = stateFor('najma', 509);
    const bg = ctx.createRadialGradient(W / 2, H * 0.40, 10, W / 2, H * 0.46, Math.max(W, H) * 0.88);
    bg.addColorStop(0, '#0e3327');
    bg.addColorStop(1, '#03100c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const cx = W / 2;
    const cy = H * 0.325;
    const R = Math.min(W * 0.37, H * 0.225);
    for (let i = 0; i < 3; i++) {
        const pr = R * (1.16 + i * 0.20) * (1 + 0.02 * Math.sin(t * 1.2 + i));
        ctx.strokeStyle = 'rgba(228, 199, 131, ' + (0.16 - i * 0.04).toFixed(3) + ')';
        ctx.lineWidth = 2 * mu;
        ctx.beginPath();
        ctx.arc(cx, cy, pr, 0, Math.PI * 2);
        ctx.stroke();
    }
    starPath(ctx, cx, cy, R, R * 0.62, 8, t * 0.25);
    ctx.fillStyle = 'rgba(228, 199, 131, 0.07)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(228, 199, 131, 0.85)';
    ctx.lineWidth = 3.6 * mu;
    ctx.stroke();
    starPath(ctx, cx, cy, R * 0.60, R * 0.31, 8, -t * 0.40 + 0.4);
    ctx.strokeStyle = 'rgba(150, 220, 180, 0.75)';
    ctx.lineWidth = 2.6 * mu;
    ctx.stroke();
    starPath(ctx, cx, cy, R * 0.26, R * 0.12, 8, t * 0.6 + 0.2);
    ctx.strokeStyle = 'rgba(255, 236, 190, 0.6)';
    ctx.lineWidth = 2 * mu;
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
        const a = t * 0.55 + i * Math.PI / 4;
        const rr = R * 1.16;
        ctx.fillStyle = 'rgba(255, 236, 190, 0.9)';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 3.4 * mu, 0, Math.PI * 2);
        ctx.fill();
    }
    drawParticles(ctx, W, H, t, st.particles.slice(0, 18), 'rgba(255, 226, 160, 0.5)');
    drawScrim(ctx, W, H * 0.74, H * 0.30);
    drawTextBlock(ctx, W, H, H * 0.735, t, text, '#ffe6ae', [0.60, 0.95], null, { panel: true });
}
// 6) قناديل المسجد: brass lamps swinging at different heights in front of glowing niches.
function sceneQandeel(ctx, W, H, t, text, u, mu) {
    const st = stateFor('qandeel', 547);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1b1207');
    bg.addColorStop(0.62, '#0d0a05');
    bg.addColorStop(1, '#060403');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const floorY = H * 0.90;
    for (let i = 0; i < 3; i++) {
        const nx = W * (0.5 + (i - 1) * 0.30);
        const nw = W * 0.21;
        const nh = H * 0.40;
        const g = ctx.createRadialGradient(nx, floorY - H * 0.18, 4, nx, floorY - H * 0.18, nw * 1.1);
        g.addColorStop(0, 'rgba(255, 196, 110, ' + (0.15 + 0.05 * Math.sin(t * 1.4 + i * 1.7)).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255, 196, 110, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(nx - nw * 1.4, floorY - H * 0.5, nw * 2.8, H * 0.5);
        ctx.strokeStyle = 'rgba(214, 178, 94, ' + (0.20 + 0.07 * Math.sin(t * 1.1 + i)).toFixed(3) + ')';
        ctx.lineWidth = 3 * mu;
        archPath(ctx, nx, floorY - H * 0.05, nw, nh);
        ctx.stroke();
    }
    drawLantern(ctx, W * 0.30, -10, H * 0.12, mu * 0.95, 0.05 * Math.sin(t * 0.8), 0.9 + 0.1 * Math.sin(t * 2.1));
    drawLantern(ctx, W * 0.50, -10, H * 0.20, mu * 1.10, 0.04 * Math.sin(t * 0.7 + 1.6), 0.9 + 0.1 * Math.sin(t * 1.9 + 1));
    drawLantern(ctx, W * 0.71, -10, H * 0.09, mu * 0.85, 0.06 * Math.sin(t * 0.9 + 3), 0.9 + 0.1 * Math.sin(t * 2.3 + 2));
    ctx.fillStyle = 'rgba(214, 178, 94, 0.06)';
    ctx.fillRect(0, floorY, W, H - floorY);
    drawParticles(ctx, W, H, t, st.particles.slice(0, 20), 'rgba(255, 214, 140, 0.5)');
    drawScrim(ctx, W, H * 0.60, H * 0.34);
    drawTextBlock(ctx, W, H, H * 0.595, t, text, '#ffe9b8', [0.34, 0.86], null, { panel: true });
}
// 7) سجادة الصلاة: a prayer rug in perspective, a band of window light crossing it.
function sceneSajjada(ctx, W, H, t, text, u, mu) {
    const st = stateFor('sajjada', 587);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0a2018');
    bg.addColorStop(1, '#04100b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // a soft lamp glow from above
    const lamp = ctx.createRadialGradient(W * 0.5, H * 0.04, 10, W * 0.5, H * 0.04, H * 0.55);
    lamp.addColorStop(0, 'rgba(255, 206, 130, ' + (0.16 + 0.04 * Math.sin(t * 1.1)).toFixed(3) + ')');
    lamp.addColorStop(1, 'rgba(255, 206, 130, 0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, W, H);
    const topY = H * 0.20;
    const botY = H * 0.97;
    const topW = W * 0.60;
    const botW = W * 0.98;
    const rugPath = (w1, w2, y1, y2) => {
        ctx.beginPath();
        ctx.moveTo(W / 2 - w1 / 2, y1);
        ctx.lineTo(W / 2 + w1 / 2, y1);
        ctx.lineTo(W / 2 + w2 / 2, y2);
        ctx.lineTo(W / 2 - w2 / 2, y2);
        ctx.closePath();
    };
    rugPath(topW, botW, topY, botY);
    const rg = ctx.createLinearGradient(0, topY, 0, botY);
    rg.addColorStop(0, '#0e3f2e');
    rg.addColorStop(0.5, '#0a2e22');
    rg.addColorStop(1, '#07211a');
    ctx.fillStyle = rg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(228, 199, 131, 0.55)';
    ctx.lineWidth = 3.4 * mu;
    ctx.stroke();
    rugPath(topW * 0.86, botW * 0.88, topY + H * 0.045, botY - H * 0.045);
    ctx.strokeStyle = 'rgba(228, 199, 131, 0.30)';
    ctx.lineWidth = 2 * mu;
    ctx.stroke();
    // mihrab medallion
    const mx = W / 2;
    const mBase = botY - H * 0.10;
    const mW = botW * 0.42;
    const mH = H * 0.34;
    archPath(ctx, mx, mBase, mW, mH);
    ctx.fillStyle = 'rgba(228, 199, 131, 0.07)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(236, 208, 142, 0.78)';
    ctx.lineWidth = 4.0 * mu;
    ctx.stroke();
    starPath(ctx, mx, mBase - mH * 0.42, mW * 0.20, mW * 0.10, 8, Math.PI / 8 + t * 0.12);
    ctx.strokeStyle = 'rgba(150, 220, 180, 0.55)';
    ctx.lineWidth = 2 * mu;
    ctx.stroke();
    // woven border: diamonds marching round the field
    const ins1 = { y1: topY + H * 0.045, y2: botY - H * 0.045 };
    const leftAt = (q) => W / 2 - (topW * 0.86 + (botW * 0.88 - topW * 0.86) * q) / 2;
    const rightAt = (q) => W / 2 + (topW * 0.86 + (botW * 0.88 - topW * 0.86) * q) / 2;
    const yAt = (q) => ins1.y1 + (ins1.y2 - ins1.y1) * q;
    const diamond = (x, y, r, rot) => {
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
            const a = rot + k * Math.PI / 2;
            const px = x + Math.cos(a) * r;
            const py = y + Math.sin(a) * r * 0.85;
            if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
    };
    ctx.lineWidth = 3.0 * mu;
    for (let i = 0; i < 9; i++) {
        const q = (i + 0.5) / 9;
        const r = (3.2 + 3.4 * q) * mu * 1.7;
        ctx.strokeStyle = 'rgba(236, 208, 142, ' + (0.42 + 0.22 * q).toFixed(3) + ')';
        diamond(leftAt(q) + r * 1.9, yAt(q), r, Math.PI / 4 + t * 0.05);
        diamond(rightAt(q) - r * 1.9, yAt(q), r, Math.PI / 4 - t * 0.05);
    }
    for (let i = 1; i < 6; i++) {
        const qx = i / 6;
        const x = leftAt(0.06) + (rightAt(0.06) - leftAt(0.06)) * qx;
        diamond(x, yAt(0.06), 5.4 * mu, Math.PI / 4);
        const x2 = leftAt(0.94) + (rightAt(0.94) - leftAt(0.94)) * qx;
        diamond(x2, yAt(0.94), 7.0 * mu, Math.PI / 4);
    }
    // side fringe
    ctx.strokeStyle = 'rgba(236, 208, 142, 0.52)';
    ctx.lineWidth = 2.6 * mu;
    for (let i = 1; i < 14; i++) {
        const q = i / 14;
        const y = topY + (botY - topY) * q;
        const out = (2.6 + 2.2 * q) * mu * 2;
        for (const side of [-1, 1]) {
            const ex = side < 0 ? leftAt(q) : rightAt(q);
            const dir = side * (1 - q) * 1.1 + side * 0.55;
            ctx.beginPath();
            ctx.moveTo(ex, y);
            ctx.lineTo(ex + dir * out, y + out * 0.35);
            ctx.stroke();
        }
    }
    // a small lamp hanging inside the mihrab
    const lampY = mBase - mH * 0.62;
    ctx.strokeStyle = 'rgba(228, 199, 131, 0.40)';
    ctx.lineWidth = 1.4 * mu;
    ctx.beginPath();
    ctx.moveTo(mx, mBase - mH * 0.97);
    ctx.lineTo(mx, lampY - 6 * mu);
    ctx.stroke();
    const lampG = ctx.createRadialGradient(mx, lampY, 1, mx, lampY, mW * 0.42);
    lampG.addColorStop(0, 'rgba(255, 214, 140, ' + (0.34 + 0.10 * Math.sin(t * 1.8)).toFixed(3) + ')');
    lampG.addColorStop(1, 'rgba(255, 214, 140, 0)');
    ctx.fillStyle = lampG;
    ctx.beginPath();
    ctx.arc(mx, lampY, mW * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 232, 180, 0.85)';
    ctx.beginPath();
    ctx.moveTo(mx - 5 * mu, lampY - 5 * mu);
    ctx.lineTo(mx + 5 * mu, lampY - 5 * mu);
    ctx.lineTo(mx + 3.4 * mu, lampY + 5 * mu);
    ctx.lineTo(mx - 3.4 * mu, lampY + 5 * mu);
    ctx.closePath();
    ctx.fill();
    // a band of light crossing the rug
    ctx.save();
    rugPath(topW, botW, topY, botY);
    ctx.clip();
    const bandX = ((t * 0.10) % 1.5 - 0.25) * W;
    const band = ctx.createLinearGradient(bandX - W * 0.16, 0, bandX + W * 0.16, 0);
    band.addColorStop(0, 'rgba(255, 240, 200, 0)');
    band.addColorStop(0.5, 'rgba(255, 240, 200, 0.10)');
    band.addColorStop(1, 'rgba(255, 240, 200, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(bandX - W * 0.2, topY, W * 0.4, botY - topY);
    ctx.restore();
    // tassels on the near edge
    ctx.strokeStyle = 'rgba(228, 199, 131, 0.45)';
    ctx.lineWidth = 2 * mu;
    for (let i = 0; i <= 16; i++) {
        const x = W / 2 - botW / 2 + (botW / 16) * i;
        ctx.beginPath();
        ctx.moveTo(x, botY);
        ctx.lineTo(x + (x - W / 2) * 0.01, botY + H * 0.018);
        ctx.stroke();
    }
    drawParticles(ctx, W, H, t, st.particles.slice(0, 20), 'rgba(255, 226, 160, 0.45)');
    drawScrim(ctx, W, H * 0.56, H * 0.34);
    drawTextBlock(ctx, W, H, H * 0.555, t, text, '#ffe9b8', [0.30, 0.82], null, { panel: true });
}

// 8) المسحراتي: the drummer walking the street before dawn, lantern glow behind him.
function sceneMesaharaty(ctx, W, H, t, text, u, mu) {
    const st = stateFor('mesaharaty', 631);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#050c1e');
    sky.addColorStop(0.55, '#0b1a33');
    sky.addColorStop(1, '#16294a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    drawStars(ctx, W, H * 0.46, t, st.stars);
    drawCrescent(ctx, W * 0.82, H * 0.09, 52 * mu, 1 + 0.05 * Math.sin(t * 0.8));
    const gy = H * 0.645;
    // far band and houses
    ctx.fillStyle = '#0a1322';
    ctx.fillRect(0, gy - H * 0.16, W, H - gy + H * 0.16);
    drawHouse(ctx, -W * 0.08, gy, W * 0.34, H * 0.13, '#050a14', 41, t);
    drawHouse(ctx, W * 0.74, gy, W * 0.36, H * 0.14, '#050a14', 43, t);
    ctx.fillStyle = '#03060d';
    ctx.fillRect(0, gy, W, H - gy);
    // warm pool of light on the street where he walks
    const walk = Math.sin(t * 0.42);
    const fx = W * (0.5 + 0.085 * walk);
    const pool = ctx.createRadialGradient(fx, gy - H * 0.10, 6, fx, gy - H * 0.10, W * 0.62);
    pool.addColorStop(0, 'rgba(255, 198, 112, ' + (0.26 + 0.05 * Math.sin(t * 1.6)).toFixed(3) + ')');
    pool.addColorStop(0.55, 'rgba(255, 186, 96, 0.09)');
    pool.addColorStop(1, 'rgba(255, 186, 96, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(fx, gy - H * 0.10, W * 0.62, 0, Math.PI * 2);
    ctx.fill();
    // the drummer
    const sFig = H * 0.00245;
    drawMesaharaty(ctx, fx, gy - 2 * mu, sFig, t, '#05080f');
    // his lantern, swinging from the raised hand
    const handX = fx - 40 * sFig;
    const handY = gy - 99 * sFig;
    drawFanousEgy(ctx, handX - 2 * mu, handY + 20 * sFig, H * 0.085, mu * 0.80, 0.12 * Math.sin(t * 2.1), 0.95 + 0.05 * Math.sin(t * 3.1), t);
    drawParticles(ctx, W, H, t, st.particles.slice(0, 20), 'rgba(255, 214, 140, 0.55)');
    drawScrim(ctx, W, H * 0.80, H * 0.26);
    drawTextBlock(ctx, W, H, H * 0.785, t, text, '#ffe6ae', [0.52, 0.96]);
}
// 9) الخيامية: the appliqué tent panel of the Street of the Tentmakers, colours breathing.
function sceneKhayamiya(ctx, W, H, t, text, u, mu) {
    drawKhayamiya(ctx, W, H, t);
    // darken the middle band so the words sit clean
    const sh = ctx.createLinearGradient(0, H * 0.34, 0, H * 0.86);
    sh.addColorStop(0, 'rgba(6, 10, 8, 0)');
    sh.addColorStop(0.45, 'rgba(6, 10, 8, 0.80)');
    sh.addColorStop(1, 'rgba(6, 10, 8, 0)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, H * 0.34, W, H * 0.52);
    // gold frame inside the edge
    ctx.strokeStyle = 'rgba(240, 226, 196, 0.55)';
    ctx.lineWidth = 3 * mu;
    ctx.strokeRect(W * 0.045, H * 0.045, W * 0.91, H * 0.91);
    ctx.strokeStyle = 'rgba(201, 138, 31, 0.75)';
    ctx.lineWidth = 6 * mu;
    ctx.strokeRect(W * 0.075, H * 0.075, W * 0.85, H * 0.85);
    drawTextBlock(ctx, W, H, H * 0.585, t, text, '#ffe9b8', [0.30, 0.86], null, { panel: true });
}

function wisp(ctx, x, y, h, w, t, ph, alpha) {
    ctx.beginPath();
    for (let i = 0; i <= 22; i++) {
        const p = i / 22;
        const yy = y - h * p;
        const xx = x + Math.sin(p * 3.2 + t * 0.8 + ph) * w * (0.25 + p) + Math.sin(p * 6.4 - t * 1.2 + ph) * w * 0.14 * p;
        if (i) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy);
    }
    ctx.strokeStyle = 'rgba(236, 226, 208, ' + alpha.toFixed(3) + ')';
    ctx.lineWidth = w * 0.34;
    ctx.lineCap = 'round';
    ctx.stroke();
}
// 7) المبخرة: a brass incense burner with smoke curling up through the dark.
function sceneMabkhara(ctx, W, H, t, text, u, mu) {
    const st = stateFor('mabkhara', 719);
    const bg = ctx.createRadialGradient(W / 2, H * 0.52, 20, W / 2, H * 0.55, Math.max(W, H) * 0.85);
    bg.addColorStop(0, '#1d1408');
    bg.addColorStop(0.55, '#0d0a05');
    bg.addColorStop(1, '#050403');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // warm glow behind the burner
    const glow = ctx.createRadialGradient(W / 2, H * 0.60, 8, W / 2, H * 0.60, W * 0.55);
    glow.addColorStop(0, 'rgba(255, 186, 100, ' + (0.20 + 0.04 * Math.sin(t * 1.7)).toFixed(3) + ')');
    glow.addColorStop(1, 'rgba(255, 186, 100, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    const baseY = H * 0.78;
    const cx = W / 2;
    const s = W * 0.30;
    // smoke first, behind the burner mouth
    for (let i = 0; i < 5; i++) {
        const ph = i * 1.7;
        const a = 0.10 + 0.07 * Math.sin(t * 0.9 + i);
        wisp(ctx, cx + Math.sin(t * 0.5 + ph) * s * 0.10, baseY - s * 0.62, H * (0.26 + 0.05 * i), s * 0.13, t, ph, Math.max(0.03, a));
    }
    // bowl
    const bowl = ctx.createLinearGradient(cx - s, 0, cx + s, 0);
    bowl.addColorStop(0, '#5c3d15');
    bowl.addColorStop(0.35, '#e6b768');
    bowl.addColorStop(0.6, '#8a5f24');
    bowl.addColorStop(1, '#3d2708');
    ctx.fillStyle = bowl;
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.55, baseY - s * 0.62);
    ctx.quadraticCurveTo(cx - s * 0.70, baseY - s * 0.12, cx - s * 0.30, baseY - s * 0.02);
    ctx.lineTo(cx + s * 0.30, baseY - s * 0.02);
    ctx.quadraticCurveTo(cx + s * 0.70, baseY - s * 0.12, cx + s * 0.55, baseY - s * 0.62);
    ctx.closePath();
    ctx.fill();
    // rim
    ctx.strokeStyle = 'rgba(255, 222, 160, 0.85)';
    ctx.lineWidth = 4 * mu;
    ctx.beginPath();
    ctx.ellipse(cx, baseY - s * 0.62, s * 0.55, s * 0.11, 0, 0, Math.PI * 2);
    ctx.stroke();
    // lid dome with pierced holes
    ctx.fillStyle = '#a9742c';
    ctx.beginPath();
    ctx.ellipse(cx, baseY - s * 0.64, s * 0.40, s * 0.26, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 214, 140, ' + (0.55 + 0.2 * Math.sin(t * 2.2)).toFixed(3) + ')';
    for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc(cx + i * s * 0.13, baseY - s * 0.70, 2.2 * mu, 0, Math.PI * 2);
        ctx.fill();
    }
    // finial
    ctx.fillStyle = '#e6b768';
    ctx.beginPath();
    ctx.arc(cx, baseY - s * 0.93, s * 0.06, 0, Math.PI * 2);
    ctx.fill();
    // stem and foot
    ctx.fillStyle = '#7d5520';
    ctx.fillRect(cx - s * 0.10, baseY - s * 0.02, s * 0.20, s * 0.16);
    ctx.beginPath();
    ctx.ellipse(cx, baseY + s * 0.16, s * 0.34, s * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
    // embers in the bowl
    ctx.fillStyle = 'rgba(255, 150, 60, ' + (0.5 + 0.3 * Math.sin(t * 3.1)).toFixed(3) + ')';
    ctx.beginPath();
    ctx.ellipse(cx, baseY - s * 0.60, s * 0.34, s * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
    drawParticles(ctx, W, H, t, st.particles.slice(0, 16), 'rgba(255, 214, 150, 0.5)');
    drawScrim(ctx, W, H * 0.90, H * 0.24);
    drawTextBlock(ctx, W, H, H * 0.855, t, text, '#ffe9b8', [0.70, 0.98], null, { panel: true });
}
// 8) الأهرامات: the pyramids at dusk, a camel and palms on the sand.
function scenePyramids(ctx, W, H, t, text, u, mu) {
    const st = stateFor('pyramids', 727);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0a1230');
    sky.addColorStop(0.40, '#20264f');
    sky.addColorStop(0.66, '#7a4a48');
    sky.addColorStop(0.82, '#c8803f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    drawStars(ctx, W, H * 0.42, t, st.stars);
    drawCrescent(ctx, W * 0.20, H * 0.13, 46 * mu, 1 + 0.05 * Math.sin(t * 0.8));
    // sun glow on the horizon
    const sun = ctx.createRadialGradient(W * 0.70, H * 0.80, 6, W * 0.70, H * 0.80, W * 0.55);
    sun.addColorStop(0, 'rgba(255, 190, 110, ' + (0.35 + 0.05 * Math.sin(t * 0.9)).toFixed(3) + ')');
    sun.addColorStop(1, 'rgba(255, 190, 110, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, H * 0.45, W, H * 0.45);
    const baseY = H * 0.845;
    // sand
    const sand = ctx.createLinearGradient(0, baseY - H * 0.06, 0, H);
    sand.addColorStop(0, '#8a5a30');
    sand.addColorStop(1, '#3a2414');
    ctx.fillStyle = sand;
    ctx.fillRect(0, baseY - H * 0.06, W, H - baseY + H * 0.06);
    const pyr = (x, by, w, h, lit, dark) => {
        ctx.fillStyle = lit;
        ctx.beginPath();
        ctx.moveTo(x, by - h);
        ctx.lineTo(x - w * 0.5, by);
        ctx.lineTo(x, by);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.moveTo(x, by - h);
        ctx.lineTo(x + w * 0.5, by);
        ctx.lineTo(x, by);
        ctx.closePath();
        ctx.fill();
    };
    pyr(W * 0.28, baseY, W * 0.40, H * 0.215, '#b07a46', '#2a1c33');
    pyr(W * 0.58, baseY, W * 0.31, H * 0.165, '#c08a52', '#31213c');
    pyr(W * 0.78, baseY, W * 0.21, H * 0.110, '#a97440', '#2a1c33');
    // palms and a camel on the sand
    const palm = (x, by, h, s) => {
        ctx.strokeStyle = '#150e14';
        ctx.lineWidth = 4 * s;
        ctx.beginPath();
        ctx.moveTo(x, by);
        ctx.quadraticCurveTo(x + 3 * s, by - h * 0.6, x, by - h);
        ctx.stroke();
        ctx.strokeStyle = '#1b1220';
        for (let i = 0; i < 6; i++) {
            const a = -Math.PI * 0.9 + i * 0.42;
            ctx.lineWidth = 3 * s;
            ctx.beginPath();
            ctx.moveTo(x, by - h);
            ctx.quadraticCurveTo(x + Math.cos(a) * 22 * s, by - h + Math.sin(a) * 22 * s, x + Math.cos(a) * 40 * s, by - h + Math.sin(a) * 40 * s + 8 * s);
            ctx.stroke();
        }
    };
    palm(W * 0.09, baseY + H * 0.02, H * 0.20, mu * 1.5);
    palm(W * 0.93, baseY + H * 0.03, H * 0.16, mu * 1.3);
    // camel silhouette
    ctx.fillStyle = '#150e14';
    const cxx = W * 0.50 + Math.sin(t * 0.25) * W * 0.06;
    const cyy = baseY + H * 0.045;
    const cs = mu * 1.6;
    ctx.beginPath();
    ctx.ellipse(cxx, cyy - 26 * cs, 30 * cs, 14 * cs, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cxx, cyy - 38 * cs, 12 * cs, 10 * cs, 0, Math.PI, 0);
    ctx.fill();
    ctx.lineWidth = 4 * cs;
    ctx.strokeStyle = '#150e14';
    ctx.beginPath();
    ctx.moveTo(cxx + 26 * cs, cyy - 30 * cs);
    ctx.lineTo(cxx + 40 * cs, cyy - 44 * cs);
    ctx.lineTo(cxx + 46 * cs, cyy - 40 * cs);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(cxx + (i < 2 ? -18 : 14) * cs, cyy - 18 * cs);
        ctx.lineTo(cxx + (i < 2 ? -20 : 12) * cs + (i % 2 ? 4 : -4) * cs, cyy);
        ctx.stroke();
    }
    drawParticles(ctx, W, H, t, st.particles.slice(0, 14), 'rgba(255, 226, 170, 0.45)');
    drawScrim(ctx, W, H * 0.50, H * 0.28);
    drawTextBlock(ctx, W, H, H * 0.44, t, text, '#ffe9b8', [0.22, 0.78], null, { panel: true });
}
// 9) الجامع نهارًا: white stone, a gold dome and two minarets under a bright sky.
function sceneDayMosque(ctx, W, H, t, text, u, mu) {
    const st = stateFor('daymosque', 733);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#9fc9e6');
    sky.addColorStop(0.45, '#cfe4ef');
    sky.addColorStop(0.72, '#f2e7cf');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // sun
    const sun = ctx.createRadialGradient(W * 0.78, H * 0.16, 8, W * 0.78, H * 0.16, W * 0.55);
    sun.addColorStop(0, 'rgba(255, 248, 220, ' + (0.75 + 0.05 * Math.sin(t * 0.7)).toFixed(3) + ')');
    sun.addColorStop(1, 'rgba(255, 248, 220, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, W, H);
    // drifting clouds
    for (let i = 0; i < 4; i++) {
        const cxx = ((t * (7 + i * 3) + i * 220) % (W + 320)) - 160;
        const cyy = H * (0.10 + i * 0.06);
        const cs = W * (0.13 + 0.04 * i);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        for (let k = 0; k < 3; k++) {
            ctx.beginPath();
            ctx.ellipse(cxx + k * cs * 0.45, cyy + Math.sin(k + i) * cs * 0.08, cs * (0.5 - k * 0.09), cs * 0.24, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    // distant city
    ctx.fillStyle = 'rgba(150, 170, 180, 0.55)';
    for (let i = 0; i < 9; i++) {
        const bw = W * (0.06 + 0.04 * ((i * 7) % 3));
        const bh = H * (0.04 + 0.03 * ((i * 5) % 4));
        ctx.fillRect(W * (i / 9), H * 0.60 - bh, bw, bh + H * 0.02);
    }
    const baseY = H * 0.74;
    // mosque body
    const cx = W / 2;
    const bodyW = W * 0.62;
    ctx.fillStyle = '#f4ecdd';
    ctx.fillRect(cx - bodyW / 2, baseY - H * 0.16, bodyW, H * 0.16);
    ctx.fillStyle = 'rgba(180, 170, 150, 0.30)';
    ctx.fillRect(cx - bodyW / 2, baseY - H * 0.16, bodyW, H * 0.012);
    // arcade of arches on the body
    for (let i = 0; i < 5; i++) {
        const ax = cx - bodyW / 2 + bodyW * (0.09 + i * 0.205);
        ctx.fillStyle = 'rgba(120, 128, 120, 0.35)';
        archPath(ctx, ax, baseY - H * 0.015, bodyW * 0.12, H * 0.10);
        ctx.fill();
    }
    // dome
    const dr = W * 0.20;
    const domeY = baseY - H * 0.16;
    const dg = ctx.createLinearGradient(cx - dr, domeY - dr, cx + dr, domeY);
    dg.addColorStop(0, '#ffe6a8');
    dg.addColorStop(0.5, '#e2b969');
    dg.addColorStop(1, '#a67c35');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.ellipse(cx, domeY, dr, dr * 0.95, 0, Math.PI, 0);
    ctx.fill();
    // drum
    ctx.fillStyle = '#efe4d0';
    ctx.fillRect(cx - dr * 0.92, domeY, dr * 1.84, H * 0.022);
    // finial
    ctx.strokeStyle = 'rgba(180, 140, 60, 0.95)';
    ctx.lineWidth = 4 * mu;
    ctx.beginPath();
    ctx.moveTo(cx, domeY - dr * 0.95);
    ctx.lineTo(cx, domeY - dr * 1.20);
    ctx.stroke();
    drawCrescent(ctx, cx + dr * 0.06, domeY - dr * 1.26, dr * 0.12, 0.9);
    // two minarets
    for (const side of [-1, 1]) {
        const mx = cx + side * W * 0.33;
        ctx.fillStyle = '#f6efe1';
        ctx.fillRect(mx - W * 0.022, baseY - H * 0.44, W * 0.044, H * 0.44);
        ctx.fillStyle = 'rgba(170, 160, 140, 0.35)';
        ctx.fillRect(mx + W * 0.008, baseY - H * 0.44, W * 0.014, H * 0.44);
        // balcony
        ctx.fillStyle = '#efe4d0';
        ctx.fillRect(mx - W * 0.034, baseY - H * 0.32, W * 0.068, H * 0.016);
        // cap
        ctx.fillStyle = '#dfb869';
        ctx.beginPath();
        ctx.moveTo(mx - W * 0.026, baseY - H * 0.44);
        ctx.lineTo(mx, baseY - H * 0.50);
        ctx.lineTo(mx + W * 0.026, baseY - H * 0.44);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(180, 140, 60, 0.95)';
        ctx.lineWidth = 3 * mu;
        ctx.beginPath();
        ctx.moveTo(mx, baseY - H * 0.50);
        ctx.lineTo(mx, baseY - H * 0.525);
        ctx.stroke();
    }
    // courtyard
    const fl = ctx.createLinearGradient(0, baseY, 0, H);
    fl.addColorStop(0, '#e8ddc6');
    fl.addColorStop(1, '#b7a889');
    ctx.fillStyle = fl;
    ctx.fillRect(0, baseY, W, H - baseY);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1.6 * mu;
    for (let i = 1; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(0, baseY + (H - baseY) * (i / 6));
        ctx.lineTo(W, baseY + (H - baseY) * (i / 6));
        ctx.stroke();
    }
    // birds
    for (let i = 0; i < 5; i++) {
        const bx = ((t * (30 + i * 9) + i * 190) % (W + 140)) - 70;
        drawBird(ctx, bx, H * (0.20 + 0.04 * Math.sin(t * 0.5 + i)), mu * 1.6, Math.sin(t * 6 + i * 2), 'rgba(90, 105, 115, 0.55)');
    }
    drawScrim(ctx, W, H * 0.92, H * 0.22);
    drawTextBlock(ctx, W, H, H * 0.875, t, text, '#ffe9b8', [0.72, 1.0], null, { panel: true });
}
// 10) نوافذ رمضان: a dark facade, three mashrabiya windows each with its own lantern.
function sceneWindows(ctx, W, H, t, text, u, mu) {
    const st = stateFor('windows', 739);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0a1018');
    bg.addColorStop(1, '#060a10');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // stone facade
    ctx.fillStyle = '#1a222c';
    ctx.fillRect(0, 0, W, H * 0.80);
    ctx.strokeStyle = 'rgba(226, 205, 159, 0.06)';
    ctx.lineWidth = 1.4 * mu;
    for (let i = 1; i < 10; i++) {
        ctx.beginPath();
        ctx.moveTo(0, H * 0.80 * (i / 10));
        ctx.lineTo(W, H * 0.80 * (i / 10));
        ctx.stroke();
    }
    const cols = [0.24, 0.50, 0.76];
    for (let i = 0; i < cols.length; i++) {
        const wx = W * cols[i];
        const wy = H * (0.34 + (i === 1 ? 0.02 : 0));
        const ww = W * 0.20;
        const wh = H * 0.24;
        // stone frame
        ctx.fillStyle = '#26313d';
        archPath(ctx, wx, wy + wh, ww * 1.24, wh * 1.12);
        ctx.fill();
        // warm backlight inside
        const g = ctx.createRadialGradient(wx, wy + wh * 0.6, 4, wx, wy + wh * 0.6, ww * 0.9);
        g.addColorStop(0, 'rgba(255, 196, 110, ' + (0.55 + 0.08 * Math.sin(t * 1.6 + i)).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255, 196, 110, 0.06)');
        ctx.save();
        archPath(ctx, wx, wy + wh, ww, wh);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.clip();
        // lattice
        ctx.strokeStyle = 'rgba(20, 14, 8, 0.55)';
        ctx.lineWidth = 2.2 * mu;
        for (let k = -6; k <= 6; k++) {
            ctx.beginPath();
            ctx.moveTo(wx - ww + k * ww * 0.22, wy + wh);
            ctx.lineTo(wx - ww + k * ww * 0.22 + wh * 0.5, wy - wh * 0.2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(wx + ww + k * ww * 0.22, wy + wh);
            ctx.lineTo(wx + ww + k * ww * 0.22 - wh * 0.5, wy - wh * 0.2);
            ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = 'rgba(228, 199, 131, 0.55)';
        ctx.lineWidth = 3 * mu;
        archPath(ctx, wx, wy + wh, ww, wh);
        ctx.stroke();
        // lantern beside each window
        drawFanousEgy(ctx, wx + (i === 1 ? -1 : 1) * ww * 0.86, wy + wh * 0.10, H * 0.085, mu * 0.78, 0.08 * Math.sin(t * 0.9 + i), 0.9 + 0.1 * Math.sin(t * 2.1 + i), t);
    }
    // street below
    const stg = ctx.createLinearGradient(0, H * 0.80, 0, H);
    stg.addColorStop(0, '#0b1118');
    stg.addColorStop(1, '#04070b');
    ctx.fillStyle = stg;
    ctx.fillRect(0, H * 0.80, W, H * 0.20);
    const pool = ctx.createRadialGradient(W / 2, H * 0.80, 6, W / 2, H * 0.80, W * 0.6);
    pool.addColorStop(0, 'rgba(255, 186, 100, ' + (0.16 + 0.03 * Math.sin(t * 1.4)).toFixed(3) + ')');
    pool.addColorStop(1, 'rgba(255, 186, 100, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
    drawParticles(ctx, W, H, t, st.particles.slice(0, 18), 'rgba(255, 214, 140, 0.45)');
    drawScrim(ctx, W, H * 0.94, H * 0.20);
    drawTextBlock(ctx, W, H, H * 0.895, t, text, '#ffe9b8', [0.74, 1.0], null, { panel: true });
}
// 11) الباب القديم: a Cairo house door, brass knocker, lantern above, light from the side.
function sceneDoor(ctx, W, H, t, text, u, mu) {
    const st = stateFor('door', 743);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b1116');
    bg.addColorStop(1, '#050809');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // stone wall
    const wall = ctx.createLinearGradient(0, 0, W, H);
    wall.addColorStop(0, '#1b232b');
    wall.addColorStop(1, '#10161c');
    ctx.fillStyle = wall;
    ctx.fillRect(0, H * 0.06, W, H * 0.94);
    ctx.strokeStyle = 'rgba(226, 205, 159, 0.07)';
    ctx.lineWidth = 1.4 * mu;
    for (let i = 1; i < 9; i++) {
        const y = H * 0.06 + (H * 0.94 / 9) * i;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
    }
    // door frame
    const dw = W * 0.46;
    const dh = H * 0.50;
    const dBase = H * 0.92;
    const dx = W / 2;
    ctx.fillStyle = '#2a3339';
    archPath(ctx, dx, dBase, dw * 1.16, dh * 1.10);
    ctx.fill();
    // the door itself
    ctx.fillStyle = '#3d2a16';
    archPath(ctx, dx, dBase, dw, dh);
    ctx.fill();
    // panels
    ctx.strokeStyle = 'rgba(228, 199, 131, 0.35)';
    ctx.lineWidth = 2.6 * mu;
    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 2; c++) {
            const pw = dw * 0.34;
            const ph = dh * 0.18;
            const px = dx - dw * 0.38 + c * dw * 0.42;
            const py = dBase - dh * 0.82 + r * dh * 0.24;
            ctx.strokeRect(px, py, pw, ph);
        }
    }
    // centre studs
    ctx.fillStyle = 'rgba(228, 199, 131, 0.55)';
    for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.arc(dx, dBase - dh * 0.16 - i * dh * 0.11, 3.2 * mu, 0, Math.PI * 2);
        ctx.fill();
    }
    // brass knocker
    ctx.strokeStyle = 'rgba(240, 198, 120, 0.9)';
    ctx.lineWidth = 4 * mu;
    ctx.beginPath();
    ctx.arc(dx + dw * 0.30, dBase - dh * 0.44, dw * 0.10, Math.PI * 0.15, Math.PI * 1.1);
    ctx.stroke();
    ctx.fillStyle = 'rgba(240, 198, 120, 0.85)';
    ctx.beginPath();
    ctx.arc(dx + dw * 0.30, dBase - dh * 0.52, 4.5 * mu, 0, Math.PI * 2);
    ctx.fill();
    // lantern above the door
    drawFanousEgy(ctx, dx - dw * 0.62, H * 0.20, H * 0.10, mu * 0.95, 0.06 * Math.sin(t * 0.9), 0.9 + 0.1 * Math.sin(t * 2.2), t);
    const lg = ctx.createRadialGradient(dx - dw * 0.62, H * 0.32, 6, dx - dw * 0.62, H * 0.32, W * 0.45);
    lg.addColorStop(0, 'rgba(255, 196, 110, ' + (0.22 + 0.04 * Math.sin(t * 1.5)).toFixed(3) + ')');
    lg.addColorStop(1, 'rgba(255, 196, 110, 0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, W, H);
    drawParticles(ctx, W, H, t, st.particles.slice(0, 18), 'rgba(255, 214, 140, 0.45)');
    drawScrim(ctx, W, H * 0.95, H * 0.18);
    drawTextBlock(ctx, W, H, H * 0.905, t, text, '#ffe9b8', [0.74, 1.0], null, { panel: true });
}
// 12) قبة ومئذنة: a dome and finial close up against the night.
function sceneDome(ctx, W, H, t, text, u, mu) {
    const st = stateFor('dome', 751);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#060b1c');
    sky.addColorStop(0.6, '#0d1830');
    sky.addColorStop(1, '#16243f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    drawStars(ctx, W, H * 0.7, t, st.stars);
    drawCrescent(ctx, W * 0.79, H * 0.12, 54 * mu, 1 + 0.05 * Math.sin(t * 0.7));
    const cx = W * 0.46;
    const domeBase = H * 0.60;
    const dr = W * 0.34;
    // dome
    const dg = ctx.createLinearGradient(cx - dr, domeBase - dr, cx + dr, domeBase);
    dg.addColorStop(0, '#24405a');
    dg.addColorStop(0.55, '#152a3d');
    dg.addColorStop(1, '#0b1723');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.ellipse(cx, domeBase, dr, dr * 0.92, 0, Math.PI, 0);
    ctx.fill();
    // drum
    ctx.fillStyle = '#122232';
    ctx.fillRect(cx - dr, domeBase, dr * 2, H * 0.06);
    // ribs
    ctx.strokeStyle = 'rgba(226, 205, 159, 0.14)';
    ctx.lineWidth = 2 * mu;
    for (let i = 1; i < 5; i++) {
        const a = Math.PI + (i / 5) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * dr, domeBase);
        ctx.quadraticCurveTo(cx + Math.cos(a) * dr * 0.55, domeBase - dr * 0.85, cx, domeBase - dr * 0.92);
        ctx.stroke();
    }
    // finial and crescent
    ctx.strokeStyle = 'rgba(240, 198, 120, 0.9)';
    ctx.lineWidth = 4 * mu;
    ctx.beginPath();
    ctx.moveTo(cx, domeBase - dr * 0.92);
    ctx.lineTo(cx, domeBase - dr * 1.14);
    ctx.stroke();
    drawCrescent(ctx, cx + dr * 0.05, domeBase - dr * 1.20, dr * 0.14, 0.8 + 0.2 * Math.sin(t * 1.4));
    // arcade below
    ctx.fillStyle = '#0a1420';
    ctx.fillRect(0, domeBase + H * 0.06, W, H - domeBase - H * 0.06);
    for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = 'rgba(226, 205, 159, ' + (0.22 + 0.05 * Math.sin(t + i)).toFixed(3) + ')';
        ctx.lineWidth = 2.4 * mu;
        archPath(ctx, W * (0.14 + i * 0.24), H * 0.86, W * 0.15, H * 0.16);
        ctx.stroke();
    }
    // birds circling the dome
    for (let i = 0; i < 4; i++) {
        const a = t * 0.35 + i * 1.7;
        drawBird(ctx, cx + Math.cos(a) * dr * 1.25, domeBase - dr * 0.75 + Math.sin(a) * dr * 0.30, mu * 1.3, Math.sin(t * 5 + i), 'rgba(226, 214, 196, 0.5)');
    }
    drawParticles(ctx, W, H, t, st.particles.slice(0, 16), 'rgba(255, 226, 170, 0.45)');
    drawScrim(ctx, W, H * 0.93, H * 0.20);
    drawTextBlock(ctx, W, H, H * 0.885, t, text, '#ffe9b8', [0.72, 1.0], null, { panel: true });
}
// 13) التنورة: a whirling skirt, cloth panels blurred into a turning cone.
function sceneTanoura(ctx, W, H, t, text, u, mu) {
    const st = stateFor('tanoura', 401);
    const bg = ctx.createRadialGradient(W / 2, H * 0.36, 10, W / 2, H * 0.46, Math.max(W, H) * 0.92);
    bg.addColorStop(0, '#123a2c');
    bg.addColorStop(0.55, '#07241a');
    bg.addColorStop(1, '#02100b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const cx = W / 2;
    const waistY = H * 0.30;
    const hemY = H * 0.63;
    const rTop = W * 0.055;
    const rBot = Math.min(W * 0.40, H * 0.28);
    const hemRy = rBot * 0.20;
    // rays
    ctx.save();
    ctx.translate(cx, H * 0.34);
    for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + t * 0.18;
        ctx.fillStyle = 'rgba(255, 214, 130, ' + (0.012 + 0.018 * (0.5 + 0.5 * Math.sin(t * 1.4 + i))).toFixed(4) + ')';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, Math.max(W, H) * 0.9, a, a + 0.11);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();
    // dark inner cone
    ctx.beginPath();
    ctx.moveTo(cx - rTop, waistY);
    ctx.lineTo(cx - rBot, hemY);
    ctx.ellipse(cx, hemY, rBot, hemRy, 0, Math.PI, 0, true);
    ctx.lineTo(cx + rTop, waistY);
    ctx.closePath();
    const inner = ctx.createLinearGradient(0, waistY, 0, hemY);
    inner.addColorStop(0, '#08201a');
    inner.addColorStop(1, '#03120d');
    ctx.fillStyle = inner;
    ctx.fill();
    // blurred cloth panels
    const panels = 72;
    for (let i = 0; i < panels; i++) {
        const a = (i / panels) * Math.PI * 2 + t * 1.6;
        const a2 = a + (Math.PI * 2 / panels) * 1.5;
        const gold = i % 6 < 3;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rTop, waistY + Math.sin(a) * rTop * 0.30);
        ctx.lineTo(cx + Math.cos(a2) * rTop, waistY + Math.sin(a2) * rTop * 0.30);
        ctx.lineTo(cx + Math.cos(a2) * rBot, hemY + Math.sin(a2) * hemRy);
        ctx.lineTo(cx + Math.cos(a) * rBot, hemY + Math.sin(a) * hemRy);
        ctx.closePath();
        ctx.fillStyle = gold ? 'rgba(236, 202, 132, 0.055)' : 'rgba(120, 214, 172, 0.045)';
        ctx.fill();
    }
    // turning bands, wavy so they read as cloth rather than rings
    for (let i = 1; i <= 6; i++) {
        const f = i / 7;
        const yy = waistY + (hemY - waistY) * f;
        const rx = rTop + (rBot - rTop) * f;
        const ry = rx * 0.20;
        ctx.strokeStyle = i % 2 ? 'rgba(236, 202, 132, ' + (0.20 + 0.28 * f).toFixed(3) + ')' : 'rgba(130, 220, 178, ' + (0.14 + 0.22 * f).toFixed(3) + ')';
        ctx.lineWidth = (3 + 6 * f) * mu;
        ctx.beginPath();
        for (let k = 0; k <= 48; k++) {
            const a2 = (k / 48) * Math.PI * 2;
            const wob = Math.sin(a2 * 5 + t * 3.0 + i) * (2.0 + 4.0 * f) * mu;
            const px = cx + Math.cos(a2) * rx;
            const py = yy + Math.sin(a2) * ry + wob;
            if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        }
        ctx.stroke();
    }
    // dancer: dark torso and raised arms above the skirt
    ctx.fillStyle = '#04120d';
    ctx.beginPath();
    ctx.moveTo(cx - rTop * 1.5, waistY + rTop * 0.2);
    ctx.quadraticCurveTo(cx - rTop * 1.2, waistY - H * 0.075, cx, waistY - H * 0.080);
    ctx.quadraticCurveTo(cx + rTop * 1.2, waistY - H * 0.075, cx + rTop * 1.5, waistY + rTop * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, waistY - H * 0.095, rTop * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#04120d';
    ctx.lineWidth = rTop * 0.75;
    ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + dir * rTop * 1.1, waistY - H * 0.055);
        ctx.quadraticCurveTo(cx + dir * rTop * 2.6, waistY - H * 0.085, cx + dir * rTop * 3.2, waistY - H * 0.115);
        ctx.stroke();
    }
    // hem glow
    ctx.strokeStyle = 'rgba(255, 226, 168, 0.55)';
    ctx.lineWidth = 5 * mu;
    ctx.beginPath();
    ctx.ellipse(cx, hemY, rBot, hemRy, 0, 0, Math.PI);
    ctx.stroke();
    const core = ctx.createRadialGradient(cx, hemY - (hemY - waistY) * 0.4, 4, cx, hemY - (hemY - waistY) * 0.4, rBot * 0.9);
    core.addColorStop(0, 'rgba(255, 226, 168, ' + (0.18 + 0.06 * Math.sin(t * 2.6)).toFixed(3) + ')');
    core.addColorStop(1, 'rgba(255, 214, 130, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, hemY - (hemY - waistY) * 0.4, rBot * 0.9, 0, Math.PI * 2);
    ctx.fill();
    drawParticles(ctx, W, H, t, st.particles.slice(0, 24), 'rgba(255, 226, 160, 0.7)');
    drawScrim(ctx, W, H * 0.90, H * 0.22);
    drawTextBlock(ctx, W, H, H * 0.855, t, text, '#ffe9b8', [0.70, 0.98], null, { panel: true });
}
// 14) الفوانيس المعلقة: looking up into a ceiling of lanterns on wires.
function sceneCanopy(ctx, W, H, t, text, u, mu) {
    const st = stateFor('canopy', 757);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#050a16');
    sky.addColorStop(1, '#0d1a2e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    drawStars(ctx, W, H * 0.5, t, st.stars);
    // wires
    ctx.strokeStyle = 'rgba(226, 205, 159, 0.20)';
    ctx.lineWidth = 1.6 * mu;
    for (let i = 0; i < 5; i++) {
        const y0 = H * (0.04 + i * 0.07);
        ctx.beginPath();
        ctx.moveTo(-W * 0.05, y0);
        ctx.quadraticCurveTo(W * 0.5, y0 + H * 0.06, W * 1.05, y0 - H * 0.02);
        ctx.stroke();
    }
    // lanterns at three depths, far ones small and dim
    const rows = [
        { y: H * 0.13, n: 5, s: 0.62, dim: 0.55, ph: 0.0 },
        { y: H * 0.30, n: 4, s: 1.00, dim: 0.85, ph: 1.3 },
        { y: H * 0.50, n: 3, s: 1.55, dim: 1.00, ph: 2.6 }
    ];
    for (const r of rows) {
        for (let i = 0; i < r.n; i++) {
            const x = W * ((i + 0.5) / r.n) + Math.sin(t * 0.4 + i + r.ph) * 8 * mu;
            const sway = 0.10 * Math.sin(t * 0.9 + i * 1.3 + r.ph);
            drawFanousEgy(ctx, x, r.y, H * 0.13 * r.s, mu * 0.95 * r.s, sway, (0.85 + 0.15 * Math.sin(t * 2 + i)) * r.dim, t);
        }
    }
    // warm haze
    const haze = ctx.createRadialGradient(W / 2, H * 0.42, 10, W / 2, H * 0.45, Math.max(W, H) * 0.7);
    haze.addColorStop(0, 'rgba(255, 196, 110, ' + (0.10 + 0.03 * Math.sin(t * 1.2)).toFixed(3) + ')');
    haze.addColorStop(1, 'rgba(255, 196, 110, 0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, W, H);
    drawParticles(ctx, W, H, t, st.particles.slice(0, 22), 'rgba(255, 214, 140, 0.55)');
    drawScrim(ctx, W, H * 0.90, H * 0.24);
    drawTextBlock(ctx, W, H, H * 0.855, t, text, '#ffe9b8', [0.70, 0.98], null, { panel: true });
}
// 15) ميدالية رمضان: a gold medallion of Ramadan symbols, its outer ring turning.
function sceneMedallion(ctx, W, H, t, text, u, mu) {
    const st = stateFor('medallion', 761);
    const bg = ctx.createRadialGradient(W / 2, H * 0.40, 20, W / 2, H * 0.46, Math.max(W, H) * 0.9);
    bg.addColorStop(0, '#0e3327');
    bg.addColorStop(1, '#03100c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const cx = W / 2;
    const cy = H * 0.38;
    const R = Math.min(W * 0.38, H * 0.23);
    // outer turning ring of small medallions
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + t * 0.22;
        const x = cx + Math.cos(a) * R * 1.28;
        const y = cy + Math.sin(a) * R * 1.28;
        ctx.strokeStyle = 'rgba(228, 199, 131, ' + (0.30 + 0.18 * Math.sin(t * 1.4 + i)).toFixed(3) + ')';
        ctx.lineWidth = 2.2 * mu;
        starPath(ctx, x, y, R * 0.13, R * 0.06, 8, a);
        ctx.stroke();
    }
    // medallion disc
    const disc = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
    disc.addColorStop(0, '#1c4a36');
    disc.addColorStop(1, '#08251a');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    drawGirihMedallion(ctx, cx, cy, R * 0.98, t * 0.10, 0.35);
    // the symbols inside: crescent, fanous, dates, drum
    drawCrescent(ctx, cx - R * 0.42, cy - R * 0.34, R * 0.20, 1 + 0.05 * Math.sin(t * 1.3));
    drawFanousEgy(ctx, cx + R * 0.40, cy - R * 0.58, R * 0.52, mu * 0.72, 0.08 * Math.sin(t * 0.9), 0.9 + 0.1 * Math.sin(t * 2.1), t);
    drawDatesBowl(ctx, cx - R * 0.34, cy + R * 0.44, mu * 1.15);
    // small drum
    ctx.fillStyle = 'rgba(228, 199, 131, 0.80)';
    ctx.beginPath();
    ctx.ellipse(cx + R * 0.40, cy + R * 0.44, R * 0.17, R * 0.13, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 40, 30, 0.7)';
    ctx.lineWidth = 2 * mu;
    ctx.beginPath();
    ctx.ellipse(cx + R * 0.40, cy + R * 0.44, R * 0.17, R * 0.13, 0.2, 0, Math.PI * 2);
    ctx.stroke();
    drawParticles(ctx, W, H, t, st.particles.slice(0, 18), 'rgba(255, 226, 160, 0.5)');
    drawScrim(ctx, W, H * 0.90, H * 0.24);
    drawTextBlock(ctx, W, H, H * 0.855, t, text, '#ffe9b8', [0.70, 0.98], null, { panel: true });
}

// ---------- added templates (30 total) ----------
const RK_NEW_SCENES = {
    zeina: sceneZeina,
    gate: sceneGate,
    qadr: sceneQadr,
    najma: sceneNajma,
    qandeel: sceneQandeel,
    sajjada: sceneSajjada,
    mabkhara: sceneMabkhara,
    pyramids: scenePyramids,
    daymosque: sceneDayMosque,
    windows: sceneWindows,
    door: sceneIftarTable,
    minaret: sceneCairoMinarets,
    dome: sceneDome,
    tanoura: sceneTanoura,
    canopy: sceneCanopy,
    medallion: sceneMedallion
};

// ---------- redrawn scenes ----------
// ===== Iftar cannon v2: a field gun that reads as a cannon at a glance =====
// Returns the muzzle position in canvas coordinates so the flash can follow it.
function drawCannonV2(ctx, x, baseY, s, body, t) {
    const rim = 'rgba(255, 186, 112, 0.9)';
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(s, s);
    // ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(20, 2, 210, 15, 0, 0, Math.PI * 2); ctx.fill();

    const wheel = (cx, cy, R, lw, alpha) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.strokeStyle = body;
        ctx.lineWidth = lw;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = lw * 0.5;
        for (let i = 0; i < 12; i++) {
            const a = i * Math.PI / 6;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R * 0.94, Math.sin(a) * R * 0.94); ctx.stroke();
        }
        ctx.fillStyle = body;
        ctx.beginPath(); ctx.arc(0, 0, R * 0.20, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = rim;
        ctx.lineWidth = lw * 0.32;
        ctx.beginPath(); ctx.arc(0, 0, R, Math.PI * 1.02, Math.PI * 1.78); ctx.stroke();
        ctx.restore();
    };

    // rear wheel (behind everything), then trail, carriage, front wheel
    wheel(80, -46, 46, 13, 0.45);

    ctx.fillStyle = body;
    // trail beam running back to the ground
    ctx.beginPath();
    ctx.moveTo(66, -40); ctx.lineTo(148, -10); ctx.lineTo(148, 2); ctx.lineTo(62, -22);
    ctx.closePath(); ctx.fill();
    // trail spade plate
    ctx.beginPath();
    ctx.moveTo(144, -16); ctx.lineTo(164, -12); ctx.lineTo(164, 8); ctx.lineTo(144, 6);
    ctx.closePath(); ctx.fill();
    // carriage cheek between the wheels
    ctx.beginPath();
    ctx.moveTo(-52, -96); ctx.lineTo(58, -66); ctx.lineTo(76, -32); ctx.lineTo(-34, -44);
    ctx.closePath(); ctx.fill();
    // elevating block under the breech
    ctx.beginPath();
    ctx.moveTo(-58, -60); ctx.lineTo(-8, -66); ctx.lineTo(-8, -26); ctx.lineTo(-58, -22);
    ctx.closePath(); ctx.fill();

    // ---- barrel: breech, rings, tapered tube, muzzle swell, bore ----
    ctx.save();
    ctx.translate(-16, -94);
    ctx.rotate(0.38);
    ctx.fillStyle = body;
    // breech block
    ctx.beginPath(); ctx.roundRect(-46, -27, 50, 54, 8); ctx.fill();
    // base ring
    ctx.beginPath(); ctx.roundRect(-16, -31, 12, 62, 4); ctx.fill();
    // cascabel + knob
    ctx.beginPath(); ctx.arc(12, 0, 16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(26, 0, 7, 0, Math.PI * 2); ctx.fill();
    // tube
    ctx.beginPath();
    ctx.moveTo(-44, -25); ctx.lineTo(-152, -17); ctx.lineTo(-152, 17); ctx.lineTo(-44, 25);
    ctx.closePath(); ctx.fill();
    // reinforcing ring near the muzzle
    ctx.beginPath(); ctx.roundRect(-142, -21, 9, 42, 3); ctx.fill();
    // muzzle swell
    ctx.beginPath(); ctx.roundRect(-182, -24, 34, 48, 5); ctx.fill();
    // bore
    ctx.beginPath(); ctx.ellipse(-181, 0, 7, 19, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 3;
    ctx.stroke();
    // rim light along the top of the barrel
    ctx.strokeStyle = rim;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(-44, -25); ctx.lineTo(-152, -17); ctx.stroke();
    ctx.globalAlpha = 0.5;
    ctx.beginPath(); ctx.moveTo(-16, -31); ctx.lineTo(-4, -31); ctx.stroke();
    ctx.restore();

    // trunnions at the pivot
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(-16, -94, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rim; ctx.globalAlpha = 0.5; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(-16, -94, 10, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.globalAlpha = 1;

    // front wheel (larger, in front of the carriage)
    wheel(-40, -58, 58, 15, 0.85);

    // stacked cannonballs
    for (const [bx, by] of [[112, -14], [140, -14], [126, -36]]) {
        ctx.beginPath(); ctx.arc(bx, by, 14, 0, Math.PI * 2);
        ctx.fillStyle = body; ctx.fill();
        ctx.strokeStyle = rim; ctx.globalAlpha = 0.5; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(bx, by, 14, Math.PI * 1.05, Math.PI * 1.8); ctx.stroke();
        ctx.globalAlpha = 1;
    }
    ctx.restore();
    // muzzle in canvas coordinates
    const mdx = -16 + Math.cos(0.38) * (-181) - Math.sin(0.38) * 0;
    const mdy = -94 + Math.sin(0.38) * (-181) + Math.cos(0.38) * 0;
    return { x: x + mdx * s, y: baseY + mdy * s };
}

// ===== سفرة الإفطار: Egyptian iftar table at maghrib, strong depth =====
function sceneIftarTable(ctx, W, H, t, text, u, mu) {
    const short = Math.min(W, H);
    const gold = '#d9a441';
    const cream = '#f6eed8';
    const farY = H * 0.470;
    const nearY = H * 0.975;

    // ---------- wall ----------
    const wall = ctx.createLinearGradient(0, 0, W * 0.15, farY);
    wall.addColorStop(0, '#150f1a');
    wall.addColorStop(0.55, '#20151f');
    wall.addColorStop(1, '#120c12');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, W, farY + 2);
    ctx.save();
    ctx.globalAlpha = 0.05;
    const rnd0 = mulberry32(511);
    for (let i = 0; i < 260; i++) {
        ctx.fillStyle = i % 2 ? '#ffd9a8' : '#000';
        ctx.fillRect(rnd0() * W, rnd0() * farY, (2 + rnd0() * 4) * mu, (2 + rnd0() * 4) * mu);
    }
    ctx.restore();

    // ---------- arched window ----------
    const wcx = W * 0.5, wbase = H * 0.315, ww = W * 0.50, wh = H * 0.245;
    ctx.save();
    archPath(ctx, wcx, wbase, ww, wh);
    ctx.clip();
    const sky = ctx.createLinearGradient(0, wbase - wh, 0, wbase);
    sky.addColorStop(0, '#282149');
    sky.addColorStop(0.40, '#7b3d55');
    sky.addColorStop(0.72, '#c86a46');
    sky.addColorStop(1, '#f5ae6c');
    ctx.fillStyle = sky;
    ctx.fillRect(wcx - ww, wbase - wh, ww * 2, wh);
    const rnd = mulberry32(613);
    for (let i = 0; i < 16; i++) {
        const sx = wcx - ww * 0.46 + rnd() * ww * 0.92;
        const sy = wbase - wh * (0.60 + rnd() * 0.38);
        const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * (1 + rnd() * 2) + rnd() * 6));
        ctx.fillStyle = 'rgba(255,246,220,' + (0.7 * tw).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(sx, sy, (1.4 + rnd() * 1.6) * mu, 0, Math.PI * 2); ctx.fill();
    }
    drawCrescent(ctx, wcx + ww * 0.26, wbase - wh * 0.72, 28 * mu, 1 + 0.05 * Math.sin(t * 0.8));
    const hy = wbase - wh * 0.05;
    ctx.fillStyle = '#301d27';
    let bx = wcx - ww * 0.64;
    while (bx < wcx + ww * 0.64) {
        const bw2 = (26 + rnd() * 58) * mu;
        const bh2 = (20 + rnd() * 48) * mu;
        ctx.fillRect(bx, hy - bh2, bw2, bh2 + 8 * mu);
        bx += bw2 + 3 * mu;
    }
    drawMinaretSil(ctx, wcx - ww * 0.28, hy + 2 * mu, 140 * mu, 19 * mu, '#301d27');
    drawMinaretSil(ctx, wcx + ww * 0.32, hy + 2 * mu, 180 * mu, 23 * mu, '#301d27');
    ctx.restore();
    ctx.strokeStyle = 'rgba(217, 164, 65, 0.85)';
    ctx.lineWidth = 6 * mu;
    archPath(ctx, wcx, wbase, ww, wh);
    ctx.stroke();
    ctx.lineWidth = 2.6 * mu;
    ctx.beginPath();
    ctx.moveTo(wcx, wbase); ctx.lineTo(wcx, wbase - wh + ww * 0.30);
    ctx.moveTo(wcx - ww / 2, wbase - wh * 0.42); ctx.lineTo(wcx + ww / 2, wbase - wh * 0.42);
    ctx.stroke();

    // ---------- hanging fanous pair, top right ----------
    const drawFanous = (fx, fTop, fLen, sc, phase) => {
        ctx.save();
        ctx.strokeStyle = 'rgba(217, 164, 65, 0.5)';
        ctx.lineWidth = 2.2 * mu;
        ctx.beginPath(); ctx.moveTo(fx, fTop); ctx.lineTo(fx, fTop + fLen); ctx.stroke();
        const sway = Math.sin(t * 0.9 + phase) * 3 * mu;
        ctx.translate(fx + sway, fTop + fLen);
        const fglow = ctx.createRadialGradient(0, 62 * sc, 4, 0, 62 * sc, 220 * sc);
        fglow.addColorStop(0, 'rgba(255, 196, 118, ' + (0.28 * (0.85 + 0.15 * Math.sin(t * 1.7 + phase))).toFixed(3) + ')');
        fglow.addColorStop(1, 'rgba(255, 196, 118, 0)');
        ctx.fillStyle = fglow;
        ctx.beginPath(); ctx.arc(0, 62 * sc, 220 * sc, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#8a5a1c';
        ctx.beginPath(); ctx.roundRect(-18 * sc, 96 * sc, 36 * sc, 8 * sc, 3 * sc); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-20 * sc, 94 * sc);
        ctx.quadraticCurveTo(-24 * sc, 54 * sc, 0, 48 * sc);
        ctx.quadraticCurveTo(24 * sc, 54 * sc, 20 * sc, 94 * sc);
        ctx.closePath();
        const fg = ctx.createLinearGradient(0, 48 * sc, 0, 94 * sc);
        fg.addColorStop(0, '#ffe3ab');
        fg.addColorStop(0.55, '#f4a94e');
        fg.addColorStop(1, '#c9761f');
        ctx.fillStyle = fg; ctx.fill();
        ctx.strokeStyle = '#6b3f10'; ctx.lineWidth = 2 * sc; ctx.stroke();
        for (let i = -2; i <= 2; i++) {
            ctx.beginPath();
            ctx.moveTo(i * 7 * sc, 92 * sc);
            ctx.quadraticCurveTo(i * 9 * sc, 68 * sc, i * 3 * sc, 50 * sc);
            ctx.strokeStyle = 'rgba(107, 63, 16, 0.7)';
            ctx.lineWidth = 1.5 * sc;
            ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(-11 * sc, 48 * sc); ctx.lineTo(11 * sc, 48 * sc); ctx.lineTo(6 * sc, 41 * sc); ctx.lineTo(-6 * sc, 41 * sc); ctx.closePath();
        ctx.fillStyle = '#8a5a1c'; ctx.fill();
        ctx.restore();
    };
    drawFanous(W * 0.885, -H * 0.02, H * 0.155, mu * 1.05, 0);
    drawFanous(W * 0.115, -H * 0.04, H * 0.105, mu * 0.75, 1.7);

    // light washing the room
    const spill = ctx.createRadialGradient(wcx, wbase - wh * 0.25, 10, wcx, farY, W * 1.1);
    spill.addColorStop(0, 'rgba(255, 170, 105, 0.20)');
    spill.addColorStop(0.55, 'rgba(255, 150, 90, 0.06)');
    spill.addColorStop(1, 'rgba(255, 150, 90, 0)');
    ctx.fillStyle = spill;
    ctx.fillRect(0, 0, W, farY + H * 0.05);

    // ---------- table in strong perspective ----------
    const topHalf = W * 0.40;      // half width at the far edge
    const botHalf = W * 0.74;      // half width at the near edge
    const halfAt = (y) => topHalf + (botHalf - topHalf) * ((y - farY) / (nearY - farY));
    const yAt = (d) => farY + (nearY - farY) * d;
    const xAt = (xf, d) => W / 2 + (xf - 0.5) * 2 * halfAt(yAt(d));

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(W / 2 - topHalf, farY);
    ctx.lineTo(W / 2 + topHalf, farY);
    ctx.lineTo(W / 2 + botHalf, nearY);
    ctx.lineTo(W / 2 - botHalf, nearY);
    ctx.closePath();
    const cloth = ctx.createLinearGradient(0, farY, 0, nearY);
    cloth.addColorStop(0, '#174b3b');
    cloth.addColorStop(0.30, '#1b5745');
    cloth.addColorStop(0.75, '#123f33');
    cloth.addColorStop(1, '#0b2a22');
    ctx.fillStyle = cloth;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // weave
    ctx.globalAlpha = 0.05;
    ctx.strokeStyle = '#dff3e4';
    ctx.lineWidth = Math.max(1, 1.2 * mu);
    for (let i = -14; i <= 14; i++) {
        const x0 = W / 2 + i * (botHalf / 14);
        ctx.beginPath(); ctx.moveTo(W / 2 + i * (topHalf / 14), farY); ctx.lineTo(x0, nearY); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // window light pooling on the far half
    const pool = ctx.createRadialGradient(W * 0.5, farY + H * 0.03, 10, W * 0.5, farY + H * 0.05, W * 0.55);
    pool.addColorStop(0, 'rgba(255, 200, 140, 0.16)');
    pool.addColorStop(1, 'rgba(255, 200, 140, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, farY, W, H * 0.25);
    // folds
    for (let i = 0; i < 6; i++) {
        const d0 = 0.1 + i * 0.15;
        const cx2 = W * (0.12 + i * 0.155);
        const g = ctx.createLinearGradient(cx2 - W * 0.05, 0, cx2 + W * 0.05, 0);
        g.addColorStop(0, 'rgba(255, 220, 170, 0)');
        g.addColorStop(0.5, 'rgba(255, 220, 170, ' + (i % 2 ? 0.045 : 0.075) + ')');
        g.addColorStop(1, 'rgba(255, 220, 170, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx2 - W * 0.05, yAt(d0), W * 0.10, nearY - yAt(d0));
    }
    // kilim band near the front edge
    const bandY = yAt(0.885);
    const bandH = H * 0.045;
    ctx.fillStyle = '#8e1f24';
    ctx.fillRect(-W * 0.2, bandY, W * 1.4, bandH);
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(-W * 0.2, bandY - 3 * mu, W * 1.4, 3 * mu);
    ctx.fillRect(-W * 0.2, bandY + bandH, W * 1.4, 3 * mu);
    for (let i = 0; i < 26; i++) {
        const bx2 = -W * 0.15 + i * W * 0.055;
        ctx.beginPath();
        ctx.moveTo(bx2, bandY + bandH * 0.12);
        ctx.lineTo(bx2 + W * 0.022, bandY + bandH * 0.5);
        ctx.lineTo(bx2, bandY + bandH * 0.88);
        ctx.lineTo(bx2 - W * 0.022, bandY + bandH * 0.5);
        ctx.closePath();
        ctx.fillStyle = i % 2 ? '#f6eed8' : '#d9a441';
        ctx.fill();
    }
    ctx.restore();

    // ---------- items ----------
    const contact = (cx, cy, rx, ry, a) => {
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
        g.addColorStop(0, 'rgba(0,0,0,' + a + ')');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
    };
    const S = (d) => mu * (1.05 + 0.95 * d);

    // glass of amar al-din (back right)
    {
        const d = 0.16, cx = xAt(0.685, d), cy = yAt(d), s = S(d) * 1.25;
        contact(cx, cy + 2 * mu, 40 * s / mu * 0.6, 12 * mu, 0.5);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.beginPath();
        ctx.moveTo(-16 * s, 0); ctx.lineTo(-20 * s, -62 * s); ctx.lineTo(20 * s, -62 * s); ctx.lineTo(16 * s, 0);
        ctx.closePath();
        const drink = ctx.createLinearGradient(0, -62 * s, 0, 0);
        drink.addColorStop(0, 'rgba(255, 186, 84, 0.95)');
        drink.addColorStop(0.55, 'rgba(230, 126, 38, 0.97)');
        drink.addColorStop(1, 'rgba(163, 70, 20, 0.97)');
        ctx.fillStyle = drink; ctx.fill();
        ctx.strokeStyle = 'rgba(246, 238, 216, 0.9)'; ctx.lineWidth = 2.2 * s; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, -62 * s, 20 * s, 5 * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 220, 160, 0.95)'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-10 * s, -54 * s); ctx.lineTo(-7 * s, -8 * s);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 3 * s; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(7 * s, -64 * s, 8 * s, 4 * s, -0.5, 0, Math.PI * 2);
        ctx.fillStyle = '#3f8f52'; ctx.fill();
        ctx.restore();
    }
    // plate of dates (back left)
    {
        const d = 0.24, cx = xAt(0.325, d), cy = yAt(d), s = S(d) * 1.5;
        contact(cx, cy + 3 * mu, 96 * s / mu * 0.55, 20 * mu, 0.5);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.beginPath(); ctx.ellipse(0, -2 * s, 62 * s, 15 * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = cream; ctx.fill();
        ctx.strokeStyle = 'rgba(150, 120, 70, 0.45)'; ctx.lineWidth = 2 * s; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, -4 * s, 46 * s, 10 * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(120, 60, 40, 0.16)'; ctx.fill();
        const dates = [[-27, -12, -0.4], [-3, -16, 0.1], [21, -13, 0.5], [36, -6, 0.9], [-13, -5, -0.2], [11, -3, 0.3]];
        for (let i = 0; i < dates.length; i++) {
            const dd = dates[i];
            ctx.save();
            ctx.translate(dd[0] * s, dd[1] * s);
            ctx.rotate(dd[2] + Math.sin(t * 0.4 + i) * 0.008);
            ctx.beginPath();
            ctx.ellipse(0, 0, 15 * s, 8 * s, 0, 0, Math.PI * 2);
            const dg = ctx.createLinearGradient(-11 * s, -7 * s, 9 * s, 7 * s);
            dg.addColorStop(0, '#a4652f');
            dg.addColorStop(0.45, '#6d3a18');
            dg.addColorStop(1, '#3a1c0c');
            ctx.fillStyle = dg; ctx.fill();
            ctx.strokeStyle = 'rgba(255, 214, 150, 0.45)';
            ctx.lineWidth = 1.6 * s;
            ctx.beginPath(); ctx.ellipse(0, -1 * s, 11 * s, 5 * s, 0, Math.PI * 1.02, Math.PI * 1.72); ctx.stroke();
            ctx.restore();
        }
        ctx.restore();
    }
    // jug of karkade (mid left)
    {
        const d = 0.40, cx = xAt(0.290, d), cy = yAt(d), s = S(d) * 1.30;
        contact(cx, cy + 2 * mu, 78 * mu, 16 * mu, 0.5);
        ctx.save();
        ctx.translate(cx, cy);
        // handle
        ctx.beginPath();
        ctx.moveTo(20 * s, -46 * s);
        ctx.bezierCurveTo(46 * s, -50 * s, 48 * s, -14 * s, 22 * s, -16 * s);
        ctx.strokeStyle = '#8e2338'; ctx.lineWidth = 7 * s; ctx.lineCap = 'round'; ctx.stroke();
        // body
        ctx.beginPath();
        ctx.moveTo(-20 * s, -8 * s);
        ctx.bezierCurveTo(-34 * s, -26 * s, -28 * s, -44 * s, -11 * s, -52 * s);
        ctx.lineTo(-11 * s, -62 * s);
        ctx.lineTo(11 * s, -62 * s);
        ctx.lineTo(11 * s, -52 * s);
        ctx.bezierCurveTo(28 * s, -44 * s, 34 * s, -26 * s, 20 * s, -8 * s);
        ctx.quadraticCurveTo(0, 4 * s, -20 * s, -8 * s);
        ctx.closePath();
        const jg = ctx.createLinearGradient(-24 * s, -62 * s, 26 * s, 0);
        jg.addColorStop(0, '#a52a40');
        jg.addColorStop(0.42, '#c8384f');
        jg.addColorStop(1, '#5e1424');
        ctx.fillStyle = jg; ctx.fill();
        ctx.strokeStyle = 'rgba(255, 226, 190, 0.45)'; ctx.lineWidth = 1.6 * s; ctx.stroke();
        // rim
        ctx.beginPath(); ctx.ellipse(0, -62 * s, 12 * s, 4.2 * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#e9dcc0'; ctx.fill();
        ctx.strokeStyle = 'rgba(120, 96, 60, 0.5)'; ctx.lineWidth = 1.2 * s; ctx.stroke();
        // highlight
        ctx.beginPath(); ctx.moveTo(-13 * s, -46 * s); ctx.quadraticCurveTo(-19 * s, -28 * s, -11 * s, -14 * s);
        ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 3.2 * s; ctx.stroke();
        ctx.restore();
    }
    // plate of qatayef (mid right)
    {
        const d = 0.44, cx = xAt(0.755, d), cy = yAt(d), s = S(d) * 1.5;
        contact(cx, cy + 3 * mu, 86 * mu, 18 * mu, 0.5);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.beginPath(); ctx.ellipse(0, -2 * s, 56 * s, 14 * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = cream; ctx.fill();
        ctx.strokeStyle = 'rgba(150, 120, 70, 0.45)'; ctx.lineWidth = 2 * s; ctx.stroke();
        const q = [[-24, -13, -0.3], [2, -17, 0.15], [26, -12, 0.4], [-8, -6, -0.1], [18, -4, 0.25]];
        for (let i = 0; i < q.length; i++) {
            const qq = q[i];
            ctx.save();
            ctx.translate(qq[0] * s, qq[1] * s);
            ctx.rotate(qq[2]);
            ctx.beginPath(); ctx.ellipse(0, 0, 13 * s, 8 * s, 0, 0, Math.PI * 2);
            const qg = ctx.createLinearGradient(0, -8 * s, 0, 8 * s);
            qg.addColorStop(0, '#e7b862');
            qg.addColorStop(0.6, '#c98b33');
            qg.addColorStop(1, '#8a5a1c');
            ctx.fillStyle = qg; ctx.fill();
            ctx.beginPath(); ctx.ellipse(-3 * s, -3 * s, 6 * s, 3 * s, -0.3, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 236, 190, 0.5)'; ctx.fill();
            ctx.restore();
        }
        ctx.restore();
    }
    // bowl of lentil soup (hero, centre)
    {
        const d = 0.50, cx = xAt(0.52, d), cy = yAt(d), s = S(d) * 2.0;
        contact(cx, cy + 6 * mu, 150 * mu, 30 * mu, 0.55);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.beginPath();
        ctx.moveTo(-66 * s, -8 * s);
        ctx.quadraticCurveTo(-60 * s, 42 * s, 0, 44 * s);
        ctx.quadraticCurveTo(60 * s, 42 * s, 66 * s, -8 * s);
        ctx.closePath();
        const bowlG = ctx.createLinearGradient(-66 * s, 0, 66 * s, 0);
        bowlG.addColorStop(0, '#e6d9bb');
        bowlG.addColorStop(0.42, '#faf3e0');
        bowlG.addColorStop(1, '#c9b995');
        ctx.fillStyle = bowlG; ctx.fill();
        ctx.strokeStyle = 'rgba(110, 86, 48, 0.45)'; ctx.lineWidth = 2.4 * s; ctx.stroke();
        // blue rim band, like Egyptian pottery
        ctx.beginPath(); ctx.ellipse(0, -8 * s, 66 * s, 16 * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#f8f2e2'; ctx.fill();
        ctx.strokeStyle = 'rgba(40, 86, 128, 0.55)'; ctx.lineWidth = 3.2 * s; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, -8 * s, 58 * s, 13 * s, 0, 0, Math.PI * 2);
        const soup = ctx.createRadialGradient(-13 * s, -14 * s, 4, 0, -8 * s, 60 * s);
        soup.addColorStop(0, '#f2b352');
        soup.addColorStop(0.55, '#d3821f');
        soup.addColorStop(1, '#95500f');
        ctx.fillStyle = soup; ctx.fill();
        ctx.strokeStyle = 'rgba(255, 226, 158, 0.6)';
        ctx.lineWidth = 2.2 * s;
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
            const a = (i / 48) * Math.PI * 2;
            const rr = 5 * s + (i / 48) * 28 * s;
            const px2 = Math.cos(a + t * 0.45) * rr * 0.92;
            const py2 = -8 * s + Math.sin(a + t * 0.45) * rr * 0.22;
            if (i) ctx.lineTo(px2, py2); else ctx.moveTo(px2, py2);
        }
        ctx.stroke();
        for (let i = 0; i < 4; i++) {
            const a = 1.1 + i * 1.4;
            ctx.beginPath();
            ctx.ellipse(Math.cos(a) * 24 * s, -8 * s + Math.sin(a) * 5.5 * s, 4.4 * s, 2.4 * s, a, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(250, 232, 190, 0.9)'; ctx.fill();
        }
        ctx.restore();
        for (let i = 0; i < 3; i++) {
            wisp(ctx, cx + (i - 1) * 30 * mu, cy - 20 * mu, 250 * mu + i * 26 * mu, 24 * mu, t, i * 2.1, 0.32 - i * 0.05);
        }
    }
    // sambousek (near left)
    {
        const d = 0.655, cx = xAt(0.315, d), cy = yAt(d), s = S(d) * 1.95;
        contact(cx, cy + 4 * mu, 120 * mu, 26 * mu, 0.55);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.beginPath(); ctx.ellipse(0, 0, 62 * s, 16 * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = cream; ctx.fill();
        ctx.strokeStyle = 'rgba(150, 120, 70, 0.45)'; ctx.lineWidth = 2.2 * s; ctx.stroke();
        for (let i = 0; i < 3; i++) {
            ctx.save();
            ctx.translate((i - 1) * 29 * s, -12 * s + (i === 1 ? -5 * s : 0));
            ctx.rotate((i - 1) * 0.22 + Math.sin(t * 0.5 + i) * 0.008);
            ctx.beginPath();
            ctx.moveTo(0, -16 * s);
            ctx.quadraticCurveTo(17 * s, 5 * s, 0, 11 * s);
            ctx.quadraticCurveTo(-17 * s, 5 * s, 0, -16 * s);
            const sg = ctx.createLinearGradient(-14 * s, -14 * s, 12 * s, 12 * s);
            sg.addColorStop(0, '#f9d691');
            sg.addColorStop(0.6, '#e3ab51');
            sg.addColorStop(1, '#b97a26');
            ctx.fillStyle = sg; ctx.fill();
            ctx.strokeStyle = 'rgba(120, 76, 20, 0.55)'; ctx.lineWidth = 1.8 * s; ctx.stroke();
            ctx.beginPath(); ctx.moveTo(-10 * s, 4 * s); ctx.quadraticCurveTo(0, 11 * s, 10 * s, 4 * s);
            ctx.strokeStyle = 'rgba(120, 76, 20, 0.5)'; ctx.stroke();
            ctx.restore();
        }
        ctx.restore();
    }
    // bread basket (near right)
    {
        const d = 0.715, cx = xAt(0.700, d), cy = yAt(d), s = S(d) * 1.9;
        contact(cx, cy + 6 * mu, 132 * mu, 28 * mu, 0.55);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.beginPath(); ctx.ellipse(0, 0, 60 * s, 19 * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#6b4526'; ctx.fill();
        ctx.strokeStyle = 'rgba(217, 164, 65, 0.55)'; ctx.lineWidth = 2.4 * s; ctx.stroke();
        for (let i = 0; i < 3; i++) {
            ctx.save();
            ctx.translate((i - 1) * 25 * s, -15 * s + (i === 1 ? -8 * s : 0));
            ctx.rotate((i - 1) * 0.16);
            ctx.beginPath(); ctx.ellipse(0, 0, 29 * s, 12 * s, 0, 0, Math.PI * 2);
            const bg2 = ctx.createRadialGradient(-8 * s, -5 * s, 3, 0, 0, 31 * s);
            bg2.addColorStop(0, '#fbe8b8');
            bg2.addColorStop(0.6, '#e4bf80');
            bg2.addColorStop(1, '#b98a4a');
            ctx.fillStyle = bg2; ctx.fill();
            ctx.strokeStyle = 'rgba(140, 100, 40, 0.5)'; ctx.lineWidth = 2 * s; ctx.stroke();
            const rnd2 = mulberry32(77 + i);
            for (let k = 0; k < 20; k++) {
                const a = rnd2() * Math.PI * 2, r = Math.sqrt(rnd2()) * 23 * s;
                ctx.fillStyle = 'rgba(120, 80, 30, ' + (0.12 + rnd2() * 0.2).toFixed(2) + ')';
                ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r * 0.40, (0.8 + rnd2() * 1.5) * s, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
        }
        ctx.restore();
    }

    // small bowl of salad (mid right)
    {
        const d = 0.60, cx = xAt(0.715, d), cy = yAt(d), s = S(d) * 1.35;
        contact(cx, cy + 3 * mu, 90 * mu, 20 * mu, 0.5);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.beginPath();
        ctx.moveTo(-46 * s, -6 * s);
        ctx.quadraticCurveTo(-42 * s, 28 * s, 0, 30 * s);
        ctx.quadraticCurveTo(42 * s, 28 * s, 46 * s, -6 * s);
        ctx.closePath();
        ctx.fillStyle = '#e9dcc0'; ctx.fill();
        ctx.strokeStyle = 'rgba(110, 86, 48, 0.4)'; ctx.lineWidth = 2 * s; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, -6 * s, 46 * s, 12 * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#f8f2e2'; ctx.fill();
        ctx.beginPath(); ctx.ellipse(0, -6 * s, 39 * s, 9.5 * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#2f6b3c'; ctx.fill();
        const bits = [[-14, -8, '#c0392b'], [-2, -10, '#7fb069'], [12, -7, '#c0392b'], [6, -4, '#7fb069'], [-8, -4, '#d4553f']];
        for (let i = 0; i < bits.length; i++) {
            ctx.beginPath();
            ctx.ellipse(bits[i][0] * s, bits[i][1] * s, 6.5 * s, 4.5 * s, i, 0, Math.PI * 2);
            ctx.fillStyle = bits[i][2]; ctx.fill();
        }
        ctx.restore();
    }
    // napkin + spoon, front left
    {
        const d = 0.795, cx = xAt(0.205, d), cy = yAt(d), s = S(d) * 1.5;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.20);
        ctx.beginPath(); ctx.roundRect(-34 * s, -20 * s, 68 * s, 40 * s, 4 * s);
        ctx.fillStyle = 'rgba(246, 238, 216, 0.94)'; ctx.fill();
        ctx.strokeStyle = 'rgba(142, 31, 36, 0.5)'; ctx.lineWidth = 2 * s; ctx.stroke();
        ctx.strokeStyle = 'rgba(142, 31, 36, 0.3)'; ctx.lineWidth = 1.6 * s;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-26 * s, -10 * s + i * 10 * s); ctx.lineTo(26 * s, -10 * s + i * 10 * s); ctx.stroke(); }
        // spoon
        ctx.translate(6 * s, 0);
        ctx.rotate(0.5);
        ctx.beginPath(); ctx.roundRect(-2.5 * s, -26 * s, 5 * s, 34 * s, 2.5 * s);
        ctx.fillStyle = '#c8b48e'; ctx.fill();
        ctx.beginPath(); ctx.ellipse(0, 12 * s, 6 * s, 9 * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#d8c6a2'; ctx.fill();
        ctx.restore();
    }

    // warm bokeh
    for (let i = 0; i < 12; i++) {
        const rnd3 = mulberry32(900 + i);
        const px3 = (rnd3() * 1.15 - 0.08) * W + Math.sin(t * 0.25 + i) * 16 * mu;
        const py3 = (rnd3() * 0.44 + 0.03) * H + Math.cos(t * 0.3 + i) * 12 * mu;
        ctx.fillStyle = 'rgba(255, 200, 130, ' + (0.05 + 0.05 * (0.5 + 0.5 * Math.sin(t * 1.3 + i))).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(px3, py3, (2 + rnd3() * 5) * mu, 0, Math.PI * 2); ctx.fill();
    }

    const vig = ctx.createRadialGradient(W / 2, H * 0.42, short * 0.34, W / 2, H * 0.42, short * 1.0);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    drawScrim(ctx, W, H * 0.335, H * 0.28);
    drawTextBlock(ctx, W, H, H * 0.335, t, text, '#ffe9b8', [0.06, 0.50]);
}

// ===== مآذن القاهرة: Cairo minarets at dusk, four distinct silhouettes =====
function mnRim(ctx, pts, color, lw) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
    ctx.restore();
}
function mnMamluk(ctx, x, baseY, h, w, body, rim, t) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.fillStyle = body;
    ctx.fillRect(-w * 1.05, -h * 0.20, w * 2.1, h * 0.20);
    ctx.fillRect(-w * 0.62, -h * 0.55, w * 1.24, h * 0.35);
    ctx.beginPath();
    ctx.moveTo(-w * 1.05, -h * 0.55);
    ctx.lineTo(w * 1.05, -h * 0.55);
    ctx.lineTo(w * 0.92, -h * 0.585);
    ctx.lineTo(-w * 0.92, -h * 0.585);
    ctx.closePath(); ctx.fill();
    for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * w * 0.38, -h * 0.55);
        ctx.quadraticCurveTo(i * w * 0.38, -h * 0.525, i * w * 0.38 + w * 0.19, -h * 0.55);
        ctx.closePath(); ctx.fill();
    }
    ctx.fillRect(-w * 0.44, -h * 0.80, w * 0.88, h * 0.22);
    ctx.beginPath();
    ctx.moveTo(-w * 0.78, -h * 0.80);
    ctx.lineTo(w * 0.78, -h * 0.80);
    ctx.lineTo(w * 0.66, -h * 0.832);
    ctx.lineTo(-w * 0.66, -h * 0.832);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-w * 0.60, -h * 0.83);
    ctx.quadraticCurveTo(-w * 0.66, -h * 0.92, -w * 0.30, -h * 0.965);
    ctx.quadraticCurveTo(0, -h * 1.00, w * 0.30, -h * 0.965);
    ctx.quadraticCurveTo(w * 0.66, -h * 0.92, w * 0.60, -h * 0.83);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(-w * 0.05, -h * 1.05, w * 0.10, h * 0.055);
    ctx.beginPath(); ctx.arc(0, -h * 1.065, w * 0.11, 0, Math.PI * 2); ctx.fill();
    mnRim(ctx, [[w * 0.62, -h * 0.545], [w * 0.62, -h * 0.22]], rim, Math.max(1.2, w * 0.10));
    mnRim(ctx, [[w * 0.44, -h * 0.79], [w * 0.44, -h * 0.60]], rim, Math.max(1.2, w * 0.09));
    mnRim(ctx, [[w * 0.34, -h * 0.955], [w * 0.56, -h * 0.86]], rim, Math.max(1.2, w * 0.09));
    ctx.restore();
}
function mnPencil(ctx, x, baseY, h, w, body, rim, t) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.fillStyle = body;
    ctx.fillRect(-w * 1.15, -h * 0.16, w * 2.3, h * 0.16);
    ctx.fillRect(-w * 0.80, -h * 0.30, w * 1.6, h * 0.15);
    ctx.beginPath();
    ctx.moveTo(-w * 0.58, -h * 0.30);
    ctx.lineTo(w * 0.58, -h * 0.30);
    ctx.lineTo(w * 0.42, -h * 0.72);
    ctx.lineTo(-w * 0.42, -h * 0.72);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-w * 0.86, -h * 0.72);
    ctx.lineTo(w * 0.86, -h * 0.72);
    ctx.lineTo(w * 0.72, -h * 0.755);
    ctx.lineTo(-w * 0.72, -h * 0.755);
    ctx.closePath(); ctx.fill();
    for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * w * 0.30, -h * 0.72);
        ctx.quadraticCurveTo(i * w * 0.30, -h * 0.69, i * w * 0.30 + w * 0.15, -h * 0.72);
        ctx.closePath(); ctx.fill();
    }
    ctx.fillRect(-w * 0.34, -h * 0.80, w * 0.68, h * 0.05);
    ctx.beginPath();
    ctx.moveTo(-w * 0.40, -h * 0.80);
    ctx.lineTo(w * 0.40, -h * 0.80);
    ctx.lineTo(0, -h * 1.02);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(-w * 0.04, -h * 1.06, w * 0.08, h * 0.05);
    ctx.beginPath(); ctx.arc(0, -h * 1.072, w * 0.10, 0, Math.PI * 2); ctx.fill();
    mnRim(ctx, [[w * 0.58, -h * 0.31], [w * 0.42, -h * 0.71]], rim, Math.max(1.2, w * 0.09));
    mnRim(ctx, [[w * 0.40, -h * 0.81], [0, -h * 1.01]], rim, Math.max(1.2, w * 0.09));
    ctx.restore();
}
function mnSpiral(ctx, x, baseY, h, w, body, rim, t) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.fillStyle = body;
    ctx.fillRect(-w * 1.25, -h * 0.22, w * 2.5, h * 0.22);
    ctx.beginPath();
    ctx.moveTo(-w * 0.52, -h * 0.22);
    ctx.lineTo(w * 0.52, -h * 0.22);
    ctx.lineTo(w * 0.44, -h * 0.78);
    ctx.lineTo(-w * 0.44, -h * 0.78);
    ctx.closePath(); ctx.fill();
    for (let i = 0; i < 4; i++) {
        const y0 = -h * (0.26 + i * 0.125);
        const y1 = -h * (0.31 + i * 0.125);
        const ww = w * (0.52 + (i % 2 ? 0.10 : 0));
        ctx.beginPath();
        ctx.moveTo(-ww, y0);
        ctx.quadraticCurveTo(0, y0 + h * 0.045, ww, y0);
        ctx.lineTo(ww, y1);
        ctx.quadraticCurveTo(0, y1 + h * 0.045, -ww, y1);
        ctx.closePath(); ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(-w * 0.60, -h * 0.78);
    ctx.quadraticCurveTo(0, -h * 0.92, w * 0.60, -h * 0.78);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(-w * 0.05, -h * 0.955, w * 0.10, h * 0.045);
    ctx.beginPath(); ctx.arc(0, -h * 0.965, w * 0.10, 0, Math.PI * 2); ctx.fill();
    mnRim(ctx, [[w * 0.52, -h * 0.30], [w * 0.44, -h * 0.76]], rim, Math.max(1.2, w * 0.10));
    ctx.restore();
}
function mnLantern(ctx, x, baseY, h, w, body, rim, t) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.fillStyle = body;
    ctx.fillRect(-w * 1.0, -h * 0.18, w * 2.0, h * 0.18);
    ctx.fillRect(-w * 0.58, -h * 0.50, w * 1.16, h * 0.32);
    ctx.beginPath();
    ctx.moveTo(-w * 1.0, -h * 0.50); ctx.lineTo(w * 1.0, -h * 0.50);
    ctx.lineTo(w * 0.86, -h * 0.535); ctx.lineTo(-w * 0.86, -h * 0.535);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(-w * 0.42, -h * 0.70, w * 0.84, h * 0.17);
    ctx.fillRect(-w * 0.62, -h * 0.735, w * 1.24, h * 0.03);
    ctx.fillRect(-w * 0.10, -h * 0.80, w * 0.20, h * 0.07);
    ctx.fillRect(-w * 0.58, -h * 0.80, w * 0.16, h * 0.075);
    ctx.fillRect(w * 0.42, -h * 0.80, w * 0.16, h * 0.075);
    ctx.fillRect(-w * 0.70, -h * 0.83, w * 1.40, h * 0.032);
    ctx.beginPath();
    ctx.moveTo(-w * 0.52, -h * 0.83);
    ctx.quadraticCurveTo(0, -h * 0.96, w * 0.52, -h * 0.83);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(-w * 0.04, -h * 1.00, w * 0.08, h * 0.045);
    ctx.beginPath(); ctx.arc(0, -h * 1.01, w * 0.10, 0, Math.PI * 2); ctx.fill();
    const lp = 0.8 + 0.2 * Math.sin(t * 1.6);
    const gl = ctx.createRadialGradient(0, -h * 0.76, 2, 0, -h * 0.76, w * 1.9);
    gl.addColorStop(0, 'rgba(255, 200, 120, ' + (0.30 * lp).toFixed(3) + ')');
    gl.addColorStop(1, 'rgba(255, 200, 120, 0)');
    ctx.fillStyle = gl;
    ctx.beginPath(); ctx.arc(0, -h * 0.76, w * 1.9, 0, Math.PI * 2); ctx.fill();
    mnRim(ctx, [[w * 0.58, -h * 0.49], [w * 0.58, -h * 0.20]], rim, Math.max(1.2, w * 0.10));
    mnRim(ctx, [[w * 0.42, -h * 0.69], [w * 0.42, -h * 0.54]], rim, Math.max(1.2, w * 0.09));
    ctx.restore();
}
function sceneCairoMinarets(ctx, W, H, t, text, u, mu) {
    const st = stateFor('minaret', 131);
    const short = Math.min(W, H);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#101a3c');
    sky.addColorStop(0.42, '#3a2b5c');
    sky.addColorStop(0.74, '#9a5550');
    sky.addColorStop(0.92, '#dd8f57');
    sky.addColorStop(1, '#f0ab6a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    drawStars(ctx, W, H * 0.42, t, st.stars);
    drawCrescent(ctx, W * 0.20, H * 0.115, 56 * mu, 1 + 0.05 * Math.sin(t * 0.65));
    for (let i = 0; i < 3; i++) {
        const cx2 = ((t * (0.008 + i * 0.004) + i * 0.4) % 1.3 - 0.15) * W;
        const cyy = H * (0.20 + i * 0.085);
        ctx.fillStyle = 'rgba(245, 215, 195, 0.09)';
        ctx.beginPath();
        ctx.ellipse(cx2, cyy, W * 0.17, 9 * mu, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    const hg = ctx.createRadialGradient(W * 0.62, H * 0.90, 10, W * 0.62, H * 0.90, W * 0.9);
    hg.addColorStop(0, 'rgba(255, 186, 120, 0.28)');
    hg.addColorStop(1, 'rgba(255, 186, 120, 0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, H * 0.55, W, H * 0.45);

    const body = '#0a0a16';
    const rim = 'rgba(255, 176, 116, 0.55)';
    const gy = H * 0.905;

    ctx.fillStyle = body;
    const rnd = mulberry32(400);
    let bx = -W * 0.05;
    while (bx < W * 1.05) {
        const bw = (40 + rnd() * 90) * mu;
        const bh = (18 + rnd() * 40) * mu;
        ctx.fillRect(bx, gy - bh, bw, bh + 4 * mu);
        bx += bw + 2 * mu;
    }
    const dome = (cx, r, baseY) => {
        ctx.fillStyle = body;
        ctx.fillRect(cx - r * 0.72, baseY - r * 0.34, r * 1.44, r * 0.34);
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.86, baseY - r * 0.34);
        ctx.quadraticCurveTo(cx - r * 0.86, baseY - r * 1.16, cx, baseY - r * 1.24);
        ctx.quadraticCurveTo(cx + r * 0.86, baseY - r * 1.16, cx + r * 0.86, baseY - r * 0.34);
        ctx.closePath(); ctx.fill();
        ctx.fillRect(cx - r * 0.05, baseY - r * 1.36, r * 0.10, r * 0.14);
        ctx.beginPath(); ctx.arc(cx, baseY - r * 1.38, r * 0.11, 0, Math.PI * 2); ctx.fill();
        mnRim(ctx, [[cx + r * 0.55, baseY - r * 0.95], [cx + r * 0.86, baseY - r * 0.36]], rim, Math.max(1.2, r * 0.06));
    };
    dome(W * 0.30, short * 0.085, gy);
    dome(W * 0.72, short * 0.070, gy);
    dome(W * 0.93, short * 0.050, gy);

    mnSpiral(ctx, W * 0.09, gy, H * 0.255, 34 * mu, body, rim, t);
    mnMamluk(ctx, W * 0.255, gy, H * 0.315, 40 * mu, body, rim, t);
    mnPencil(ctx, W * 0.475, gy, H * 0.360, 30 * mu, body, rim, t);
    mnLantern(ctx, W * 0.665, gy, H * 0.330, 42 * mu, body, rim, t);
    mnPencil(ctx, W * 0.875, gy, H * 0.290, 26 * mu, body, rim, t);

    const rnd2 = mulberry32(402);
    for (let i = 0; i < 46; i++) {
        const lx = rnd2() * W;
        const ly = gy - rnd2() * 34 * mu;
        const tw2 = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (1 + rnd2() * 3) + rnd2() * 6));
        ctx.fillStyle = 'rgba(255, 196, 100, ' + (0.6 * tw2).toFixed(3) + ')';
        ctx.fillRect(lx, ly, 3.2 * mu, 3.2 * mu);
    }
    ctx.fillStyle = '#07070f';
    ctx.fillRect(0, gy + 4 * mu, W, H - gy - 4 * mu);

    drawParticles(ctx, W, H, t, st.particles.slice(0, 18), 'rgba(255, 209, 128, 0.5)');
    drawScrim(ctx, W, H * 0.33, H * 0.26);
    drawTextBlock(ctx, W, H, H * 0.375, t, text, '#ffe9b8', [0.14, 0.60]);
}
