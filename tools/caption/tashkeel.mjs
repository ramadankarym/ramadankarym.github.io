#!/usr/bin/env node
/* تشكيل في «كلامنا» ممنوع قبل الجدولة، مش بعدها (بند ٥٦).

   التشكيل للقرآن والحديث بس. النص العادي بتاعنا (كابشن، عنوان، سطر شرح) ميتشكّلش،
   لأن الشدة في مكانها الغلط بتغيّر المعنى: «صلي» من غير شدة بتتقرا «صَلِيَ»،
   والكاتب بيحطها غلط. الفحص ده بيشتغل على النص قبل ما البوست يتسجل في الطابور.

   نفس منطق `gate.py` (check_caption): بنشيل النص القرآني/الحديث المعلن، وأي حاجة
   بين «» أو ﴿﴾، وبعدها أي علامة تشكيل فاضلة = مخالفة.

   الاستخدام كـمكتبة:
     import {ownDiacritics} from './tashkeel.mjs';
     const bad = ownDiacritics(caption, quotedText);
   الاستخدام كأمر:
     node tools/caption/tashkeel.mjs --file caption.txt [--quoted "نص"] [--self-test]
*/
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

const DIACRITICS = /[\u064B-\u0655\u0670]/g;

/* بيرجّع {chars, sample, cleaned} — chars فاضية معناها تمام */
export function ownDiacritics(text, quoted = []) {
  let stripped = String(text || '');
  for (const q of quoted || []) {
    if (!q) continue;
    stripped = stripped.split(String(q)).join(' ');
  }
  // أي حاجة بين «» أو ﴿﴾ اقتباس حتى لو مش مطابق حرفيًا للنص المعلن
  stripped = stripped.replace(/«[^»]*»|﴿[^﴾]*﴾/g, ' ');
  const found = stripped.match(DIACRITICS) || [];
  const chars = [...new Set(found)].join('');
  let sample = '';
  if (found.length) {
    const i = stripped.search(DIACRITICS);
    sample = stripped.slice(Math.max(0, i - 25), i + 25).trim();
  }
  return {chars, sample, cleaned: stripped};
}

/* ---------- اختبار سلبي ---------- */
if (isMain && process.argv.includes('--self-test')) {
  const cases = [
    ['نصنا من غير تشكيل يعدّي', '', ownDiacritics('باقي ٣٨ يوم على رمضان، كل عام وأنتم بخير').chars],
    ['تشكيل في نصنا يقع', 'َ', ownDiacritics('بَاقي ٣٨ يوم على رمضان').chars],
    ['اقتباس بين «» يعدّي', '', ownDiacritics('قال ﷺ: «إِنَّ ٱللَّهَ غَفُورٌ رَّحِيمٌ»\nتابعونا').chars],
    ['اقتباس معلن في quoted_text يعدّي', '', ownDiacritics('إِنَّ هَٰذَا ٱلْقُرْءَانَ\nتابعونا', ['إِنَّ هَٰذَا ٱلْقُرْءَانَ']).chars],
    ['تشكيل بره الاقتباس مع اقتباس موجود يقع', 'َّ', ownDiacritics('«إِنَّ ٱللَّهَ» وبَاقي ٣٨ يوم').chars],
  ];
  let failed = 0;
  for (const [name, want, got] of cases) {
    const ok = want === '' ? got === '' : got.includes(want[0]);
    if (!ok) failed++;
    console.log(`${ok ? '✓' : '✗'} ${name} (طلع «${got}»)`);
  }
  if (failed) { console.log(`✗ الاختبار السلبي وقع: ${failed} من ${cases.length}`); process.exit(1); }
  console.log(`✓ الاختبار السلبي عدّى — ${cases.length} حالات`);
  process.exit(0);
}

/* ---------- الفحص على ملف ---------- */
const i = isMain ? process.argv.indexOf('--file') : -1;
if (i > -1) {
  const file = process.argv[i + 1];
  const quoted = [];
  process.argv.forEach((a, n) => { if (a === '--quoted' && process.argv[n + 1]) quoted.push(process.argv[n + 1]); });
  const text = fs.readFileSync(file, 'utf8');
  const bad = ownDiacritics(text, quoted);
  if (bad.chars) {
    console.log(`✗ تشكيل في كلامنا: ${bad.chars}`);
    if (bad.sample) console.log(`    …${bad.sample}…`);
    console.log('    التشكيل للقرآن/الحديث بس — حط الاقتباس بين «» أو في quoted_text');
    process.exit(1);
  }
  console.log('✓ مفيش تشكيل في كلامنا');
  process.exit(0);
}

if (isMain) { console.log('استخدم --file caption.txt أو --self-test'); process.exit(2); }
