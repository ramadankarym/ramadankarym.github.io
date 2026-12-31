#!/usr/bin/env node
/* كلمة البراند «رمضان كريم» بخط واحد، ومفيش صفحة ترجع لخط تاني.

   بند ١١ في ERROR-LOG: الخط كان بيتغيّر من صفحة لصفحة، والاتفاق بقى على Lalezar.
   الفحص ده بيمنع الرجوع بحاجتين:
   ١) أي قاعدة CSS بتحط `font-family` على `.rk-wordmark` لازم تبدأ بـ'Lalezar'
      (الفولباك بعدها حر — بيختلف حسب لغة الصفحة).
   ٢) كل صفحة بتستخدم `class="rk-wordmark"` لازم تلاقي قاعدة بتعرّفه: يا في
      الـstyle بتاعها، يا في ملف CSS مرتبط بيها. يعني لو الكلاس اتشال من ملف
      الستايل المشترك، الصفحات اللي بتستخدمه بتقع — مش قاعدة واحدة بتعدّي الكل.

   الاستخدام:
     node tools/brand/wordmark-font.mjs             فحص، exit 1 لو لقى مخالفة
     node tools/brand/wordmark-font.mjs --self-test اختبار سلبي للفحص نفسه
*/
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FONT = 'Lalezar';
const SKIP = new Set(['.git', 'node_modules', 'vendor', 'downloads']);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(path.join(dir, e.name), out); }
    else if (/\.(css|html)$/.test(e.name)) out.push(path.join(dir, e.name));
  }
  return out;
}

/* كل قواعد .rk-wordmark اللي فيها font-family */
function rules(text) {
  const out = [];
  const re = /\.rk-wordmark[^{}]*\{([^}]*)\}/g;
  let m;
  while ((m = re.exec(text))) {
    const fm = m[1].match(/font-family\s*:\s*([^;}]+)/i);
    if (fm) out.push(fm[1].trim());
  }
  return out;
}

function firstFamily(v) { return String(v).split(',')[0].replace(/['"]/g, '').trim(); }

/* صفحات بتحط الكلاس في الماركب */
function usesWordmark(html) { return /class=["'][^"']*\brk-wordmark\b/.test(html); }

/* ملفات CSS مرتبطة بالصفحة */
function linkedCss(html) {
  const out = [];
  const re = /<link\b[^>]*>/gi;
  let m;
  while ((m = re.exec(html))) {
    const tag = m[0];
    if (!/rel=["']?stylesheet/i.test(tag)) continue;
    const h = tag.match(/href=["']([^"']+)["']/i);
    if (h) out.push(h[1]);
  }
  return out;
}

function run(dir) {
  const bad = [];
  const missing = [];
  let total = 0;
  const files = walk(dir);
  const texts = new Map(files.map((f) => [f, fs.readFileSync(f, 'utf8')]));
  const defining = new Set(files.filter((f) => rules(texts.get(f)).length));

  for (const [f, text] of texts) {
    const rel = path.relative(dir, f).split(path.sep).join('/');
    for (const v of rules(text)) {
      total++;
      if (firstFamily(v) !== FONT) bad.push(`${rel}: «${v}»`);
    }
    if (!f.endsWith('.html') || !usesWordmark(text)) continue;
    // القوالب اللي جوه tools/ مش صفحات: الستايل بيتحدد وقت التوليد، فمش بنحاسبها
    if (rel.startsWith('tools/')) continue;
    if (defining.has(f)) continue;
    const ok = linkedCss(text).some((href) => {
      const clean = href.split(/[?#]/)[0];
      const site = clean.match(/^https?:\/\/ramadankarym\.github\.io(\/.*)$/i);
      let target;
      if (site) target = path.join(dir, site[1]);
      else if (/^https?:/i.test(clean)) return false;
      else if (clean.startsWith('/')) target = path.join(dir, clean);
      else target = path.resolve(path.dirname(f), clean);
      return defining.has(target);
    });
    if (!ok) missing.push(rel);
  }
  return {bad, missing, total, defining: defining.size};
}

if (process.argv.includes('--self-test')) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wordmark-'));
  const w = (n, s) => fs.writeFileSync(path.join(tmp, n), s);
  w('ok.css', ".rk-wordmark{font-family:'Lalezar',Tajawal,sans-serif}\n.rk-wordmark,.x .rk-wordmark{font-family:'Lalezar',serif}");
  w('page-ok.html', '<link rel="stylesheet" href="ok.css"><p class="rk-wordmark">رمضان كريم</p>');
  w('page-inline.html', '<style>.rk-wordmark{font-family:"Lalezar"}</style><p class="rk-wordmark">x</p>');
  w('page-orphan.html', '<link rel="stylesheet" href="lonely.css"><p class="rk-wordmark">x</p>');
  w('lonely.css', '.other{color:red}');
  const base = run(tmp);
  // صفحة بتستخدم الكلاس من غير أي قاعدة = مخالفة
  w('page-lost.html', '<p class="rk-wordmark">x</p>');
  const lost = run(tmp);
  // قاعدة بخط تاني = مخالفة
  w('bad.css', '.rk-wordmark{font-family:"Cairo",sans-serif}');
  const wrong = run(tmp);
  const checks = [
    ['الخط الصح عدّى', base.bad.length === 0],
    ['القواعد اتقرأت فعلًا', base.total >= 3],
    ['صفحة بتستخدم الكلاس من غير قاعدة = اتكشفت', lost.missing.includes('page-lost.html')],
    ['صفحة الكلاس بتاعها في ملف مش مرتبط = اتكشفت', lost.missing.includes('page-orphan.html')],
    ['الخط الغلط اتكشف', wrong.bad.some((b) => b.includes('bad.css'))],
  ];
  fs.rmSync(tmp, {recursive: true, force: true});
  let failed = 0;
  for (const [t, ok] of checks) { if (!ok) failed++; console.log(`${ok ? '✓' : '✗'} ${t}`); }
  if (failed) { console.log(`✗ الاختبار السلبي وقع: ${failed} من ${checks.length}`); process.exit(1); }
  console.log(`✓ الاختبار السلبي عدّى — ${checks.length} حالات`);
  process.exit(0);
}

const {bad, missing, total, defining} = run(ROOT);
if (!total) { console.log('✗ مفيش أي قاعدة .rk-wordmark بخط — الفحص مش بيفحص حاجة'); process.exit(1); }
let failed = false;
if (bad.length) {
  failed = true;
  console.log(`✗ ${bad.length} قاعدة بتغيّر خط كلمة البراند (المطلوب ${FONT}):`);
  for (const b of bad) console.log('    ' + b);
}
if (missing.length) {
  failed = true;
  console.log(`✗ ${missing.length} صفحة بتستخدم كلمة البراند من غير أي قاعدة بتعرّفها:`);
  for (const m of missing.slice(0, 10)) console.log('    ' + m);
}
if (failed) process.exit(1);
console.log(`✓ كلمة البراند على ${FONT} — ${total} قاعدة في ${defining} ملف، وكل صفحة بتستخدمها ليها قاعدة`);
