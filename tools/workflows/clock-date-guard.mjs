#!/usr/bin/env node
/* حارس: ممنوع أي سكربت يحسب تاريخ سلوت من ساعة الرن.

   السبب (١ يناير ٢٠٢٧): الكرون في جيتهاب بيتأخر ٢–٦ ساعات في الريبو ده. حارس
   سلوت يوتيوب كان بياخد «النهاردة» من ساعة الرن، فرن ٣:٥٩ ص سأل عن شورت يوم
   لسه ما بدأش، وفشل كل ليلة لسبب مش حقيقي. نفس النمط كان في verify-post-status
   وschedule-posts.

   القاعدة: التاريخ بيتحسب من tools/lib/slot-date.mjs (slotDate) — قبل السلوت =
   ليلة امبارح. أي ملف بيستنتج تاريخ من الساعة لازم يا يستورد المكتبة دي، يا إما
   يعلّم السطر بـ`clock-date-ok: <السبب>` لو التاريخ مش تاريخ سلوت.

   الاستخدام:
     node tools/workflows/clock-date-guard.mjs --check
     node tools/workflows/clock-date-guard.mjs --self-test
*/
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SCAN = ['scripts', 'tools'];
const SKIP_DIRS = new Set(['node_modules', '.git', '__pycache__']);
// أنماط «تاريخ من الساعة» — كل نمط بيتقارن على مستوى السطر، والتصريح لكل موضع
const PATTERNS = [
  // new Date().toLocaleDateString('en-CA', …)
  /new Date\(\)\.toLocaleDateString\(/,
  // new Intl.DateTimeFormat(…).format(new Date())
  /new Intl\.DateTimeFormat\([^)]*\)\.format\(\s*new Date\(\s*\)\s*\)/,
  // new Date().toISOString().slice(0, 10)
  /new Date\(\)\.toISOString\(\)\.slice\(\s*0\s*,\s*10\s*\)/,
  // cairoDate() بلا وسيط — بيرجّع تاريخ النهاردة من الساعة
  /\bcairoDate\(\s*\)/,
  // .format(new Date()) على أي سطر — بيغطي الاستدعاء المتعدد السطور
  /\.format\(\s*new Date\(\s*\)\s*\)/,
  // دالة محلية بارامترها الافتراضي new Date() وبترجّع تاريخ
  /(function\s+\w+|const\s+\w+\s*=\s*)\([^)]*=\s*new Date\(\s*\)[^)]*\)/,
];

function files(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) files(path.join(dir, e.name), out); }
    else if (/\.(mjs|js)$/.test(e.name)) out.push(path.join(dir, e.name));
  }
  return out;
}

export function scan(root) {
  const bad = [];
  for (const dir of SCAN) {
    const abs = path.join(root, dir);
    if (!fs.existsSync(abs)) continue;
    for (const f of files(abs)) {
      const rel = path.relative(root, f).split(path.sep).join('/');
      if (rel.includes('clock-date-guard') || rel.endsWith('tools/lib/slot-date.mjs')) continue;
      const lines = fs.readFileSync(f, 'utf8').split('\n');
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!PATTERNS.some((re) => re.test(line))) continue;
        // التصريح لكل موضع: السطر نفسه أو اللي قبله
        const okHere = /clock-date-ok:/.test(line) || /clock-date-ok:/.test(lines[Math.max(0, i - 1)] || '');
        // أو السطر نفسه بيستخدم slotDate (مش مجرد الملف بيستوردها)
        const usesSlot = /slotDate\(/.test(line);
        if (okHere || usesSlot) continue;
        bad.push(`${rel}:${i + 1}: تاريخ من ساعة الرن — استخدم tools/lib/slot-date.mjs أو علّم السطر بـclock-date-ok`);
      }
    }
  }
  return bad;
}

const CHECK = process.argv.includes('--check');
const SELFTEST = process.argv.includes('--self-test');

if (SELFTEST) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clock-date-'));
  const w = (rel, body) => { const f = path.join(tmp, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, body); };
  try {
    // (أ) ملف بياخد التاريخ من الساعة → لازم يتمسك
    w('scripts/bad.mjs', "const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });\n");
    // (ب) نفس الحاجة بس بيستورد المكتبة → بيعدّي
    w('scripts/good.mjs', "import { slotDate } from '../tools/lib/slot-date.mjs';\nconst today = slotDate(new Date(), 21, 0);\n");
    // (ج) ملف بيستورد المكتبة بس بيحسب تاريخ من الساعة في سطر تاني → لازم يتمسك
    w('scripts/imports-only.mjs', "import { slotDate } from '../tools/lib/slot-date.mjs';\nconst target = cairoDate();\n");
    // (د) استدعاء متعدد السطور: .format(new Date()) على سطر لوحده → لازم يتمسك
    w('scripts/multiline.mjs', "const today = new Intl.DateTimeFormat('en-CA', {\n  timeZone: 'Africa/Cairo',\n}).format(new Date());\n");
    // (هـ) سطر معلّم → بيعدّي
    w('scripts/marked.mjs', "const x = new Date().toLocaleDateString('en-CA'); // clock-date-ok: عرض بس مش تاريخ سلوت\n");
    const bad = scan(tmp);
    const caughtBad = bad.some((b) => b.startsWith('scripts/bad.mjs'));
    const letGood = !bad.some((b) => b.startsWith('scripts/good.mjs'));
    const letMarked = !bad.some((b) => b.startsWith('scripts/marked.mjs'));
    const caughtMultiline = bad.some((b) => b.startsWith('scripts/multiline.mjs'));
    const caughtImportsOnly = bad.some((b) => b.startsWith('scripts/imports-only.mjs'));
    let ok = true;
    const line = (name, pass) => { console.log(`${pass ? '✓' : '✗'} ${name}`); if (!pass) ok = false; };
    line('الملف اللي بياخد التاريخ من الساعة اتكشف', caughtBad);
    line('الملف اللي بيستورد slot-date عدّى', letGood);
    line('ملف بيستورد slot-date وبرضه بيحسب من الساعة اتكشف', caughtImportsOnly);
    line('الاستدعاء المتعدد السطور اتكشف', caughtMultiline);
    line('السطر المعلّم بـclock-date-ok عدّى', letMarked);
    console.log(ok ? '\nكل الحالات عدّت (5)' : '\nالاختبار فشل');
    process.exit(ok ? 0 : 1);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

const bad = scan(ROOT);
if (CHECK) {
  if (bad.length) {
    console.log(`✗ ${bad.length} موضع بيحسب تاريخ من ساعة الرن`);
    for (const b of bad.slice(0, 20)) console.log('  - ' + b);
    process.exit(1);
  }
  console.log('✓ مفيش سكربت بيحسب تاريخ سلوت من ساعة الرن');
  process.exit(0);
}
for (const b of bad) console.log(b);
console.log(`${bad.length} موضع`);
