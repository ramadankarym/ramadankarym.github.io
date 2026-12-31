#!/usr/bin/env node
/* اختبارات فحص اللي بيتنشر — بتعمل شجرات مؤقتة وبتشغّل الفحص على كل واحدة.

   الحالة اللي بتمسك العيب الحقيقي: robots.txt بينادي على خريطة مش موجودة
   (اللي حصل من ٢٧ نوفمبر لـ٢١ ديسمبر). preflight القديم مكانش بيمسكها لأن
   الاسم كان متثبت في الكود على sitemap-index.xml بس.
*/
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CHECK = path.join(HERE, 'check-published.mjs');
const SITE = 'https://ramadankarym.github.io';

const mk = (files) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pubcheck-'));
  for (const [rel, body] of Object.entries(files)) {
    const p = path.join(dir, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, body);
  }
  return dir;
};

const robots = (sitemaps, disallowAll = false) =>
  `User-agent: *\n${disallowAll ? 'Disallow: /\n' : 'Allow: /\n'}\n${sitemaps.map((u) => `Sitemap: ${u}\n`).join('')}`;

const urlset = (urls) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${u}</loc></url>\n`)
    .join('')}</urlset>\n`;

const index = (locs) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${locs
    .map((u) => `  <sitemap><loc>${u}</loc></sitemap>\n`)
    .join('')}</sitemapindex>\n`;

const PAGE = '<!doctype html><title>صفحة</title>';

const CASES = [];

function test(name, files, expectOk, expectText) {
  CASES.push({ name, files, expectOk, expectText });
}

// ١) شجرة سليمة: robots → index → main.xml → صفحة موجودة
test('شجرة سليمة: robots → index → main.xml → صفحة', {
  'robots.txt': robots([`${SITE}/sitemap-index.xml`]),
  'sitemap-index.xml': index([`${SITE}/sitemaps/main.xml`]),
  'sitemaps/main.xml': urlset([`${SITE}/`]),
  'index.html': PAGE,
}, true);

// ٢) العيب الأصلي: robots بينادي على خريطة مش موجودة
test('robots بينادي على خريطة مش موجودة = FAIL (العيب الأصلي)', {
  'robots.txt': robots([`${SITE}/sitemap-2027.xml`]),
  'sitemap-index.xml': index([`${SITE}/sitemaps/main.xml`]),
  'sitemaps/main.xml': urlset([`${SITE}/`]),
  'index.html': PAGE,
}, false, 'مش موجود');

// ٣) الـindex بيشاور على خريطة مش موجودة
test('index بيشاور على sitemaps/main.xml مش موجود = FAIL', {
  'robots.txt': robots([`${SITE}/sitemap-index.xml`]),
  'sitemap-index.xml': index([`${SITE}/sitemaps/main.xml`]),
  'index.html': PAGE,
}, false, 'sitemaps/main.xml');

// ٤) Disallow: / على الإنتاج
test('robots فيه «Disallow: /» = FAIL (بوش معاينة على الإنتاج)', {
  'robots.txt': robots([`${SITE}/sitemap-index.xml`], true),
  'sitemap-index.xml': index([`${SITE}/sitemaps/main.xml`]),
  'sitemaps/main.xml': urlset([`${SITE}/`]),
  'index.html': PAGE,
}, false, 'Disallow');

// ٥) مفيش سطر Sitemap خالص
test('robots مفيهوش سطر Sitemap = FAIL', {
  'robots.txt': 'User-agent: *\nAllow: /\n',
  'index.html': PAGE,
}, false, 'Sitemap');

// ٦) رابط في الخريطة من غير صفحة
test('رابط في الخريطة من غير صفحة = FAIL', {
  'robots.txt': robots([`${SITE}/sitemap-index.xml`]),
  'sitemap-index.xml': index([`${SITE}/sitemaps/main.xml`]),
  'sitemaps/main.xml': urlset([`${SITE}/`, `${SITE}/missing-page/`]),
  'index.html': PAGE,
}, false, 'missing-page');

let bad = 0;
for (const c of CASES) {
  const dir = mk(c.files);
  let code = 0;
  let out = '';
  try {
    out = execFileSync(process.execPath, [CHECK, '--dir', dir], { encoding: 'utf8' });
  } catch (e) {
    code = e.status ?? 1;
    out = `${e.stdout || ''}${e.stderr || ''}`;
  }
  const ok = (code === 0) === c.expectOk && (!c.expectText || out.includes(c.expectText));
  if (!ok) bad++;
  console.log(`${ok ? '✓' : '✗'} ${c.name} — كود ${code} (المتوقع ${c.expectOk ? 0 : 'غير صفري'})`);
  if (!ok) console.log(out.trim().split('\n').map((l) => `    ${l}`).join('\n'));
  fs.rmSync(dir, { recursive: true, force: true });
}

console.log(`\nكل الحالات (${CASES.length}) ${bad ? `فيها ${bad} مختلف عن المتوقع` : 'زي المتوقع'}`);
process.exit(bad ? 1 : 0);
