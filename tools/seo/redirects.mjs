#!/usr/bin/env node
/* تحويلات المسارات القديمة (تقرير Bing Webmaster، ٢ يناير ٢٠٢٧: Http 400-499 errors).

   جيت هاب بيدج مش بيعمل redirect من السيرفر (مفيش .htaccess ولا netlify.toml).
   الحل: صفحة صغيرة في نفس المسار القديم — بترجع 200، وفيها canonical + meta
   refresh للمسار الجديد. كده الزائر والزاحف بيوصلوا للمكان الصح بدل 404.

   الاستخدام: node tools/seo/redirects.mjs [--write] [--json] [--self-test]
   أكواد الخروج: 0 سليم · 1 فيه تحويل ناقص أو هدفه مش موجود
*/
import {readFileSync, writeFileSync, existsSync, mkdirSync, mkdtempSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const LIST = 'tools/seo/redirects.json';

export function loadList(root = ROOT) {
  return JSON.parse(readFileSync(path.join(root, LIST), 'utf8')).redirects || [];
}

export function stubHtml(to) {
  const url = `https://ramadankarym.github.io${to}`;
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<title>انتقلت — ${to}</title>
<link rel="canonical" href="${url}">
<meta name="robots" content="noindex,follow">
<meta http-equiv="refresh" content="0; url=${to}">
</head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1f18;color:#e8c987;font-family:system-ui,sans-serif">
<p>الصفحة دي اتنقلت. لو ما اتنقلتش لوحدها: <a style="color:#f3e2b6" href="${to}">اضغط هنا</a>.</p>
</body>
</html>
`;
}

export function problems(root = ROOT) {
  const errs = [];
  for (const r of loadList(root)) {
    if (!r.from || !r.to) { errs.push(`تحويل من غير from/to: ${JSON.stringify(r)}`); continue; }
    if (!r.to.startsWith('/')) errs.push(`هدف مش مطلق: ${r.from} → ${r.to}`);
    // الهدف لازم يكون ملف موجود في الشجرة (مش 404 تاني)
    const t = r.to === '/' ? 'index.html' : path.join(r.to.replace(/^\//, ''), 'index.html');
    if (!existsSync(path.join(root, t))) errs.push(`هدف التحويل مش موجود: ${r.from} → ${r.to} (${t})`);
    const f = path.join(root, r.from);
    if (!existsSync(f)) { errs.push(`صفحة التحويل مش موجودة: ${r.from}`); continue; }
    const s = readFileSync(f, 'utf8');
    if (!s.includes(`rel="canonical" href="https://ramadankarym.github.io${r.to}"`)) errs.push(`canonical غلط في ${r.from}`);
    if (!s.includes(`url=${r.to}"`)) errs.push(`meta refresh غلط في ${r.from}`);
  }
  return errs;
}

function writeAll(root = ROOT) {
  for (const r of loadList(root)) {
    const f = path.join(root, r.from);
    mkdirSync(path.dirname(f), {recursive: true});
    writeFileSync(f, stubHtml(r.to), 'utf8');
    console.log(`✓ ${r.from} → ${r.to}`);
  }
}

function selfTest() {
  let ok = 0, bad = 0;
  const t = (l, c) => { console.log(`${c ? '✓' : '✗'} ${l}`); c ? ok++ : bad++; };
  const root = mkdtempSync(path.join(os.tmpdir(), 'redir-'));
  mkdirSync(path.join(root, 'tools', 'seo'), {recursive: true});
  mkdirSync(path.join(root, 'newpage'), {recursive: true});
  writeFileSync(path.join(root, 'newpage', 'index.html'), '<h1>ok</h1>');
  writeFileSync(path.join(root, 'index.html'), '<h1>home</h1>');
  writeFileSync(path.join(root, 'tools', 'seo', 'redirects.json'),
    JSON.stringify({redirects: [{from: 'old/index.html', to: '/newpage/'}]}));
  t('قبل الكتابة: صفحة التحويل ناقصة = مخالفة', problems(root).some((e) => e.includes('مش موجودة')));
  writeAll(root);
  t('بعد الكتابة: التحويل سليم', problems(root).length === 0);
  writeFileSync(path.join(root, 'tools', 'seo', 'redirects.json'),
    JSON.stringify({redirects: [{from: 'old/index.html', to: '/ghost/'}]}));
  t('هدف مش موجود = مخالفة', problems(root).some((e) => e.includes('هدف التحويل مش موجود')));
  console.log(`${bad ? '✗' : '✓'} ${ok}/${ok + bad}`);
  process.exit(bad ? 1 : 0);
}

const args = process.argv.slice(2);
if (args.includes('--self-test')) selfTest();
else if (args.includes('--write')) { writeAll(); process.exit(0); }
else {
  const errs = problems(ROOT);
  for (const e of errs) console.error(`✗ ${e}`);
  console.log(errs.length ? `${errs.length} مشكلة في التحويلات` : `✓ ${loadList(ROOT).length} تحويل سليم`);
  process.exit(errs.length ? 1 : 0);
}
