#!/usr/bin/env node
/* حماية الاختبارات نفسها (قاعدة حمادة، ٢ يناير ٢٠٢٧: «وخلينا كل يوم نلاقي أخطاء
   اتحلت وبترجع تاني»).

   البوابة بتمنع إن اختبار يتشال أو يتغيّر اسمه بالسكوت: الملف
   tools/guards/tests-inventory.json فيه عدد الاختبارات واسم كل واحد، وpreflight
   بيقارن بيه. **الإضافة مسموحة** (وبتتحسب كفرق لحد ما حد يشغّل --write عن قصد)،
   **الحذف أو تغيير الاسم = FAIL** برسالة فيها اسم الاختبار المفقود.

   الاستخدام: node tools/guards/test-inventory.mjs [--write] [--json] [--self-test]
   أكواد الخروج: 0 سليم · 1 اختبار اتشال أو اتغيّر · 2 استخدام غلط
*/
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const SRC = 'tools/gate-tests.py';
const INV = 'tools/guards/tests-inventory.json';

export function namesFromPy(src) {
  const out = [];
  // case("اسم", ...) و value_case("اسم", ...)
  for (const m of src.matchAll(/^\s*(?:case|value_case)\(\s*"([^"]+)"/gm)) out.push(m[1]);
  return out;
}

export function diff(stored, current) {
  const cur = new Set(current);
  const gone = (stored.tests || []).filter((t) => !cur.has(t));
  const added = current.filter((t) => !(stored.tests || []).includes(t));
  return {gone, added};
}

function selfTest() {
  let ok = 0, bad = 0;
  const check = (label, cond) => { console.log(`${cond ? '✓' : '✗'} ${label}`); cond ? ok++ : bad++; };
  const src = 'case("أ", 1, f)\nvalue_case("ب", 2, g)\ncase("ج", 3, h)\n';
  const names = namesFromPy(src);
  check('بيقرا أسماء الحالات (case وvalue_case)', names.length === 3 && names[1] === 'ب');
  check('حذف اختبار بيتمسك', diff({tests: ['أ', 'ب']}, ['أ']).gone[0] === 'ب');
  check('إضافة اختبار مش مخالفة', diff({tests: ['أ']}, ['أ', 'ج']).gone.length === 0);
  check('تغيير الاسم = حذف + إضافة', diff({tests: ['أ']}, ['أ٢']).gone[0] === 'أ');
  console.log(`${bad ? '✗' : '✓'} ${ok}/${ok + bad}`);
  return bad ? 1 : 0;
}

if (process.argv.includes('--self-test')) process.exit(selfTest());

const current = namesFromPy(readFileSync(path.join(ROOT, SRC), 'utf8'));
const invPath = path.join(ROOT, INV);

if (process.argv.includes('--write')) {
  const payload = {source: SRC, count: current.length, tests: current.slice().sort()};
  writeFileSync(invPath, JSON.stringify(payload, null, 1) + '\n', 'utf8');
  console.log(`✓ اتكتبت ${INV}: ${current.length} اختبار`);
  process.exit(0);
}

if (!existsSync(invPath)) {
  console.error(`✗ ${INV} مش موجود — شغّل --write مرة واحدة واعمله كوميت`);
  process.exit(2);
}
const stored = JSON.parse(readFileSync(invPath, 'utf8'));
const {gone, added} = diff(stored, current);
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ok: gone.length === 0, removed: gone, added, stored: stored.count, current: current.length}, null, 1));
} else {
  for (const g of gone) console.log(`✗ اختبار اتشال أو اتغيّر اسمه: «${g}»`);
  if (added.length) console.log(`(زاد ${added.length} اختبار — شغّل --write لو مقصود)`);
  if (!gone.length) console.log(`✓ مفيش اختبار اتشال (${current.length} اختبار · المخزون ${stored.count})`);
}
process.exit(gone.length ? 1 : 0);
