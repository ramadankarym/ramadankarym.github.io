// قسم كارت التهنئة — نسخة ١ (بلوك كامل): معاينة كارت حقيقية بنفس محرّك /card/،
// ومصغرات الخلفيات الـ١٢ تحتها. مفيش تحميل لأي حاجة غير لما القسم يبان.
import { BACKGROUNDS, drawCard, drawBackground, loadCardAssets } from './card/card-scene.js?v=8';

const NAMES = ['ماما', 'بابا', 'أحمد', 'فاطمة'];
const FROM = 'رمضان كريم';

const big = document.getElementById('ct-canvas');
const thumbs = document.getElementById('ct-bgs');
if (big && thumbs) {
  const state = { bg: BACKGROUNDS[0].id };
  let assets = null;

  const paintBig = () => {
    if (!assets) return;
    drawCard(big.getContext('2d'), big.width, big.height, {
      bg: state.bg, names: NAMES, from: FROM, logo: assets.logo,
    });
  };

  const paintThumbs = () => {
    for (const b of BACKGROUNDS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ct-bg' + (b.id === state.bg ? ' is-on' : '');
      btn.dataset.bg = b.id;
      btn.setAttribute('aria-pressed', String(b.id === state.bg));
      const cv = document.createElement('canvas');
      cv.width = 96; cv.height = 170;
      drawBackground(cv.getContext('2d'), cv.width, cv.height, b.id);
      const name = document.createElement('span');
      name.className = 'ct-bg-name';
      name.textContent = b.name || b.id;
      btn.append(cv, name);
      btn.addEventListener('click', () => {
        state.bg = b.id;
        for (const x of thumbs.children) {
          const on = x.dataset.bg === b.id;
          x.classList.toggle('is-on', on);
          x.setAttribute('aria-pressed', String(on));
        }
        paintBig();
      });
      thumbs.appendChild(btn);
    }
  };

  loadCardAssets(new URL('./logo-256.webp', import.meta.url).href).then((a) => {
    assets = a;
    paintThumbs();
    paintBig();
  });
}
