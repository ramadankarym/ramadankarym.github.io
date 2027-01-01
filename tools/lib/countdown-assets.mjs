// رقم العدّاد على الغلاف لازم يساوي الرقم اللي على الريل.
//
// الحالة اللي العيب حصل فيها (١ يناير ٢٠٢٧): غلاف اليوم اتولد بـ«باقي ٣٣ يوم»
// والريل بـ«باقي ٣٦»، والموقع كان بيقول ٣٧. الرقم كان بيتحسب في كل مولّد لوحده،
// ومفيش فحص بيقارن الأصول ببعضها — فاختلاف زي ده كان بيوصل للنشر.
//
// الفحص بيقرا `drawn_text.json` (اللي المولّد بيكتبه من نفس دالة الرسم) لكل
// باقة في `deliveries/*-daily/`، ويستخرج رقم «باقي N يوم» من كل أصل، وبيطابق:
//   ١) الرقم واحد على كل الأصول (الغلاف = الريل = الكارت = الستوري)
//   ٢) الرقم ده = `manifest.counter.days`
//   ٣) الرقم ده = اللي `countdown-core.js` بيحسبه للحظة النشر (daysLeft)
//
// المنطق هنا مش في preflight عشان الاختبارات تشغّله قبل ما يوصل main
// (نفس سبب tools/lib/reel-cover.mjs).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/* «٣٦» أو «36» أو «۳۶» → 36، وأي حاجة تانية → null */
export function digitsToInt(value) {
  const s = String(value ?? '').trim();
  if (!s) return null;
  let out = '';
  for (const ch of s) {
    const ar = AR_DIGITS.indexOf(ch);
    const fa = FA_DIGITS.indexOf(ch);
    if (ar > -1) out += ar;
    else if (fa > -1) out += fa;
    else if (/[0-9]/.test(ch)) out += ch;
    else return null;
  }
  return out ? Number(out) : null;
}

const NUM_WORD = '[٠-٩۰-۹0-9]{1,3}';

/* رقم العدّاد من سطور أصل واحد.
   الكارت/الغلاف بيكتبوها في سطر واحد: «باقي ٣٦ يوم على رمضان».
   الريل بيكتبها على تلات سطور: «باقي» / «٣٦» / «يوم على رمضان». */
export function daysFromLines(lines) {
  const arr = (Array.isArray(lines) ? lines : []).map((l) => String(l ?? ''));
  const oneLine = arr.join('\n').match(new RegExp(`باقي\\s+(${NUM_WORD})\\s*يوم`));
  if (oneLine) return digitsToInt(oneLine[1]);
  for (let i = 0; i < arr.length; i += 1) {
    if (!/باقي/.test(arr[i])) continue;
    for (let j = i + 1; j < Math.min(i + 4, arr.length); j += 1) {
      const line = arr[j].trim();
      const n = digitsToInt(line);
      if (n !== null) return n;
      if (/يوم/.test(line)) break;
    }
  }
  return null;
}

/* فحص باقة واحدة. بيرجّع مصفوفة تفاصيل — فاضية معناها سليمة. */
export function checkPackage(dir, daysLeft) {
  const name = path.basename(dir);
  const details = [];
  const drawnPath = path.join(dir, 'drawn_text.json');
  let drawn;
  try {
    drawn = JSON.parse(fs.readFileSync(drawnPath, 'utf8'));
  } catch (e) {
    return { name, details: [`${name}: drawn_text.json مش مقروء — ${e.message}`], assets: 0 };
  }
  let manifest = null;
  try { manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')); } catch { /* الفحص اللي تحته بيبلّغ */ }

  const seen = [];
  for (const [asset, lines] of Object.entries(drawn || {})) {
    const days = daysFromLines(lines);
    if (days !== null) seen.push({ asset, days });
  }
  if (!seen.length) return { name, details, assets: 0 };

  const unique = [...new Set(seen.map((s) => s.days))];
  if (unique.length > 1) {
    details.push(`${name}: الرقم مختلف بين الأصول — ${seen.map((s) => `${s.asset}=${s.days}`).join(' · ')}`);
  }

  const declared = manifest?.counter?.days !== undefined && manifest?.counter?.days !== null
    ? digitsToInt(String(manifest.counter.days)) : null;
  if (declared !== null) {
    const off = seen.filter((s) => s.days !== declared);
    if (off.length) {
      details.push(`${name}: المانيفست بيقول ${declared} والأصول عليها ${off.map((s) => `${s.asset}=${s.days}`).join(' · ')}`);
    }
  }

  const publishAt = manifest?.counter?.publish_at || manifest?.publish_at;
  if (publishAt && typeof daysLeft === 'function') {
    const ts = Date.parse(publishAt);
    if (!Number.isNaN(ts)) {
      const want = daysLeft(ts);
      const wrong = seen.filter((s) => s.days !== want);
      if (wrong.length) {
        details.push(`${name}: العدّاد لحظة النشر (${publishAt}) بيحسب ${want} والأصول عليها ${wrong.map((s) => `${s.asset}=${s.days}`).join(' · ')}`);
      }
      if (declared !== null && declared !== want) {
        details.push(`${name}: المانيفست بيعلن ${declared} والعدّاد لحظة النشر بيحسب ${want}`);
      }
    }
  }

  return { name, details, assets: seen.length };
}

/* كل الباقات اللي في الريبو. matched = عدد الباقات اللي فيها رقم مقروء. */
export function checkCountdownAssets({ root = ROOT, daysLeft } = {}) {
  const base = path.join(root, 'deliveries');
  const details = [];
  let packages = 0;
  if (!fs.existsSync(base)) return { details, packages };
  for (const entry of fs.readdirSync(base, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) continue;
    const dir = path.join(base, entry.name);
    if (!fs.existsSync(path.join(dir, 'drawn_text.json'))) continue;
    const res = checkPackage(dir, daysLeft);
    packages += res.assets ? 1 : 0;
    details.push(...res.details);
  }
  return { details, packages };
}

/* countdown-core.js بيحط RK على window — بنحمّله في vm زي tools/static/check-countdown.mjs */
export function loadDaysLeft(root = ROOT) {
  const ctx = { window: {}, Intl, Date, Math };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'countdown-core.js'), 'utf8'), ctx);
  const RK = ctx.window.RK;
  if (!RK || typeof RK.daysLeft !== 'function') throw new Error('countdown-core.js مش بيطلّع RK.daysLeft');
  return (ts) => RK.daysLeft(ts);
}

/* ---------- CLI ---------- */
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = process.env.SITE_ROOT || ROOT;
  let daysLeft;
  try { daysLeft = loadDaysLeft(root); } catch (e) { console.error(`✗ ${e.message}`); process.exit(1); }
  const { details, packages } = checkCountdownAssets({ root, daysLeft });
  if (!packages) {
    console.log('مش منطبق: مفيش باقة فيها drawn_text.json فيه رقم عدّاد — مفيش حاجة أطابق عليها');
    process.exit(0);
  }
  if (details.length) {
    for (const d of details) console.log(`- ${d}`);
    process.exit(1);
  }
  console.log(`رقم العدّاد واحد على كل الأصول في ${packages} باقة`);
}
