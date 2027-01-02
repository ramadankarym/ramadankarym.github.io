#!/usr/bin/env node
/* الخريطة الوحيدة: sitemap.xml. بيقراها ويتأكد إنها نضيفة.

   تاريخ الملف (٢ يناير ٢٠٢٧): كان فيه تلات ملفات لنفس الحقيقة —
   sitemap.xml و sitemaps/main.xml (نسخة بايت ببايت) و sitemap-index.xml بيشاور
   على التانية، والاتنين معرّفين في robots.txt. جوجل كان بيقرا نفس الـ٢٣٦ لينك
   مرتين، والشاشة في Search Console قالت «تعذّر جلب الملف» للتلاتة.
   دلوقتي ملف واحد بس، وسطر واحد في robots.txt.

   وكمان: lastmod اتشال بالكامل. المولّد كان بيكتب تاريخ آخر كوميت لكل صفحة،
   والصفحات بتتغير كل يوم بالرندر (أرقام العدّاد) من غير كوميت — فالتاريخ كان
   بيكدب في الاتجاهين. جوجل بتتجاهل lastmod اللي مش موثوق فيه، والأمانة إننا
   ما نكتبهوش.

   الاستخدام: node tools/sitemap/build.mjs [--check] */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = path.join(ROOT, 'sitemap.xml');
const CHECK = process.argv.includes('--check');

const xml = fs.readFileSync(SRC, 'utf8');
if (!xml.includes('</urlset>')) { console.error('✗ sitemap.xml ناقص: مفيش </urlset>'); process.exit(1); }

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
const withLastmod = entries.filter((e) => e.lastmod).map((e) => e.loc);

const block = kept.map((e) => `  <url>\n    <loc>${e.loc}</loc>\n  </url>`).join('\n');
const next = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${block}\n</urlset>\n`;

if (CHECK) {
  const problems = [];
  if (dupes.length) problems.push(`${dupes.length} لينك مكرر: ${dupes.slice(0, 5).join(' · ')}`);
  if (withLastmod.length) problems.push(`${withLastmod.length} لينك فيه <lastmod> — الخريطة دي مبتكتبش lastmod (شوف تعليق المولّد)`);
  if (fs.existsSync(SRC) && fs.readFileSync(SRC, 'utf8') !== next) problems.push('sitemap.xml مش مرتّب زي ما المولّد بيكتبه — شغّل node tools/sitemap/build.mjs');
  if (problems.length) { console.error('✗ sitemap.xml: ' + problems.join(' · ')); process.exit(1); }
  console.log(`✓ sitemap.xml: ${kept.length} رابط، بلا تكرار وبلا lastmod`);
  process.exit(0);
}

fs.writeFileSync(SRC, next);
console.log(`sitemap: ${kept.length} رابط · مكرر اتشال ${dupes.length} · lastmod مش مكتوب`);
if (dupes.length) console.log('  مكرر:', dupes.slice(0, 5).join(' · '));
