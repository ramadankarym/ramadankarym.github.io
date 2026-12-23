// قسم كارت التهنئة — الكتابة على الرئيسية مباشرةً، والكارت بيتحدّث مع كل حرف.
// نفس محرّك /card/ بالظبط، ومفيش أي حاجة بتترفع على السيرفر.
// طبقة الحركة كلها CSS (transform/opacity) وبتتحترم لو الزائر طالب حركة أقل.
import { BACKGROUNDS, drawCard, drawBackground, loadCardAssets } from './card/card-scene.js?v=9';

const FALLBACK = ['ماما', 'بابا'];
const input = document.getElementById('ct3-input');
const big = document.getElementById('ct3-canvas');
const chips = document.getElementById('ct3-chips');
const msgEl = document.getElementById('ct3-message');
if (input && big && chips) {
  const state = { bg: BACKGROUNDS[0].id, names: FALLBACK, message: '' };
  let assets = null;

  const block = document.getElementById('card-teaser');
  const stage = big.closest('.ct3-stage');
  const wrap = big.closest('.ct3-cwrap');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const paint = () => {
    if (!assets) return;
    const names = state.names.length ? state.names : FALLBACK;
    drawCard(big.getContext('2d'), big.width, big.height, {
      bg: state.bg, names, from: 'رمضان كريم', logo: assets.logo, message: state.message,
    });
  };

  const parse = (v) => v.split(/[،,\n]+/).map((s) => s.trim()).filter(Boolean).slice(0, 10);

  // لمعة خفيفة مع كل تعديل، ولمعة واحدة أقوى لما الاسم يخلص
  const sweep = (cls, ms) => {
    if (calm || !stage) return;
    stage.classList.remove(cls);
    void stage.offsetWidth;
    stage.classList.add(cls);
    setTimeout(() => stage.classList.remove(cls), ms);
  };

  let timer = 0;
  let settle = 0;
  if (msgEl) msgEl.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { state.message = msgEl.value.trim(); paint(); sweep('is-typing', 440); }, 90);
  });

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

  for (const b of BACKGROUNDS.slice(0, 8)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ct3-chip' + (b.id === state.bg ? ' is-on' : '');
    btn.dataset.bg = b.id;
    btn.setAttribute('aria-label', b.name || b.id);
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    drawBackground(cv.getContext('2d'), 64, 64, b.id);
    btn.appendChild(cv);
    btn.addEventListener('click', () => {
      const apply = () => {
        state.bg = b.id;
        for (const x of chips.children) x.classList.toggle('is-on', x.dataset.bg === b.id);
        paint();
      };
      if (calm || !wrap) return apply();
      // الكارت بيتقلب بدل ما يتغيّر فجأة
      wrap.classList.add('is-flip');
      setTimeout(apply, 165);
      setTimeout(() => wrap.classList.remove('is-flip'), 340);
    });
    chips.appendChild(btn);
  }

  // دخول القسم مع السكرول + نجوم عايمة (عناصر CSS بس، مفيش صور)
  if (!calm && block) {
    block.classList.add('ct3-motion');
    const sky = block.querySelector('.ct3-sky');
    if (sky) {
      for (let i = 0; i < 9; i++) {
        const s = document.createElement('i');
        s.style.setProperty('--x', (7 + i * 10 + (i % 3) * 3) + '%');
        s.style.setProperty('--s', (3 + (i % 3) * 2) + 'px');
        s.style.setProperty('--dur', (42 + i * 6) + 's');
        s.style.setProperty('--delay', (-i * 5) + 's');
        sky.appendChild(s);
      }
    }
    const io = new IntersectionObserver((es) => {
      for (const e of es) {
        if (e.isIntersecting) { block.classList.add('is-in'); io.disconnect(); }
      }
    }, { threshold: 0.15 });
    io.observe(block);
  }

  loadCardAssets(new URL('./logo-256.webp', import.meta.url).href).then((a) => { assets = a; paint(); });
}
