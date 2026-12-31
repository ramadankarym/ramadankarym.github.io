#!/usr/bin/env node
// فحص طور القمر: الطور المحسوب في الصفحة لازم يطابق المصدر الفلكي.
//
// المرجع: timeanddate.com — توقيت القاهرة (UTC+2 شتاءً)
//   https://www.timeanddate.com/moon/phases/egypt/cairo?year=2026
//   https://www.timeanddate.com/moon/phases/egypt/cairo?year=2027
//   المحاق ٩ ديسمبر ٢٠٢٦ ٠٢:٥١ · التربيع الأول ١٧ ديسمبر ٠٧:٤٢ · البدر ٢٤ ديسمبر ٠٣:٢٨
//   التربيع الأخير ٣٠ ديسمبر ٢٠:٥٩ · المحاق ٧ يناير ٢٠٢٧ ٢٢:٢٤ · البدر ٢٢ يناير ٢٠٢٧ ١٤:١٧
// و٣١ ديسمبر ٢٠٢٦ ١٢:٠٠ (اليوم اللي حمادة لاحظ فيه الغلط): ~٤٣٪ متناقص.
//
// الحالات بتقيس الحساب الفلكي اللي الصفحة بتستخدمه فعلًا (moon-astro.js).
// وفي الآخر اختبار سالب: الصيغة القديمة المبنية على اليوم الهجري لازم تفشل
// على نفس الحالات — لو عدّت يبقى الفحص مش بيمسك العيب.

import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const astro = require(resolve(ROOT, 'moon-astro.js'));

let failures = 0;
let checks = 0;
function ok(cond, msg) {
  checks += 1;
  if (!cond) { failures += 1; console.error('FAIL: ' + msg); }
}

// [لحظة, أقل نسبة, أعلى نسبة, متزايد؟]
const CASES = [
  ['2026-12-31T12:00:00+02:00', 0.40, 0.46, false, '٣١ ديسمبر ٢٠٢٦ — ~٤٣٪ متناقص'],
  ['2026-12-24T03:28:00+02:00', 0.97, 1.00, null,  'بدر ٢٤ ديسمبر ٢٠٢٦'],
  ['2027-01-07T22:24:00+02:00', 0.00, 0.03, null,  'محاق ٧ يناير ٢٠٢٧'],
  ['2026-12-17T07:42:00+02:00', 0.47, 0.53, true,  'تربيع أول ١٧ ديسمبر ٢٠٢٦'],
  ['2026-12-30T20:59:00+02:00', 0.47, 0.53, false, 'تربيع أخير ٣٠ ديسمبر ٢٠٢٦'],
  ['2027-01-22T14:17:00+02:00', 0.97, 1.00, null,  'بدر ٢٢ يناير ٢٠٢٧'],
];

for (const [iso, lo, hi, waxing, label] of CASES) {
  const s = astro.state(Date.parse(iso));
  ok(s.illumination >= lo && s.illumination <= hi,
     `${label}: الإضاءة ${s.illumination.toFixed(3)} برّه [${lo}, ${hi}]`);
  if (waxing !== null) {
    ok(s.waxing === waxing, `${label}: الاتجاه ${s.waxing ? 'متزايد' : 'متناقص'} مش ${waxing ? 'متزايد' : 'متناقص'}`);
  }
}

// الحساب لازم يكون فلكي فعليًا: استطالة الشمس والقمر بتتحرك يوم بيوم.
const d1 = astro.state(Date.parse('2026-12-31T12:00:00+02:00'));
const d2 = astro.state(Date.parse('2027-01-01T12:00:00+02:00'));
ok(d1.elongation > 270 && d1.elongation < 285, `الاستطالة النهاردة ${d1.elongation.toFixed(1)}° مش في نطاق ٢٧٠–٢٨٥`);
ok(d2.illumination < d1.illumination, 'الإضاءة لازم تقل من ٣١ ديسمبر لـ١ يناير (متناقص)');

// ربط الملفات: الحساب الفلكي محمّل قبل moon-phase، والطور مبقاش على التقويم الهجري.
for (const page of ['index.html', 'en/index.html']) {
  const html = readFileSync(resolve(ROOT, page), 'utf8');
  const iAstro = html.indexOf('moon-astro.js');
  const iPhase = html.indexOf('moon-phase.js');
  ok(iAstro > -1, `${page}: moon-astro.js مش محمّل`);
  ok(iPhase > -1 && iAstro < iPhase, `${page}: moon-astro.js لازم يتـحمّل قبل moon-phase.js`);
}
const phaseSrc = readFileSync(resolve(ROOT, 'moon-phase.js'), 'utf8');
ok(!/RKHijri/.test(phaseSrc), 'moon-phase.js رجع للتقويم الهجري — الطور لازم يبقى فلكي');
ok(!/0\.18/.test(phaseSrc), 'أرضية ١٨٪ رجعت لـmoon-phase.js — الرقم لازم يبقى الحقيقي');
ok(/RKMoonAstro/.test(phaseSrc), 'moon-phase.js مش بيقرأ الحساب الفلكي');

// ---- الاختبار السالب: الصيغة القديمة لازم تفشل ----
// k = (1 − cos(2π(d−1)/n))/2 مع d=٢٢ وn=٣٠ (اليوم الهجري ٢٢ رجب، شهر ٣٠ يوم).
function legacyK(day, monthLength) {
  return (1 - Math.cos((2 * Math.PI * (day - 1)) / monthLength)) / 2;
}
const legacyToday = Math.max(0.18, legacyK(22, 30));
ok(legacyToday > 0.60, 'الاختبار السالب ضعيف: الصيغة القديمة المفروض تطلع ~٠.٦٥ النهاردة');
ok(!(legacyToday >= CASES[0][1] && legacyToday <= CASES[0][2]),
   'الاختبار السالب مش بيمسك العيب: الصيغة القديمة عدّت حالة ٣١ ديسمبر');
const legacyQuarter = Math.max(0.18, legacyK(16, 30));
ok(Math.abs(legacyQuarter - 0.5) > 0.05,
   'الاختبار السالب ضعيف: الصيغة القديمة طلعت تربيع صح بالغلط');

if (failures) {
  console.error(`\n${failures} من ${checks} حالة فشلت`);
  process.exit(1);
}
console.log(`طور القمر: ${checks} فحص عدّوا — الحساب فلكي ومطابق للمصدر`);
