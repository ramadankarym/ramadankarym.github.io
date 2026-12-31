#!/usr/bin/env node
/* ترخيص الصور في البيانات المنظمة — ImageObject مستقل لكل صورة أساسية.
   Search Console (تقرير «البيانات الوصفية للصور») بيدوّر على creditText ·
   copyrightNotice · license · acquireLicensePage على ImageObject.
   اللي متداخل في Organization.logo مش بيتعدّ (اتأكدنا بالفاليديتور ١ يناير)،
   فبنحط ImageObject مستقل جنبه في نفس الـ@graph — من غير أي تغيير مرئي.

   الاستخدام:
     node tools/seo/image-license.mjs --check    يفشل لو أي صورة أساسية ناقصة
     node tools/seo/image-license.mjs            يضيف الناقص (idempotent)
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CHECK = process.argv.includes('--check');
const SITE = 'https://ramadankarym.github.io';

export const LICENSE = {
  creditText: 'رمضان كريم',
  copyrightNotice: 'رمضان كريم',
  license: `${SITE}/terms/`,
  acquireLicensePage: `${SITE}/terms/`,
};

// الصور الأساسية: الـid الثابت، المسار، المقاس، الامتداد، والكابشن
export const IMAGES = [
  { id: `${SITE}/#logo-image`, file: 'icon-logo-512.png', w: 512, h: 512, fmt: 'image/png', caption: 'شعار رمضان كريم' },
  { id: `${SITE}/#social-card-image`, file: 'social-card-v2.png', w: 1200, h: 630, fmt: 'image/png', caption: 'رمضان كريم: عدّاد رمضان ١٤٤٨ هـ وأداة فيديو التهنئة' },
  { id: `${SITE}/#hero-image`, file: 'brand/assets/crescent/crescent.svg', w: 200, h: 200, fmt: 'image/svg+xml', caption: 'هلال رمضان — رسمة الموقع' },
];

const PAGES = ['index.html', 'en/index.html'];

function nodeFor(img) {
  return {
    '@type': 'ImageObject',
    '@id': img.id,
    url: `${SITE}/${img.file}`,
    contentUrl: `${SITE}/${img.file}`,
    width: img.w,
    height: img.h,
    encodingFormat: img.fmt,
    caption: img.caption,
    inLanguage: 'ar',
    creator: { '@id': `${SITE}/#org` },
    ...LICENSE,
  };
}

const LD = /(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/;

let bad = [];
let changed = 0;
for (const rel of PAGES) {
  const file = path.join(ROOT, rel);
  const html = fs.readFileSync(file, 'utf8');
  const m = html.match(LD);
  if (!m) { bad.push(`${rel}: مفيش JSON-LD`); continue; }
  const data = JSON.parse(m[2]);
  const graph = data['@graph'] || (data['@graph'] = []);
  const have = new Set(graph.map((n) => n['@id']));
  if (CHECK) {
    for (const img of IMAGES) {
      if (!have.has(img.id)) { bad.push(`${rel}: مفيش ImageObject مستقل ${img.id}`); continue; }
      const n = graph.find((g) => g['@id'] === img.id);
      for (const k of Object.keys(LICENSE)) {
        if (n[k] !== LICENSE[k]) bad.push(`${rel}: ${img.id} — ${k} ${n[k] ? 'غلط' : 'ناقص'}`);
      }
    }
    continue;
  }
  let touched = false;
  for (const img of IMAGES) {
    if (!have.has(img.id)) { graph.push(nodeFor(img)); touched = true; continue; }
    // موجود: نصلّح أي حقل ناقص أو غلط (مش بنسيب عقدة مكسورة)
    const n = graph.find((g) => g['@id'] === img.id);
    const want = nodeFor(img);
    for (const k of Object.keys(want)) {
      if (JSON.stringify(n[k]) !== JSON.stringify(want[k])) { n[k] = want[k]; touched = true; }
    }
  }
  if (touched) {
    fs.writeFileSync(file, html.replace(LD, (mm, open, _body, close) => open + JSON.stringify(data) + close));
    changed++;
  }
}

if (CHECK) {
  if (bad.length) {
    console.log(`✗ ترخيص الصور: ${bad.length} مشكلة`);
    for (const b of bad.slice(0, 20)) console.log('  - ' + b);
    process.exit(1);
  }
  console.log(`✓ ${IMAGES.length} صورة أساسية في ${PAGES.length} صفحة — الحقول الأربعة موجودة`);
  process.exit(0);
}
console.log(`اتظبط ${changed} صفحة`);
