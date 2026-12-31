#!/usr/bin/env node
/* توقيت الكرون لازم يكون مقصود ومكتوب، مش متوقع.

   القاعدة (بند ٢٥ في ERROR-LOG): أي وركفلو فيه `schedule:` بيشتغل بوقت، لازم يقول
   توقيته صريح — إما `timezone:` في الملف، أو تعليق فيه `UTC` جوه بلوك الـschedule
   نفسه. اللي مالوش واحد منهم بيتحسب مخالف، لأن ساعتها إحنا بنخمّن.

   استثناءات مقصودة (ALLOW) بتتطبع كتحذير ومش بتوقف الفحص، وكل واحد ليه سبب مكتوب.

   الكرون اللي دقايقه فيها نجمة (كل دقيقة أو كل N دقايق) بيتشغّل كذا مرة في الساعة، فالتوقيت مش فارق فيه
   أصلاً — وبيتخطى (مش استثناء، ده خارج نطاق القاعدة).

   الاستخدام:
     node tools/workflows/cron-timezone.mjs             فحص، exit 1 لو فيه مخالف
     node tools/workflows/cron-timezone.mjs --self-test اختبار سلبي للفحص نفسه
*/
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = path.join(ROOT, '.github/workflows');

/* استثناءات مقصودة: الملف + السبب. بتتطبع في كل تشغيل عشان محدش ينساها. */
const ALLOW = {
  'indexnow.yml': 'النية غامضة: الكرون 25 3 * * * مالوش تعليق ولا timezone، ومحدش حدد هو UTC ولا القاهرة. متسجل في جدول بند ٢٥ ومستني قرار قبل أي تعديل.',
};

function scheduleBlock(lines) {
  const i = lines.findIndex((l) => /^\s*schedule:\s*$/.test(l));
  if (i < 0) return null;
  const indent = lines[i].match(/^\s*/)[0].length;
  const out = [];
  for (let j = i + 1; j < lines.length; j++) {
    const l = lines[j];
    if (!l.trim()) { out.push(l); continue; }
    const ind = l.match(/^\s*/)[0].length;
    if (ind <= indent && !/^\s*-/.test(l)) break;
    out.push(l);
  }
  return out;
}

function crons(block) {
  const out = [];
  for (const l of block) {
    const m = l.match(/^\s*-\s*cron:\s*['"]?([^'"]+)['"]?/);
    if (m) out.push(m[1].trim());
  }
  return out;
}

/* دقايق فيها * = بيتشغّل كذا مرة في الساعة، فالتوقيت مش مؤثر */
function timeSensitive(cron) {
  const minute = cron.split(/\s+/)[0];
  return !minute.includes('*');
}

function checkFile(file, text) {
  const lines = text.split('\n');
  const block = scheduleBlock(lines);
  if (!block) return {skip: 'مفيش schedule'};
  const list = crons(block);
  if (!list.length) return {skip: 'schedule بدون cron'};
  const sensitive = list.filter(timeSensitive);
  if (!sensitive.length) return {skip: 'كرون كل دقايق — التوقيت مش مؤثر'};
  const hasTz = lines.some((l) => /^\s*timezone:\s*\S/.test(l));
  const hasUtc = block.some((l) => /^\s*#/.test(l) && /\bUTC\b/.test(l));
  if (hasTz) return {ok: 'timezone'};
  if (hasUtc) return {ok: 'تعليق UTC'};
  return {bad: sensitive.join(' · ')};
}

function run(dir, allow = ALLOW) {
  const problems = [];
  const warns = [];
  const oks = [];
  for (const f of fs.readdirSync(dir).filter((n) => /\.ya?ml$/.test(n)).sort()) {
    const r = checkFile(f, fs.readFileSync(path.join(dir, f), 'utf8'));
    if (r.bad) {
      const why = allow[f];
      if (why === undefined) problems.push(`${f}: كرون بوقت (${r.bad}) من غير timezone ولا تعليق UTC`);
      else if (String(why).trim().length < 20) problems.push(`${f}: استثناء من غير سبب مكتوب كفاية — «${why || ''}»`);
      else warns.push(`${f}: ${r.bad} — استثناء مقصود: ${why}`);
    } else if (r.ok) oks.push(`${f} (${r.ok})`);
  }
  for (const f of Object.keys(allow)) {
    if (!fs.existsSync(path.join(dir, f))) problems.push(`${f}: استثناء مسجّل لملف مش موجود`);
    else {
      const r = checkFile(f, fs.readFileSync(path.join(dir, f), 'utf8'));
      if (!r.bad) problems.push(`${f}: استثناء مسجّل وملوش لزمة — الملف بقى معلن توقيته، شيل الاستثناء`);
    }
  }
  return {problems, warns, oks};
}

/* ---------- اختبار سلبي: الفحص لازم يمسك المخالف ---------- */
if (process.argv.includes('--self-test')) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cron-tz-'));
  const wf = path.join(tmp, '.github/workflows');
  fs.mkdirSync(wf, {recursive: true});
  const write = (n, s) => fs.writeFileSync(path.join(wf, n), s);
  write('ok-timezone.yml', 'on:\n  schedule:\n    - cron: "15 13 * * *"\n  timezone: Africa/Cairo\n');
  write('ok-utc-comment.yml', 'on:\n  schedule:\n    # 13:15 UTC = 15:15 Cairo\n    - cron: "15 13 * * *"\n');
  write('bad-none.yml', 'on:\n  schedule:\n    - cron: "15 13 * * *"\n');
  write('ok-every-minutes.yml', 'on:\n  schedule:\n    - cron: "*/5 * * * *"\n');
  write('ok-no-schedule.yml', 'on:\n  workflow_dispatch:\n');
  const r = run(wf, {});
  const names = r.problems.join(' ');
  const withReason = run(wf, {'bad-none.yml': 'سبب طويل كفاية عشان يبقى استثناء مقصود ومفهوم.'});
  const noReason = run(wf, {'bad-none.yml': ''});
  const shortReason = run(wf, {'bad-none.yml': 'TODO'});
  const stale = run(wf, {'ok-timezone.yml': 'استثناء على ملف مش محتاج استثناء أصلاً.'});
  const ghost = run(wf, {'missing.yml': 'استثناء على ملف مش موجود خالص.'});
  const checks = [
    ['المخالف اتكشف', r.problems.length === 1 && names.includes('bad-none.yml')],
    ['اللي فيه timezone عدّى', !names.includes('ok-timezone.yml')],
    ['اللي فيه تعليق UTC عدّى', !names.includes('ok-utc-comment.yml')],
    ['اللي كل دقايق عدّى', !names.includes('ok-every-minutes.yml')],
    ['اللي بلا schedule عدّى', !names.includes('ok-no-schedule.yml')],
    ['استثناء بسبب مكتوب عدّى كتحذير', withReason.problems.length === 0 && withReason.warns.length === 1],
    ['استثناء بلا سبب وقع', noReason.problems.some((p) => p.includes('من غير سبب'))],
    ['استثناء بسبب قصير وقع', shortReason.problems.some((p) => p.includes('من غير سبب'))],
    ['استثناء مش مستخدم وقع', stale.problems.some((p) => p.includes('ملوش لزمة'))],
    ['استثناء على ملف مش موجود وقع', ghost.problems.some((p) => p.includes('مش موجود'))],
  ];
  fs.rmSync(tmp, {recursive: true, force: true});
  let bad = 0;
  for (const [t, ok] of checks) {
    if (!ok) bad++;
    console.log(`${ok ? '✓' : '✗'} ${t}`);
  }
  if (bad) { console.log(`✗ الاختبار السلبي وقع: ${bad} من ${checks.length}`); process.exit(1); }
  console.log(`✓ الاختبار السلبي عدّى — ${checks.length} حالات`);
  process.exit(0);
}

/* ---------- الفحص ---------- */
if (!fs.existsSync(DIR)) {
  console.log('cron-timezone: مفيش مجلد workflows');
  process.exit(0);
}
const {problems, warns, oks} = run(DIR);
for (const w of warns) console.log(`⚠ ${w}`);
if (problems.length) {
  console.log(`✗ ${problems.length} وركفلو بتوقيت غير معلن:`);
  for (const p of problems) console.log(`    ${p}`);
  process.exit(1);
}
console.log(`✓ كل وركفلو بوقت بيقول توقيته صريح — ${oks.length} معلن · ${warns.length} استثناء مقصود`);
