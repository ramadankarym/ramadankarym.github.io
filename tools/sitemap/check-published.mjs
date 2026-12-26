#!/usr/bin/env node
/* فحص اللي بيتنشر فعلًا: robots.txt والخرايط، من مجلد جاهز للنشر.

   السبب (بند ٦٧): robots.txt نادى على /sitemap.xml من ٢٧ نوفمبر والملف مكانش موجود
   لحد ٢١ ديسمبر، فجوجل خبط ٤٠٤ وسجّل «تعذّر جلب الملف» ٣ أسابيع. مفيش فحص كان بيربط
   سطر Sitemap في robots.txt بملف حقيقي، ولا كان بيتأكد إن الخرايط اللي بيتنشر هي اللي
   بتتفحص (مش نسخة المصدر).

   الاستخدام:
     node tools/sitemap/check-published.mjs               يفحص المصدر (الريبو)
     node tools/sitemap/check-published.mjs --dir _site   يفحص الشجرة اللي هتتنشر
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE = 'https://ramadankarym.github.io';

const existsFile = (p) => {
  try { return fs.statSync(p).isFile(); } catch { return false; }
};
const readIf = (p) => (existsFile(p) ? fs.readFileSync(p, 'utf8') : null);

export function urlToFile(u) {
  let p = String(u).replace(/^https?:\/\/[^/]+/, '');
  p = decodeURIComponent(p.split('#')[0].split('?')[0]);
  if (p === '' || p.endsWith('/')) p += 'index.html';
  else if (!path.extname(p)) p += '/index.html';
  return p.replace(/^\//, '');
}

const locsOf = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());

/* بيرجّع مصفوفة أخطاء فاضية = تمام. */
export function validatePublished(root) {
  const DIR = path.resolve(root);
  const errors = [];
  const rel = (p) => path.relative(DIR, p).split(path.sep).join('/');

  const robots = readIf(path.join(DIR, 'robots.txt'));
  if (robots === null) {
    errors.push(`robots.txt مش موجود في ${rel(DIR) || '.'}`);
    return errors;
  }

  // ١) الموقع مش مقفول على جوجل
  const disallowAll = robots
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /^disallow:\s*\/\s*$/i.test(l));
  if (disallowAll.length) {
    errors.push('robots.txt فيه «Disallow: /» — الموقع كله مقفول على جوجل. ده بيحصل لو بناء معاينة كتب على الإنتاج.');
  }

  // ٢) كل سطر Sitemap لازم يوصل لملف حقيقي
  const sitemapLines = [...robots.matchAll(/^sitemap:\s*(\S+)\s*$/gim)].map((m) => m[1]);
  if (!sitemapLines.length) errors.push('robots.txt مفيهوش أي سطر «Sitemap:» — جوجل مش هيعرف الخريطة');

  for (const url of sitemapLines) {
    if (!url.startsWith(`${SITE}/`)) {
      errors.push(`سطر Sitemap بره النطاق: ${url}`);
      continue;
    }
    const file = path.join(DIR, urlToFile(url));
    const xml = readIf(file);
    if (xml === null) {
      errors.push(`robots.txt بينادي على ${url} والملف مش موجود (${rel(file)}) — ده بالظبط اللي جوجل بيسجّله «تعذّر جلب الملف»`);
      continue;
    }

    const isIndex = /<sitemapindex[\s>]/.test(xml);
    const isUrlset = /<urlset[\s>]/.test(xml);
    if (!isIndex && !isUrlset) {
      errors.push(`${url}: الجذر مش <urlset> ولا <sitemapindex>`);
      continue;
    }

    if (isIndex) {
      const idxLocs = locsOf(xml);
      if (!idxLocs.length) errors.push(`${url}: <sitemapindex> مفيهوش أي <loc>`);
      for (const loc of idxLocs) {
        if (!loc.startsWith(`${SITE}/`)) {
          errors.push(`${url}: <loc> بره النطاق: ${loc}`);
          continue;
        }
        const sub = path.join(DIR, urlToFile(loc));
        const subXml = readIf(sub);
        if (subXml === null) {
          errors.push(`${url} بيشاور على ${loc} والملف مش موجود (${rel(sub)})`);
          continue;
        }
        if (!/<urlset[\s>]/.test(subXml)) errors.push(`${loc}: الجذر مش <urlset>`);
        const urls = locsOf(subXml);
        if (!urls.length) errors.push(`${loc}: مفيهوش أي <loc>`);
        const missing = urls.filter((u) => !existsFile(path.join(DIR, urlToFile(u))));
        if (missing.length) {
          errors.push(`${loc}: ${missing.length} رابط من غير صفحة (${missing.slice(0, 5).join(', ')}${missing.length > 5 ? ' …' : ''})`);
        }
      }
    } else {
      const urls = locsOf(xml);
      if (!urls.length) errors.push(`${url}: مفيهوش أي <loc>`);
      const missing = urls.filter((u) => !existsFile(path.join(DIR, urlToFile(u))));
      if (missing.length) {
        errors.push(`${url}: ${missing.length} رابط من غير صفحة (${missing.slice(0, 5).join(', ')}${missing.length > 5 ? ' …' : ''})`);
      }
    }
  }

  return errors;
}

function main() {
  const argv = process.argv.slice(2);
  const i = argv.indexOf('--dir');
  const dir = i >= 0 && argv[i + 1] ? argv[i + 1] : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const errors = validatePublished(dir);
  if (errors.length) {
    console.log(`✗ فحص اللي بيتنشر: ${errors.length} مشكلة`);
    for (const e of errors) console.log(`    - ${e}`);
    process.exit(1);
  }
  console.log('✓ فحص اللي بيتنشر: robots.txt بيوصل لخرايط موجودة، وكل رابط في الخرايط ليه صفحة');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
