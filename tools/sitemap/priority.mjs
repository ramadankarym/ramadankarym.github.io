#!/usr/bin/env node
/* بيولّد sitemaps/sitemap-2027.xml — خريطة صغيرة مسطّحة بأهم ٤٠ صفحة.
   ليه: جوجل بيحاول يقرا الخرائط الكبيرة ويرجع «تعذّرت قراءة خريطة الموقع» من ١٩ ديسمبر،
   و٠ صفحة مكتشفة. الملف الصغير أسهل في القبول، وباقي الـ٢٣٢ صفحة تيجي بعد ما الاكتشاف يشتغل.

   الاستخدام:
     node tools/sitemap/priority.mjs          يكتب sitemaps/sitemap-2027.xml
     node tools/sitemap/priority.mjs --check  يتأكد إنه متزامن (بيرجع ١ لو مختلف)

   lastmod بيتاخد من sitemaps/main.xml (المحسوب من git) — مش بيتحسب هنا تاني. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ORIGIN = 'https://ramadankarym.github.io';
const OUT = path.join(ROOT, 'sitemaps/sitemap-2027.xml');
const SRC = path.join(ROOT, 'sitemaps/main.xml');

// الترتيب مقصود: الأهم الأول. ٤٠ سطر بالظبط — لو زاد، جوجل بياخد وقت أطول في القبول.
const PRIORITY = [
  '/',
  '/ramadan-2027-egypt/',
  '/ramadan-1448-gregorian/',
  '/imsakiyya/',
  '/imsakiyya/cairo/',
  '/imsakiyya/alexandria/',
  '/imsakiyya/giza/',
  '/imsakiyya/portsaid/',
  '/imsakiyya/suez/',
  '/imsakiyya/dakahlia/',
  '/imsakiyya/sharqia/',
  '/imsakiyya/gharbia/',
  '/imsakiyya/menoufia/',
  '/imsakiyya/beheira/',
  '/imsakiyya/ismailia/',
  '/imsakiyya/fayoum/',
  '/imsakiyya/asyut/',
  '/imsakiyya/sohag/',
  '/card/',
  '/adhkar/',
  '/muallem/',
  '/muallem/wird/',
  '/qada/',
  '/khotta/',
  '/en/',
  '/en/ramadan-2027/',
  '/en/how-many-days-until-ramadan/',
  '/en/imsakiyya/',
  '/en/imsakiyya/cairo/',
  '/en/imsakiyya/alexandria/',
  '/en/qada/',
  '/en/khotta/',
  '/imsakiyya/minya/',
  '/imsakiyya/qena/',
  '/imsakiyya/luxor/',
  '/imsakiyya/aswan/',
  '/about/',
  '/terms/',
  '/privacy/',
  '/sponsors/',
];

function lastmods() {
  const map = new Map();
  if (!fs.existsSync(SRC)) return map;
  const xml = fs.readFileSync(SRC, 'utf8');
  for (const m of xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)) {
    map.set(m[1], m[2] || null);
  }
  return map;
}

const mods = lastmods();
const missing = PRIORITY.filter((p) => !mods.has(ORIGIN + p));
if (missing.length) {
  console.error('لينكات مش في sitemaps/main.xml (مش هتتكتب):\n  ' + missing.join('\n  '));
}

const body = PRIORITY.filter((p) => mods.has(ORIGIN + p))
  .map((p) => {
    const loc = ORIGIN + p;
    const lm = mods.get(loc);
    return '  <url>\n    <loc>' + loc + '</loc>' + (lm ? '\n    <lastmod>' + lm + '</lastmod>' : '') + '\n  </url>';
  })
  .join('\n');

const xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
  + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + body + '\n</urlset>\n';

if (process.argv.includes('--check')) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (cur !== xml) {
    console.error('sitemaps/sitemap-2027.xml مش متزامن — شغّل node tools/sitemap/priority.mjs');
    process.exit(1);
  }
  console.log('sitemaps/sitemap-2027.xml متزامن (' + PRIORITY.length + ' لينك)');
  process.exit(0);
}

fs.writeFileSync(OUT, xml);
console.log('كتبت sitemaps/sitemap-2027.xml: ' + PRIORITY.filter((p) => mods.has(ORIGIN + p)).length + ' لينك');
