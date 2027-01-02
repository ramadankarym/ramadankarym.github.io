#!/usr/bin/env node
/* اسم المجلد هو المصدر الوحيد لتاريخ الباقة.

   بيكتب manifest.publish_at وcounter.publish_at من التاريخ اللي في اسم المجلد
   (YYYY-MM-DD-…)، وبيحافظ على وقت اليوم اللي كان مكتوب لو موجود. لو المجلد مالوش
   تاريخ، بيفشل بدل ما يخمّن.

   الاستخدام:
     node tools/delivery/stamp-dates.mjs deliveries/2026-12-30-daily [--check]
*/
import fs from 'node:fs';
import path from 'node:path';

const pkg = process.argv[2];
if (!pkg) { console.log('لازم مسار الباقة'); process.exit(2); }
const check = process.argv.includes('--check');
const manPath = path.join(pkg, 'manifest.json');
if (!fs.existsSync(manPath)) { console.log(`✗ ${manPath} مش موجود`); process.exit(1); }

const m = /(\d{4})-(\d{2})-(\d{2})/.exec(path.basename(pkg));
if (!m) { console.log(`✗ اسم المجلد «${path.basename(pkg)}» مالوش تاريخ YYYY-MM-DD — مش هخمّن`); process.exit(1); }
const day = `${m[1]}-${m[2]}-${m[3]}`;

const manifest = JSON.parse(fs.readFileSync(manPath, 'utf8'));
const keepTime = (v) => {
  const t = /T(\d{2}:\d{2}:\d{2})([+-]\d{2}:\d{2})/.exec(String(v || ''));
  return t ? `T${t[1]}${t[2]}` : 'T21:20:00+02:00';
};

const wantPub = day + keepTime(manifest.publish_at);
const counter = manifest.counter || {};
const wantCounter = day + keepTime(counter.publish_at || manifest.publish_at);

const problems = [];
if (manifest.publish_at !== wantPub) problems.push(`publish_at: «${manifest.publish_at || '(مفيش)'}» ← «${wantPub}»`);
if (counter.publish_at !== undefined && counter.publish_at !== wantCounter) problems.push(`counter.publish_at: «${counter.publish_at}» ← «${wantCounter}»`);

if (check) {
  if (problems.length) { console.log(`✗ تاريخ الباقة مش متولّد من اسم المجلد (${day}):`); for (const p of problems) console.log('    ' + p); process.exit(1); }
  console.log(`✓ publish_at وcounter.publish_at متولّدين من اسم المجلد (${day})`);
  process.exit(0);
}

manifest.publish_at = wantPub;
if (manifest.counter && manifest.counter.publish_at !== undefined) manifest.counter.publish_at = wantCounter;
fs.writeFileSync(manPath, JSON.stringify(manifest, null, 1) + '\n');
console.log(problems.length ? `✓ اتصلّح: ${problems.join(' · ')}` : `✓ تاريخ الباقة مطابق للمجلد (${day})`);
