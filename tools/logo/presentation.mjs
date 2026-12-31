#!/usr/bin/env node
/* حارس عرض اللوجو على صفحات الموقع:
   ١) مفيش قص دايرة على اللوجو — أي قاعدة CSS لِسلِكتر فيه «logo» و«border-radius:50%».
   ٢) مفيش صورة لوجو بتتاخد من رابط مطلق للموقع نفسه (https://ramadankarym.github.io/…logo…)
      — الرابط المطلق بيعرض نسخة الموقع المنشور جوه المعاينة، وبيسيب نسخة قديمة على أي دومين تاني.
      الاستثناء الوحيد: بيانات JSON-LD ووسوم <meta>/<link> — دول لازم يكونوا مطلقين.

   الاستخدام:
     node tools/logo/presentation.mjs --check       فحص الموقع، كود الخروج ١ لو فيه مشكلة
     node tools/logo/presentation.mjs --self-test   اختبار سالب: الفحص بيمسك العيب فعلًا (fixture) */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SKIP_DIRS = new Set(['.git', 'node_modules', 'vendor', 'tools']);

const RADIUS_RE = /\.[a-zA-Z0-9_-]*logo[a-zA-Z0-9_-]*(?:[^{}]*)\{[^}]*border-radius:\s*50%[^}]*\}/gi;
const ABS_RE = /https:\/\/ramadankarym\.github\.io\/[^\s"'<>)]*logo[^\s"'<>)]*/gi;

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(path.join(dir, e.name), out); }
    else if (e.name.endsWith('.html')) out.push(path.join(dir, e.name));
  }
  return out;
}

/* الوسوم اللي مسموح فيها الرابط المطلق بتتشال قبل الفحص:
   - JSON-LD و<mеta> و<link>: لازم يكونوا مطلقين.
   - onerror: ده احتياطي مش مصدر؛ صفحة ٤٠٤ بتتقدّم على أي مسار فالمسار النسبي فيها
     مش مضمون، فبترجع للرابط المطلق لو النسبي فشل. */
function stripAllowedTags(html) {
  return html
    .replace(/<script[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<meta\b[^>]*>/gi, '')
    .replace(/<link\b[^>]*>/gi, '')
    .replace(/\sonerror\s*=\s*"[^"]*"/gi, '')
    .replace(/\sonerror\s*=\s*'[^']*'/gi, '');
}

export function checkPresentation(root = ROOT) {
  const problems = [];
  for (const abs of walk(root)) {
    const rel = path.relative(root, abs).split(path.sep).join('/');
    const raw = fs.readFileSync(abs, 'utf8');
    for (const m of raw.matchAll(RADIUS_RE)) {
      problems.push(`${rel}: قص دايرة على اللوجو — ${m[0].replace(/\s+/g, ' ').slice(0, 110)}`);
    }
    const scan = stripAllowedTags(raw);
    for (const m of scan.matchAll(ABS_RE)) {
      problems.push(`${rel}: اللوجو من رابط مطلق — ${m[0]}`);
    }
  }
  return problems;
}

function selfTest() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'logo-presentation-'));
  const write = (name, body) => fs.writeFileSync(path.join(dir, name), body, 'utf8');
  write('bad-radius.html', '<style>.logo{width:88px;height:88px;border-radius:50%;box-shadow:0 0 0 1px}</style><img class="logo" src="../logo-256.webp">');
  write('bad-absolute.html', '<img class="logo" src="https://ramadankarym.github.io/logo-256.webp" width="88" height="88">');
  write('ok-404-fallback.html', '<img class="logo" src="../logo-256.webp" onerror="this.onerror=null;this.src=\'https://ramadankarym.github.io/logo-256.webp\'">');
  write('ok.html', [
    '<style>.logo{width:88px;height:88px;border-radius:0;filter:drop-shadow(0 8px 18px rgba(0,0,0,.45))}</style>',
    '<img class="logo" src="../logo-256.webp" width="88" height="88">',
    '<meta property="og:image" content="https://ramadankarym.github.io/social-card-v2.png">',
    '<link rel="apple-touch-icon" href="https://ramadankarym.github.io/icon-logo-180.png">',
    '<script type="application/ld+json">{"@type":"Organization","logo":{"url":"https://ramadankarym.github.io/icon-logo-512.png"}}</script>',
  ].join('\n'));

  const problems = checkPresentation(dir);
  const hit = (file) => problems.filter((p) => p.startsWith(file + ':'));
  const checks = [
    ['قص الدايرة اتكشف', hit('bad-radius.html').length === 1],
    ['الرابط المطلق اتكشف', hit('bad-absolute.html').length === 1],
    ['الصفحة السليمة مفيهاش مشاكل', hit('ok.html').length === 0],
    ['JSON-LD والـmeta مسموحين', !problems.some((p) => p.includes('ok.html'))],
    ['رسالة القص بتقول السبب', hit('bad-radius.html').some((p) => p.includes('قص دايرة على اللوجو'))],
    ['رسالة الرابط بتقول السبب', hit('bad-absolute.html').some((p) => p.includes('رابط مطلق'))],
    ['احتياطي onerror في ٤٠٤ مسموح', hit('ok-404-fallback.html').length === 0],
  ];
  let failed = 0;
  for (const [name, ok] of checks) {
    console.log(`${ok ? '✓' : '✗'} ${name}`);
    if (!ok) failed++;
  }
  if (failed) {
    console.error(`\n${failed} حالة فشلت. المشاكل اللي الفحص طلّعها:`);
    problems.forEach((p) => console.error('  - ' + p));
    fs.rmSync(dir, {recursive: true, force: true});
    process.exit(1);
  }
  fs.rmSync(dir, {recursive: true, force: true});
  console.log(`\nكل الحالات عدّت (${checks.length}).`);
}

if (process.argv.includes('--self-test')) {
  selfTest();
} else {
  const problems = checkPresentation();
  if (problems.length) {
    console.error('مشاكل في عرض اللوجو: ' + problems.length);
    problems.slice(0, 40).forEach((p) => console.error('  - ' + p));
    process.exit(1);
  }
  console.log('اللوجو: مفيش قص دايرة ومفيش رابط مطلق في أي صفحة');
}
