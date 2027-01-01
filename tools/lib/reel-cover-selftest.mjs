// اختبارات فحص غلاف الريل — بتشغّل نفس الكود اللي preflight بيشغّله.
//
// الحالة اللي العيب حصل فيها: ريل في الطابور عنده `cover` والملف مش موجود،
// الكود بينده fs.existsSync. الاختبار بيدّي غلاف موجود وغلاف مش موجود، فالفرع
// ده بيتشغّل هنا في كل PR — قبل كده كان بيتشغّل أول مرة على main.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkReelCovers } from './reel-cover.mjs';

const NOW = '2027-01-01T13:00';
let fail = 0;
const ok = (cond, name, extra = '') => {
  if (cond) console.log(`✓ ${name}`);
  else { console.log(`✗ ${name}${extra ? ' — ' + extra : ''}`); fail = 1; }
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reelcover-'));
try {
  fs.mkdirSync(path.join(tmp, 'schedule-images'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'schedule-images', 'cover.png'), 'x');

  // ١) غلاف موجود فعلًا — مفيش تفاصيل
  let d = checkReelCovers(
    [{ id: 'a', kind: 'reel', when: '2027-01-01T20:45', cover: 'schedule-images/cover.png' }],
    { root: tmp, nowMin: NOW });
  ok(d.length === 0, 'غلاف موجود على القرص = مفيش مشكلة', JSON.stringify(d));

  // ٢) غلاف معلن والملف مش موجود — لازم يمسكه (ده اللي كان بيوقع بـReferenceError)
  d = checkReelCovers(
    [{ id: 'b', kind: 'reel', when: '2027-01-01T20:45', cover: 'schedule-images/missing.png' }],
    { root: tmp, nowMin: NOW });
  ok(d.length === 1 && /ملف الغلاف مش موجود/.test(d[0]), 'غلاف مش موجود على القرص = مشكلة', JSON.stringify(d));

  // ٣) ريل جاي من غير cover خالص
  d = checkReelCovers(
    [{ id: 'c', kind: 'reel', when: '2027-01-01T20:45' }],
    { root: tmp, nowMin: NOW });
  ok(d.length === 1 && /من غير cover/.test(d[0]), 'ريل جاي من غير غلاف = مشكلة', JSON.stringify(d));

  // ٤) ريل اتنشر خلاص أو وقته عدّى — مش بنطالبه بحاجة
  d = checkReelCovers(
    [{ id: 'd', kind: 'reel', when: '2027-01-01T10:00' },
     { id: 'e', kind: 'reel', when: '2027-01-01T20:45', status: 'published' }],
    { root: tmp, nowMin: NOW });
  ok(d.length === 0, 'ريل عدّى وقته أو اتنشر = مش بنطالبه بغلاف', JSON.stringify(d));

  // ٥) لينك غلاف كامل (https://...) بيتحوّل لمسار نسبي
  d = checkReelCovers(
    [{ id: 'f', kind: 'ig_reel', when: '2027-01-01T20:45', cover: 'https://ramadankarym.github.io/schedule-images/cover.png' }],
    { root: tmp, nowMin: NOW });
  ok(d.length === 0, 'لينك غلاف كامل بيوصل للملف المحلي', JSON.stringify(d));
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

if (fail) { console.log('reel-cover self-test: FAIL'); process.exit(1); }
console.log('reel-cover self-test: PASS');
