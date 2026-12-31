#!/usr/bin/env node
/* مولّد بيانات كارت الآية: مكان النزول (مكية/مدنية) وسبب النزول.

   المدخلات (كلها في الريبو، مفيش نت وقت البناء):
   - tools/quran/ayah-place-source.json — مكان النزول لكل سورة (١١٤)، مصدره مكتوب جوه الملف.
   - tools/quran/asbab-source/NNN.json — أسباب النزول من «صحيح أسباب النزول» لإبراهيم محمد العلي
     (الترخيص MIT، النص الأصلي في نفس المجلد: LICENSE و SOURCE-README.md).

   المخرجات:
   - muallem/ayah-place.json — {src, surahs:{1..114}, exceptions:[]} — صغير، بيتحمّل مع الصفحة.
   - muallem/asbab/NNN.json — {s, a:{"رقم الآية":[نصوص]}} — بيتحمّل عند الطلب لما الكارت يتفتح.

   قاعدتين لازم يفضلوا شغالين:
   ١) مفيش سبب نزول من غير مصدر مكتوب. المصدر هنا واحد ومعروف، وبيتكتب على الكارت.
   ٢) أي آية ملهاش سبب مروي ما بتظهرش في الملف — الكارت ما بيعرضش سطر السبب خالص.

   التشغيل:
     node tools/quran/build-ayah-meta.mjs          # يكتب الملفات
     node tools/quran/build-ayah-meta.mjs --check   # يتأكد إن الملفات مطابقة للمولّد (exit 1 لو لأ)
*/
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const SRC_PLACE = path.join(ROOT, 'tools/quran/ayah-place-source.json');
const SRC_SABAB = path.join(ROOT, 'tools/quran/asbab-source');
const OUT_PLACE = path.join(ROOT, 'muallem/ayah-place.json');
const OUT_SABAB = path.join(ROOT, 'muallem/asbab');

const FIXUPS = fs.existsSync(path.join(SRC_SABAB, '_fixups.json'))
  ? JSON.parse(fs.readFileSync(path.join(SRC_SABAB, '_fixups.json'), 'utf8'))
  : {fixups: {}};
const check = process.argv.includes('--check');
const problems = [];

function ayahCount(surah) {
  const f = path.join(ROOT, 'muallem/quran', String(surah).padStart(3, '0') + '.json');
  const d = JSON.parse(fs.readFileSync(f, 'utf8'));
  return d.a.length;
}

/* ---------- مكان النزول ---------- */

/* الملف لازم يكون كامل: ١١٤ سورة بلا زيادة ولا نقص. سورة ناقصة معناها كارت
   بيطلع من غير سطر مكان النزول ومحدش بياخد باله. */
function checkPlaces(map) {
  const out = [];
  const keys = Object.keys(map || {});
  const extra = keys.filter((k) => !/^\d+$/.test(k) || Number(k) < 1 || Number(k) > 114);
  if (extra.length) out.push(`مفاتيح مش سور في ayah-place: ${extra.slice(0, 5).join(', ')}`);
  const missing = [];
  for (let s = 1; s <= 114; s++) {
    const v = map[String(s)];
    if (v === undefined) { missing.push(s); continue; }
    if (v !== 'مكية' && v !== 'مدنية') out.push(`مكان النزول غلط للسورة ${s}: ${v}`);
  }
  if (missing.length) out.push(`سور ناقصة من ayah-place: ${missing.join(', ')}`);
  if (keys.length !== 114) out.push(`عدد السور في ayah-place ${keys.length} بدل ١١٤`);
  return out;
}

/* ---------- اختبار سلبي: الملف الناقص لازم يقع ---------- */
if (process.argv.includes('--self-test')) {
  const src = JSON.parse(fs.readFileSync(SRC_PLACE, 'utf8')).surahs;
  const full = checkPlaces(src);
  const oneLess = {...src};
  delete oneLess['7'];
  const missing7 = checkPlaces(oneLess);
  const wrongValue = {...src, '3': 'مكية بالغلط'};
  const wrong = checkPlaces(wrongValue);
  const extraKey = {...src, 'sura7': 'مكية'};
  const extra = checkPlaces(extraKey);
  const checks = [
    ['الملف الكامل عدّى', full.length === 0],
    ['سورة ناقصة اتكشفت', missing7.some((m) => m.includes('ناقصة') && m.includes('7'))],
    ['قيمة غلط اتكشفت', wrong.some((m) => m.includes('غلط'))],
    ['مفتاح زيادة اتكشف', extra.some((m) => m.includes('مش سور'))],
  ];
  let failed = 0;
  for (const [t, ok] of checks) { if (!ok) failed++; console.log(`${ok ? '✓' : '✗'} ${t}`); }
  if (failed) { console.log(`✗ الاختبار السلبي وقع: ${failed} من ${checks.length}`); process.exit(1); }
  console.log(`✓ الاختبار السلبي عدّى — ${checks.length} حالات`);
  process.exit(0);
}

const placeSrc = JSON.parse(fs.readFileSync(SRC_PLACE, 'utf8'));
const places = placeSrc.surahs || {};
for (const p of checkPlaces(places)) problems.push(p);
const placeOut = {
  src: placeSrc.src,
  checked: placeSrc.checked,
  surahs: places,
  exceptions: placeSrc.exceptions || [],
};

/* ---------- أسباب النزول ---------- */

const sababFiles = fs.existsSync(SRC_SABAB)
  ? fs.readdirSync(SRC_SABAB).filter((f) => /^\d{3}\.json$/.test(f)).sort()
  : [];

const sababOut = new Map();
let ayahTotal = 0;
let textTotal = 0;
for (const f of sababFiles) {
  const surah = Number(f.slice(0, 3));
  const raw = JSON.parse(fs.readFileSync(path.join(SRC_SABAB, f), 'utf8'));
  const limit = ayahCount(surah);
  const perAyah = {};
  const entries = Array.isArray(raw) ? raw : [raw];
  const fix = FIXUPS.fixups[f.slice(0, 3)] || {};
  const drop = new Set(fix.drop_ayahs || []);
  for (const e of entries) {
    if (e.surah !== surah) problems.push(`${f}: رقم السورة جواه ${e.surah}`);
    const ayahs = (e.ayahs || []).filter((a) => !drop.has(a));
    const occasions = (e.occasions || []).map((t) => String(t).trim()).filter(Boolean);
    if (!ayahs.length || !occasions.length) continue;
    for (const a of ayahs) {
      if (!Number.isInteger(a) || a < 1 || a > limit) {
        problems.push(`${f}: رقم آية خارج السورة (${a} من ${limit})`);
        continue;
      }
      const k = String(a);
      if (!perAyah[k]) perAyah[k] = [];
      for (const t of occasions) if (!perAyah[k].includes(t)) perAyah[k].push(t);
    }
  }
  if (!Object.keys(perAyah).length) continue;
  // ترتيب ثابت: أرقام الآيات تصاعديًا
  const sorted = {};
  for (const k of Object.keys(perAyah).map(Number).sort((a, b) => a - b)) sorted[String(k)] = perAyah[k];
  ayahTotal += Object.keys(sorted).length;
  textTotal += Object.values(sorted).reduce((n, v) => n + v.length, 0);
  sababOut.set(surah, { s: surah, a: sorted });
}

/* ---------- الكتابة أو الفحص ---------- */

function emit(file, obj) {
  const body = JSON.stringify(obj, null, 1) + '\n';
  if (check) {
    const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    if (old !== body) problems.push(`الملف مش مطابق للمولّد: ${path.relative(ROOT, file)}`);
    return;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body);
}

emit(OUT_PLACE, placeOut);
fs.mkdirSync(OUT_SABAB, { recursive: true });
const wanted = new Set([...sababOut.keys()].map((s) => String(s).padStart(3, '0') + '.json'));
for (const [surah, obj] of sababOut) emit(path.join(OUT_SABAB, String(surah).padStart(3, '0') + '.json'), obj);
// ملفات قديمة اتولدت قبل كده ومالهاش أصل: تتشال
for (const f of fs.existsSync(OUT_SABAB) ? fs.readdirSync(OUT_SABAB) : []) {
  if (/^\d{3}\.json$/.test(f) && !wanted.has(f)) {
    if (check) problems.push(`ملف زيادة في muallem/asbab: ${f}`);
    else fs.unlinkSync(path.join(OUT_SABAB, f));
  }
}

if (problems.length) {
  console.log('مولّد بيانات الآية: فيه مشاكل');
  for (const p of problems) console.log('  ✗ ' + p);
  process.exit(1);
}
console.log(
  `${check ? 'فحص' : 'كتابة'} بيانات الآية: مكان النزول ${Object.keys(places).length} سورة ` +
    `(${Object.values(places).filter((v) => v === 'مكية').length} مكية / ${Object.values(places).filter((v) => v === 'مدنية').length} مدنية) · ` +
    `أسباب النزول ${ayahTotal} آية في ${sababOut.size} سورة · ${textTotal} نص`
);
