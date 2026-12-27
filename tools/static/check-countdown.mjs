#!/usr/bin/env node
/* أرقام العدّاد في الـHTML لازم تطابق اللي countdown-core.js بيحسبه.
   الرقم بيتخبز في الصفحات وقت الرندر (tools/static/render.mjs) عشان الزاحف
   واللي من غير JS يشوفوا رقم حقيقي، مش رقم قديم. الفحص ده بيمسك الاتنين:
   رقم ناقص/مش رقم، ورقم فات عليه أكتر من يوم.
   الاستخدام: node tools/static/check-countdown.mjs [--tol N]
   خروج 1 لو فيه صفحة مخالفة. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const argTol = process.argv.indexOf('--tol');
const TOL = Number(argTol > -1 ? process.argv[argTol + 1] : (process.env.COUNTDOWN_TOLERANCE_DAYS || 1));

const ctx = {window: {}, Intl, Date, Math};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'countdown-core.js'), 'utf8'), ctx);
const RK = ctx.window.RK;
if (!RK || typeof RK.daysLeft !== 'function') {
  console.error('✗ countdown-core.js مش بيطلّع RK.daysLeft');
  process.exit(1);
}
const expected = RK.daysLeft(Date.now());

const AR = '٠١٢٣٤٥٦٧٨٩';
function digits(s) {
  return String(s).replace(/[٠-٩]/g, (d) => String(AR.indexOf(d))).replace(/[^0-9]/g, '');
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    if (e.isDirectory()) {
      if (['.git', 'node_modules', '_site', 'vendor', 'parked'].includes(e.name)) continue;
      walk(path.join(dir, e.name), out);
    } else if (e.name.endsWith('.html')) out.push(path.join(dir, e.name));
  }
  return out;
}

const rows = [];
for (const f of walk(ROOT)) {
  const h = fs.readFileSync(f, 'utf8');
  const rel = path.relative(ROOT, f).split(path.sep).join('/');
  const m1 = h.match(/<b[^>]*data-days-left[^>]*>([^<]*)<\/b>/);
  const m2 = h.match(/<span[^>]*id="days"[^>]*>([^<]*)<\/span>/);
  const raw = m1 ? m1[1] : (m2 ? m2[1] : null);
  if (raw === null) continue;
  const n = digits(raw);
  rows.push({rel, raw: raw.trim(), n: n === '' ? null : Number(n)});
}

if (!rows.length) {
  console.error('✗ مفيش أي صفحة فيها رقم عدّاد مخبوز — الرندر مش شغال');
  process.exit(1);
}

const bad = rows.filter((r) => r.n === null || Math.abs(r.n - expected) > TOL);
const values = rows.map((r) => r.n).filter((n) => n !== null);
console.log(`العدّاد: المحسوب ${expected} · الصفحات ${rows.length} · المدى ${Math.min(...values)}–${Math.max(...values)} · تسامح ${TOL} يوم`);

if (bad.length) {
  console.log(`✗ ${bad.length} صفحة مخالفة:`);
  for (const r of bad.slice(0, 10)) console.log(`    ${r.rel}: «${r.raw}» (المتوقع ${expected})`);
  if (bad.length > 10) console.log(`    … و${bad.length - 10} كمان`);
  process.exit(1);
}
console.log('✓ كل أرقام العدّاد المخبوزة مطابقة للمحسوب');
