// قسم كارت التهنئة في الرئيسية: اكتب الأسامي وكلامك، والكارت بيترسم على جهازك.
// محرّك الكارت (card-scene.js) مش بيتحمّل غير لما القسم يقرّب من الشاشة.
const FALLBACK = ['ماما', 'بابا'];
const block = document.getElementById('card-teaser');
const input = document.getElementById('ct3-input');
const big = document.getElementById('ct3-canvas');
const chips = document.getElementById('ct3-chips');
const msgEl = document.getElementById('ct3-message');

if (block && input && big && chips) {
  const state = { bg: null, names: FALLBACK, message: '' };
  let mod = null, assets = null, started = false;
  const stage = big.closest('.ct3-stage');
  const wrap = big.closest('.ct3-cwrap');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // الرسم على قدر الشاشة: الموبايل مش محتاج ١٠٨٠×١٩٢٠
  const sizeCanvas = () => {
    const cssW = big.clientWidth || 322;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.min(1080, Math.max(540, Math.round(cssW * dpr)));
    const h = Math.round(w * 1920 / 1080);
    if (big.width !== w || big.height !== h) { big.width = w; big.height = h; }
  };

  const paint = () => {
    if (!mod || !assets || !state.bg) return;
    const names = state.names.length ? state.names : FALLBACK;
    const ctx = big.getContext('2d');
    // الرسم دايمًا بإحداثيات ١٠٨٠×١٩٢٠، والـcanvas بيتصغّر على قدر الشاشة
    const k = big.width / 1080;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, 1080, 1920);
    mod.drawCard(ctx, 1080, 1920, {
      bg: state.bg, names, from: 'رمضان كريم', logo: assets.logo, message: state.message,
    });
  };

  const parse = (v) => v.split(/[،,\n]+/).map((s) => s.trim()).filter(Boolean).slice(0, 10);

  const sweep = (cls, ms) => {
    if (calm || !stage) return;
    stage.classList.remove(cls);
    void stage.offsetWidth;
    stage.classList.add(cls);
    setTimeout(() => stage.classList.remove(cls), ms);
  };

  let timer = 0;
  let settle = 0;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    clearTimeout(settle);
    timer = setTimeout(() => {
      state.names = parse(input.value);
      paint();
      sweep('is-typing', 440);
    }, 90);
    settle = setTimeout(() => { if (parse(input.value).length) sweep('is-done', 980); }, 860);
  });

  if (msgEl) msgEl.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { state.message = msgEl.value.trim(); paint(); sweep('is-typing', 440); }, 90);
  });

  // تنزيل الكارت من غير ما الزائر يسيب الصفحة — نسخة كاملة ١٠٨٠×١٩٢٠
  const dlBtn = document.getElementById('ct3-download');
  const download = () => {
    if (!mod || !assets || !state.bg) return;
    const names = state.names.length ? state.names : FALLBACK;
    const out = document.createElement('canvas');
    out.width = 1080; out.height = 1920;
    mod.drawCard(out.getContext('2d'), 1080, 1920, {
      bg: state.bg, names, from: 'رمضان كريم', logo: assets.logo, message: state.message,
    });
    const label = dlBtn.textContent;
    out.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'ramadan-kareem-card.png';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      dlBtn.textContent = 'اتنزّل ✓';
      setTimeout(() => { dlBtn.textContent = label; }, 1800);
    }, 'image/png');
  };
  if (dlBtn) dlBtn.addEventListener('click', download);

  const start = () => {
    if (started) return;
    started = true;
    sizeCanvas();
    import('./card/card-scene.js?v=9').then(async (m) => {
      mod = m;
      state.bg = m.BACKGROUNDS[0].id;
      for (const b of m.BACKGROUNDS.slice(0, 8)) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ct3-chip' + (b.id === state.bg ? ' is-on' : '');
        btn.dataset.bg = b.id;
        btn.setAttribute('aria-label', b.name || b.id);
        const cv = document.createElement('canvas');
        cv.width = 64; cv.height = 64;
        m.drawBackground(cv.getContext('2d'), 64, 64, b.id);
        btn.appendChild(cv);
        btn.addEventListener('click', () => {
          const apply = () => {
            state.bg = b.id;
            for (const x of chips.children) x.classList.toggle('is-on', x.dataset.bg === b.id);
            paint();
          };
          if (calm || !wrap) return apply();
          wrap.classList.add('is-flip');
          setTimeout(apply, 165);
          setTimeout(() => wrap.classList.remove('is-flip'), 340);
        });
        chips.appendChild(btn);
      }
      assets = await m.loadCardAssets(new URL('./logo-256.webp', import.meta.url).href);
      paint();
    });
  };

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) { start(); io.disconnect(); }
    }, { rootMargin: '500px 0px' });
    io.observe(block);
  } else start();

  window.addEventListener('resize', () => { if (started) { sizeCanvas(); paint(); } }, { passive: true });
}
