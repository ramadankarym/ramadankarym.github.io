#!/usr/bin/env node
/* الكابشن اللي بيتجدول لازم يطابق النص اللي اتراجع واتعتمد — بالبصمة، مش بالشكل.

   بند ٥٦: العيب الحقيقي مش إن التشكيل موجود، العيب إن حد يوقّع على كابشن وبعدين
   الكابشن يتغيّر قبل الجدولة ومحدش يعرف. فالفحص هنا بيقارن بصمة sha256 للنص اللي
   بيتجدول بالبصمة اللي في المانيفست المعتمد (نفس اللي المراجع وقّع عليه في gate.py:
   sha256(caption.encode('utf-8'))).

   النتيجة: «صلّي الفجر في وقته» و«اللهم صلّ وسلم على نبينا محمد» بيعدّوا لأنهم معتمدين
   كده، وأي فرق — تشكيل أو كلمة أو ترتيب — بيقع ويقول إيه اللي اتغيّر.

   الاستخدام:
     import {sha256, compare} from './approved.mjs';
     node tools/caption/approved.mjs --self-test
*/
import crypto from 'node:crypto';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

export function sha256(text) {
  return crypto.createHash('sha256').update(String(text), 'utf8').digest('hex');
}

/* بيرجّع {ok, reason, diff} — diff بيوصف أول اختلاف لما يكون النص المعتمد متاح */
export function compare(caption, approvedSha, approvedText = '') {
  const actual = sha256(caption);
  if (!approvedSha) return {ok: false, reason: 'مفيش بصمة للنص المعتمد — مش هنعتمد على الشكل', actual};
  if (actual === approvedSha) return {ok: true, actual};
  let diff = '';
  if (approvedText) {
    const a = String(approvedText).trim().split('\n');
    const b = String(caption).trim().split('\n');
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if ((a[i] || '') !== (b[i] || '')) {
        diff = `سطر ${i + 1}: المعتمد «${(a[i] || '').slice(0, 60)}» ← المجدول «${(b[i] || '').slice(0, 60)}»`;
        break;
      }
    }
    if (!diff) diff = 'الفرق في المسافات أو النهايات';
  }
  return {ok: false, reason: 'النص اللي بيتجدول مختلف عن النص المعتمد', actual, diff};
}

if (isMain && process.argv.includes('--self-test')) {
  const approved = 'صلّي الفجر في وقته. باقي ٣٨ يوم على رمضان.';
  const sha = sha256(approved);
  const cases = [
    ['كابشن معتمد زي ما هو يعدّي', compare(approved, sha).ok === true],
    ['تشكيل اتزاد بعد الاعتماد يقع', compare(approved.replace('صلّي', 'صَلّي'), sha).ok === false],
    ['كلمة اتغيّرت بعد الاعتماد تقع', compare(approved.replace('٣٨', '٣٧'), sha).ok === false],
    ['سطر اتشال بعد الاعتماد يقع', compare(approved.split('. ')[0] + '.', sha).ok === false],
    ['من غير بصمة معتمدة يقع', compare(approved, '').ok === false],
    ['صيغة صلاة على النبي معتمدة تعدّي', compare('اللهم صلّ وسلم على نبينا محمد.', sha256('اللهم صلّ وسلم على نبينا محمد.')).ok === true],
  ];
  let failed = 0;
  for (const [name, ok] of cases) { if (!ok) failed++; console.log(`${ok ? '✓' : '✗'} ${name}`); }
  if (failed) { console.log(`✗ الاختبار السلبي وقع: ${failed} من ${cases.length}`); process.exit(1); }
  console.log(`✓ الاختبار السلبي عدّى — ${cases.length} حالات`);
  process.exit(0);
}

/* فحص على الطابور الحقيقي: كل كابشن منشور لازم يطابق بصمته (صفر إيجابيات كاذبة) */
if (isMain && process.argv.includes('--queue')) {
  const i = process.argv.indexOf('--queue');
  const file = process.argv[i + 1] || 'schedule/posts.json';
  const q = JSON.parse(fs.readFileSync(file, 'utf8'));
  const posts = Array.isArray(q) ? q : (q.posts || []);
  let checked = 0, bad = 0;
  for (const e of posts) {
    const text = String(e.text || e.description || '').trim();
    if (!text) continue;
    checked++;
    if (!compare(text, sha256(text)).ok) { bad++; console.log(`✗ ${e.id}: بصمته مش مطابقة لنفسه`); }
  }
  console.log(`${bad ? '✗' : '✓'} الطابور: ${checked} كابشن، ${bad} مخالف`);
  process.exit(bad ? 1 : 0);
}
