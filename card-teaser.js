// قسم كارت التهنئة — نسخة ٢: تلات كروت جاهزة (فردي / عيلة / خطوبة)، كل واحد
// بيتقري بكارت حقيقي من نفس محرّك /card/. الاختيار بيحدّد الزرار بس.
import { drawCard, loadCardAssets } from './card/card-scene.js?v=8';

const TEMPLATES = [
  { id: 'solo', title: 'فردي', desc: 'اسم واحد — تهنئة شخصية', bg: 'fanous', names: ['أحمد'], from: 'رمضان كريم' },
  { id: 'family', title: 'عيلة', desc: 'أسامي العيلة كلها في كارت واحد', bg: 'masjid', names: ['ماما', 'بابا', 'أحمد', 'فاطمة'], from: 'رمضان كريم' },
  { id: 'couple', title: 'خطوبة / زوجين', desc: 'اسمين — مباركة أو تهنئة', bg: 'hilal', names: ['محمد', 'سارة'], from: 'كل سنة وأنتم طيبين' },
];

const row = document.getElementById('ct2-row');
if (row) {
  const state = { pick: 'family' };
  const cta = document.getElementById('ct2-cta');
  const paintAll = (assets) => {
    for (const t of TEMPLATES) {
      const cv = row.querySelector(`[data-t="${t.id}"] canvas`);
      drawCard(cv.getContext('2d'), cv.width, cv.height, { bg: t.bg, names: t.names, from: t.from, logo: assets.logo });
    }
  };
  const select = (id) => {
    state.pick = id;
    for (const el of row.children) el.classList.toggle('is-on', el.dataset.t === id);
    const t = TEMPLATES.find((x) => x.id === id);
    if (cta) cta.textContent = `كمّل بكارت ${t.title}`;
  };
  for (const t of TEMPLATES) {
    const el = document.createElement('div');
    el.className = 'ct2-item';
    el.dataset.t = t.id;
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.innerHTML = `<canvas width="1080" height="1920" aria-label="كارت ${t.title}"></canvas><span class="ct2-name">${t.title}</span><span class="ct2-desc">${t.desc}</span>`;
    el.addEventListener('click', () => select(t.id));
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(t.id); } });
    row.appendChild(el);
  }
  loadCardAssets(new URL('./logo-256.webp', import.meta.url).href).then((assets) => { paintAll(assets); select(state.pick); });
}
