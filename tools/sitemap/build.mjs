#!/usr/bin/env node
/* مولّد الخريطة الوحيد.
   قبل كده كان تلات مولّدات (lang · id · ru) بيكتبوا sitemap.xml، وكل واحد بيشيل
   بلوك لغته ويضيفه في آخر الملف — فالملف كان بيتقصف في كل تشغيل، وlastmod بتاع
   id/ru كان بياخد تاريخ البناء فيقول لبنج وجوجل إن صفحات اتغيرت وهي ما اتغيرتش.
   (٢ يناير ٢٠٢٧: القياس قال ٢٣٦ رابط قبل و٢٣٦ بعد، فالروابط ما كانتش بتضيع —
   الضجيج والـlastmod الكدّاب هما العيب.)

   دلوقتي: الملف ده هو الكاتب الوحيد. بيقرا الروابط وlastmod بتاعها من sitemap.xml
   نفسه (المصدر المحفوظ)، بيشيل المكرر، بيكتبه بنفس الترتيب، وبعدها بيكتب
   sitemaps/main.xml و sitemap-index.xml في نفس التشغيل — فمفيش sync.mjs بعده.
   الشغل في المولّدات التانية (id/ru/lang) بقى صفحات بس، مش خرايط.

   الاستخدام: node tools/sitemap/build.mjs [--check] */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = path.join(ROOT, 'sitemap.xml');
const OUT_DIR = path.join(ROOT, 'sitemaps');
const OUT = path.join(OUT_DIR, 'main.xml');
const INDEX = path.join(ROOT, 'sitemap-index.xml');
const SITE = 'https://ramadankarym.github.io';
const CHECK = process.argv.includes('--check');

const xml = fs.readFileSync(SRC, 'utf8');
if (!xml.includes('</urlset>')) { console.error('✗ sitemap.xml ناقص: مفيش </urlset>'); process.exit(1); }

/* كل <url> كامل، بترتيبه في الملف. المكرر بيتشال بترتيب أول ظهور. */
const entries = [...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*(?:<lastmod>([^<]*)<\/lastmod>\s*)?<\/url>/g)]
  .map((m) => ({loc: m[1].trim(), lastmod: (m[2] || '').trim()}));
if (!entries.length) { console.error('✗ sitemap.xml مفيش فيه <loc>'); process.exit(1); }

const seen = new Set();
const kept = [];
const dupes = [];
for (const e of entries) {
  if (seen.has(e.loc)) { dupes.push(e.loc); continue; }
  seen.add(e.loc);
  kept.push(e);
}

const block = kept.map((e) => e.lastmod
  ? `  <url>\n    <loc>${e.loc}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n  </url>`
  : `  <url>\n    <loc>${e.loc}</loc>\n  </url>`).join('\n');
const next = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${block}\n</urlset>\n`;

/* lastmod الـindex = أحدث lastmod في الخريطة (نفس قاعدة sync.mjs). */
const dates = kept.map((e) => e.lastmod).filter(Boolean).sort();
const lastmod = dates.length ? dates[dates.length - 1] : '2026-01-01';
const index = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${SITE}/sitemaps/main.xml</loc>
    <lastmod>${lastmod}</lastmod>
  </sitemap>
</sitemapindex>
`;

if (CHECK) {
  const same = (p, s) => fs.existsSync(p) && fs.readFileSync(p, 'utf8') === s;
  const bad = [[SRC, next], [OUT, next], [INDEX, index]].filter(([p, s]) => !same(p, s)).map(([p]) => path.relative(ROOT, p));
  if (bad.length) { console.error('✗ الخريطة مش متزامنة: ' + bad.join(' · ')); process.exit(1); }
  console.log(`✓ الخريطة متزامنة — ${kept.length} رابط في sitemap.xml و sitemaps/main.xml و sitemap-index.xml`);
  process.exit(0);
}

fs.mkdirSync(OUT_DIR, {recursive: true});
fs.writeFileSync(SRC, next);
fs.writeFileSync(OUT, next);
fs.writeFileSync(INDEX, index);
console.log(`sitemap: ${kept.length} رابط · مكرر اتشال ${dupes.length} · lastmod الـindex ${lastmod}`);
if (dupes.length) console.log('  مكرر:', dupes.slice(0, 5).join(' · '));
