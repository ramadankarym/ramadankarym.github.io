// قسم كارت التهنئة — نسخة ٣: الكتابة على الرئيسية مباشرةً، والكارت بيتحدّث مع كل حرف.
// نفس محرّك /card/ بالظبط، ومفيش أي حاجة بتترفع على السيرفر.
import { BACKGROUNDS, drawCard, drawBackground, loadCardAssets } from './card/card-scene.js?v=8';

const FALLBACK = ['ماما', 'بابا'];
const input = document.getElementById('ct3-input');
const big = document.getElementById('ct3-canvas');
const chips = document.getElementById('ct3-chips');
if (input && big && chips) {
  const state = { bg: BACKGROUNDS[0].id, names: FALLBACK };
  let assets = null;

  const paint = () => {
    if (!assets) return;
    const names = state.names.length ? state.names : FALLBACK;
    drawCard(big.getContext('2d'), big.width, big.height, {
      bg: state.bg, names, from: 'رمضان كريم', logo: assets.logo,
    });
  };

  const parse = (v) => v.split(/[،,\n]+/).map((s) => s.trim()).filter(Boolean).slice(0, 10);

  let timer = 0;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { state.names = parse(input.value); paint(); }, 90);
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
      state.bg = b.id;
      for (const x of chips.children) x.classList.toggle('is-on', x.dataset.bg === b.id);
      paint();
    });
    chips.appendChild(btn);
  }

  loadCardAssets(new URL('./logo-256.webp', import.meta.url).href).then((a) => { assets = a; paint(); });
}
