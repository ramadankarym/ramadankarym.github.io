// اختبارات فحص «رقم الغلاف = رقم الريل» — بتشغّل نفس الكود اللي preflight بيشغّله.
//
// العيب اللي الفحص ده اتكتب عشانه (١ يناير ٢٠٢٧): الغلاف اتولد بـ٣٣ والريل
// بـ٣٦، ومفيش حاجة قارنت الاتنين. الحالة دي مكتوبة هنا كاختبار، فأي تعديل
// بيسيب الفحص يعدّي اختلاف زي ده بيفشل هنا قبل main.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkCountdownAssets, daysFromLines, digitsToInt } from './countdown-assets.mjs';

let fail = 0;
const ok = (cond, name, extra = '') => {
  if (cond) console.log(`✓ ${name}`);
  else { console.log(`✗ ${name}${extra ? ' — ' + extra : ''}`); fail = 1; }
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'countdown-assets-'));
const pkg = (name, drawn, manifest) => {
  const dir = path.join(tmp, 'deliveries', name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'drawn_text.json'), JSON.stringify(drawn, null, 2));
  if (manifest) fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  return dir;
};
// العدّاد المزيّف: بيرجّع الرقم المتفق عليه للحظة النشر اللي في الاختبار
const PUBLISH = '2027-01-01T20:45:00+02:00';
const daysLeft = (ts) => (ts === Date.parse(PUBLISH) ? 36 : 99);

const COVER = ['قبل المغرب', 'باقي ٣٦ يوم على رمضان', 'رمضان كريم'];
const REEL = ['مهمتك النهاردة', 'باقي', '٣٦', 'يوم على رمضان'];
const MANIFEST = { publish_at: PUBLISH, counter: { publish_at: PUBLISH, days: 36 } };

try {
  // ١) كل حاجة متسقة
  pkg('2027-01-01-daily', { 'yt_cover_0101_1080x1920.png': COVER, 'reel.mp4': REEL }, MANIFEST);
  let res = checkCountdownAssets({ root: tmp, daysLeft });
  ok(res.details.length === 0 && res.packages === 1, 'غلاف وريل والمانيفست والعدّاد كلهم ٣٦ = سليم', JSON.stringify(res));

  // ٢) الغلاف ٣٣ والريل ٣٦ — الحالة اللي عدّت النهاردة
  pkg('2027-01-02-daily', {
    'yt_cover_0102_1080x1920.png': ['باقي ٣٣ يوم على رمضان'],
    'reel.mp4': ['باقي', '٣٦', 'يوم على رمضان'],
  }, { publish_at: PUBLISH, counter: { publish_at: PUBLISH, days: 36 } });
  res = checkCountdownAssets({ root: tmp, daysLeft });
  ok(res.details.some((d) => d.startsWith('2027-01-02-daily: الرقم مختلف بين الأصول') && d.includes('=33')),
    'غلاف ٣٣ وريل ٣٦ = مشكلة (الرقم مختلف بين الأصول)', JSON.stringify(res.details));

  // ٣) الأصول ٣٦ والمانيفست بيعلن ٣٣
  pkg('2027-01-03-daily', { 'yt_cover.png': COVER, 'reel.mp4': REEL },
    { publish_at: PUBLISH, counter: { publish_at: PUBLISH, days: 33 } });
  res = checkCountdownAssets({ root: tmp, daysLeft });
  ok(res.details.some((d) => /2027-01-03-daily: المانيفست بيقول 33/.test(d)),
    'الأصول ٣٦ والمانيفست ٣٣ = مشكلة', JSON.stringify(res.details));

  // ٤) الأصول والمانيفست ٣٦ بس العدّاد لحظة النشر بيحسب رقم تاني
  pkg('2027-01-04-daily', { 'yt_cover.png': COVER, 'reel.mp4': REEL },
    { publish_at: '2027-01-01T10:00:00+02:00', counter: { publish_at: '2027-01-01T10:00:00+02:00', days: 36 } });
  res = checkCountdownAssets({ root: tmp, daysLeft });
  ok(res.details.some((d) => /2027-01-04-daily: العدّاد لحظة النشر .* بيحسب 99/.test(d)),
    'الرقم مش زي اللي العدّاد بيحسبه للحظة النشر = مشكلة', JSON.stringify(res.details));

  // ٥) قراءة الرقم: سطر واحد، وتلات سطور، وأرقام إنجليزيز، وأرقام فارسية
  ok(daysFromLines(['باقي ٣٦ يوم على رمضان']) === 36, 'سطر واحد: «باقي ٣٦ يوم» = 36');
  ok(daysFromLines(['باقي', '٣٦', 'يوم على رمضان']) === 36, 'تلات سطور: باقي / ٣٦ / يوم = 36');
  ok(daysFromLines(['باقي 36 يوم']) === 36, 'أرقام إنجليزيز = 36');
  ok(daysFromLines(['باقي ۳۶ يوم']) === 36, 'أرقام فارسية = 36');
  ok(daysFromLines(['باقي', 'يوم على رمضان']) === null, '«باقي» من غير رقم = null مش صفر');
  ok(digitsToInt('٠') === 0 && digitsToInt('abc') === null, 'الصفر رقم مش فراغ');

  // ٦) باقة من غير رقم عدّاد خالص — الفحص مش منطبق مش فاشل
  const bare = fs.mkdtempSync(path.join(os.tmpdir(), 'countdown-bare-'));
  fs.mkdirSync(path.join(bare, 'deliveries', '2027-01-05-daily'), { recursive: true });
  fs.writeFileSync(path.join(bare, 'deliveries', '2027-01-05-daily', 'drawn_text.json'),
    JSON.stringify({ 'card.png': ['كلام من غير عدّاد'] }));
  res = checkCountdownAssets({ root: bare, daysLeft });
  ok(res.details.length === 0 && res.packages === 0, 'باقة من غير رقم = مش منطبق (مش فشل)', JSON.stringify(res));

  // ٧) باقة من غير drawn_text.json — بتتخطى، مش بتوقع الفحص
  fs.mkdirSync(path.join(bare, 'deliveries', '2027-01-06-daily'), { recursive: true });
  res = checkCountdownAssets({ root: bare, daysLeft });
  ok(res.details.length === 0, 'باقة من غير drawn_text.json = بتتخطى', JSON.stringify(res));
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log(fail ? 'فيه اختبار فشل' : 'كل الاختبارات عدّت');
process.exit(fail);
