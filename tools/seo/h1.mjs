#!/usr/bin/env node
/* كل صفحة مفهرسة ليها <h1> واحد (تقرير Bing Webmaster، ٢ يناير ٢٠٢٧: «H1 tag missing — 5»).

   القاعدة:
   - صفحة فيها <meta name="robots" content="noindex"> مستثناة (ودجت/تحويل).
   - صفحة تحويل (meta refresh) مستثناة.
   - غير كده: لازم <h1> واحد بالظبط. صفر = مخالفة، وأكتر من واحد = مخالفة
     (العنوان الرئيسي لازم يبقى واحد عشان الزاحف يعرف موضوع الصفحة).

   الاستخدام: node tools/seo/h1.mjs [--json] [--self-test]
   أكواد الخروج: 0 سليم · 1 فيه صفحة من غير h1 أو بأكتر من واحد
*/
import {readFileSync, readdirSync, statSync} from 'node:fs';
import path from 'node:path';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');

export function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === '.git' || name === 'node_modules') continue;
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.html')) out.push(p);
  }
  return out;
}

export function checkPage(text) {
  // مش صفحة كاملة (سنّيبت/جزء كود محفوظ) — مش من شغلنا هنا
  if (!/<html/i.test(text) || !/<\/body>/i.test(text)) return null;
  if (/http-equiv="refresh"/i.test(text)) return null;           // صفحة تحويل
  if (/<meta\s+name="robots"[^>]*content="[^"]*noindex/i.test(text)) return null;
  const n = (text.match(/<h1\b/gi) || []).length;
  if (n === 0) return {n, why: 'مفيش h1'};
  if (n > 1) return {n, why: `أكتر من h1 (${n})`};
  return null;
}

function selfTest() {
  let ok = 0, bad = 0;
  const t = (l, c) => { console.log(`${c ? '✓' : '✗'} ${l}`); c ? ok++ : bad++; };
  t('صفحة فيها h1 واحد = سليمة', checkPage('<html><body><h1>عنوان</h1></body></html>') === null);
  t('صفحة من غير h1 = مخالفة', (checkPage('<html><body><h2>x</h2></body></html>') || {}).why === 'مفيش h1');
  t('اتنين h1 = مخالفة', (checkPage('<html><body><h1>a</h1><h1>b</h1></body></html>') || {}).why === 'أكتر من h1 (2)');
  t('noindex مستثناة', checkPage('<html><head><meta name="robots" content="noindex"></head><body><h2>x</h2></body></html>') === null);
  t('صفحة تحويل مستثناة', checkPage('<html><head><meta http-equiv="refresh" content="0; url=/x/"></head><body></body></html>') === null);
  t('h2 مش بيتحسب h1', (checkPage('<html><body><h2>a</h2><h3>b</h3></body></html>') || {}).why === 'مفيش h1');
  t('جزء كود مش صفحة = مستثنى', checkPage('<button>x</button>') === null);
  console.log(`${bad ? '✗' : '✓'} ${ok}/${ok + bad}`);
  process.exit(bad ? 1 : 0);
}

if (process.argv.includes('--self-test')) selfTest();
else {
  const files = walk(ROOT);
  const bad = [];
  for (const f of files) {
    const r = checkPage(readFileSync(f, 'utf8'));
    if (r) bad.push({rel: path.relative(ROOT, f), ...r});
  }
  if (process.argv.includes('--json')) console.log(JSON.stringify({pages: files.length, problems: bad}, null, 1));
  else {
    for (const b of bad.slice(0, 20)) console.log(`✗ ${b.rel} — ${b.why}`);
    console.log(bad.length ? `صفحات فيها مشكلة h1: ${bad.length}` : `✓ كل الصفحات المفهرسة ليها h1 واحد (${files.length} صفحة)`);
  }
  process.exit(bad.length ? 1 : 0);
}
