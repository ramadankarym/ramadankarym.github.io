#!/usr/bin/env node
/* رقم العدّاد **لوقت السلوت** — مش لوقت البناء.
 *
 * ١ يناير ٢٠٢٧: العدّاد بيقلب عند مغرب القاهرة. فلو رقم الأصل اتحسب في بناء
 * ٠٨:٠٠، بيبقى رقم الصبح؛ ولو اتحسب لوقت النشر ٢٠:٤٥ بيبقى رقم تاني (فرق يوم،
 * وأحيانًا يومين). ريل ٢ يناير مثلًا: ٣٦ لو اتحسب ٠٨:٠٠، و٣٥ لو اتحسب ٢٠:٤٥.
 *
 * القاعدة اللي بيفرضها الملف ده: الرقم اللي على الغلاف والريل والكابشن = اللي
 * `countdown-core.js` بيحسبه للحظة السلوت نفسها (٢٠:٤٥ القاهرة افتراضيًا).
 *
 * الاستخدام:
 *   node tools/delivery/slot-number.mjs --date 2027-01-02
 *   node tools/delivery/slot-number.mjs --package deliveries/2027-01-02-daily
 *   node tools/delivery/slot-number.mjs --self-test
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { daysFromLines } from '../lib/countdown-assets.mjs';
import { slotDate } from '../lib/slot-date.mjs';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const SLOT_HOUR = 20;
export const SLOT_MINUTE = 45;
const TZ = 'Africa/Cairo';

/* ساعة القاهرة المحلية → اللحظة الحقيقية (UTC). مش بيعتمد على TZ بتاع الجهاز. */
export function cairoWallToInstant(date, hour = SLOT_HOUR, minute = SLOT_MINUTE) {
  const [y, mo, d] = String(date).split('-').map(Number);
  const target = Date.UTC(y, mo - 1, d, hour, minute, 0);
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  let ts = target;
  for (let i = 0; i < 3; i += 1) {
    const parts = fmt.formatToParts(new Date(ts));
    const get = (t) => Number(parts.find((p) => p.type === t).value);
    const wallAsUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'), get('second'));
    ts += target - wallAsUtc;
  }
  return new Date(ts);
}

export function loadDaysLeft(root = ROOT) {
  const ctx = { window: {}, Intl, Date, Math };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'countdown-core.js'), 'utf8'), ctx);
  const RK = ctx.window.RK;
  if (!RK || typeof RK.daysLeft !== 'function') throw new Error('countdown-core.js مش بيطلّع RK.daysLeft');
  return (ts) => RK.daysLeft(ts);
}

/* رقم السلوت لتاريخ معيّن */
export function slotNumber(date, { daysLeft, hour = SLOT_HOUR, minute = SLOT_MINUTE } = {}) {
  const at = cairoWallToInstant(date, hour, minute);
  return { days: daysLeft(at.getTime()), at: at.toISOString(), date };
}

/* فحص باقة: رقم المانيفست وكل رقم في drawn_*.json لازم يساوي رقم السلوت */
export function checkPackageSlotNumber(dir, { daysLeft, hour = SLOT_HOUR, minute = SLOT_MINUTE } = {}) {
  const details = [];
  const man = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const publishAt = man.publish_at || man.counter?.publish_at;
  if (!publishAt) return { details: ['مفيش publish_at في المانيفست'], want: null };
  const date = String(publishAt).slice(0, 10);
  const { days: want, at } = slotNumber(date, { daysLeft, hour, minute });

  if (man.counter?.days !== want) {
    details.push(`counter.days = ${man.counter?.days} لكن العدّاد الساعة ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} يوم ${date} = ${want}`);
  }

  const drawnPath = path.join(dir, 'drawn_text.json');
  const parts = fs.existsSync(drawnPath) ? [drawnPath] : [];
  for (const name of fs.readdirSync(dir)) {
    if (/^drawn_.*\.json$/.test(name) && name !== 'drawn_text.json') parts.push(path.join(dir, name));
  }
  if (!parts.length) details.push('مفيش drawn_*.json — مفيش رقم على أي أصل أطابق عليه');
  for (const part of parts) {
    let doc;
    try { doc = JSON.parse(fs.readFileSync(part, 'utf8')); } catch (e) {
      details.push(`${path.basename(part)} مش مقروء — ${e.message}`);
      continue;
    }
    for (const [asset, lines] of Object.entries(doc || {})) {
      const n = daysFromLines(lines);
      if (n === null) continue;
      if (n !== want) details.push(`${asset}: الرقم على الأصل ${n} — الموقع الساعة ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} بيقول ${want}`);
    }
  }
  return { details, want, at, date };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const argOf = (n) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : null; };

  if (args.includes('--self-test')) {
    // عدّاد وهمي: ٣٧ قبل مغرب ٢ يناير، ٣٦ بعده. الاختبار بيتأكد إن القاعدة
    // بتفرّق بين وقت البناء ووقت السلوت، وإن الرقم الغلط بيتمسك.
    const daysLeft = (ts) => (ts >= Date.parse('2027-01-02T15:05:00Z') ? 36 : 37); // ١٧:٠٥ القاهرة
    const os = await import('node:os');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'slotnum-'));
    let fail = 0;
    const ok = (cond, name, extra = '') => {
      if (cond) console.log(`✓ ${name}`);
      else { console.log(`✗ ${name}${extra ? ' — ' + extra : ''}`); fail = 1; }
    };

    ok(slotNumber('2027-01-02', { daysLeft }).days === 36, 'رقم السلوت ٢٠:٤٥ يوم ٢ يناير = ٣٦ (بعد المغرب)');
    ok(slotNumber('2027-01-02', { daysLeft, hour: 8, minute: 0 }).days === 37, 'نفس اليوم الساعة ٠٨:٠٠ = ٣٧ — ده اللي كان بيغلط');
    ok(cairoWallToInstant('2027-01-02').toISOString() === '2027-01-02T18:45:00.000Z', '٢٠:٤٥ القاهرة = ١٨:٤٥Z (EET = UTC+2)', cairoWallToInstant('2027-01-02').toISOString());

    const mk = (name, counterDays, coverDays) => {
      const dir = path.join(tmp, name);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({
        publish_at: '2027-01-02T20:45:00+02:00', counter: { days: counterDays },
      }));
      fs.writeFileSync(path.join(dir, 'drawn_text.json'), JSON.stringify({
        'yt_cover.png': [`باقي ${coverDays} يوم على رمضان`],
        'reel.mp4': ['باقي', String(coverDays), 'يوم على رمضان'],
      }));
      return dir;
    };

    let r = checkPackageSlotNumber(mk('ok', 36, 36), { daysLeft });
    ok(r.details.length === 0, 'مانيفست وأصول برقم السلوت = سليم', JSON.stringify(r.details));

    r = checkPackageSlotNumber(mk('buildtime', 37, 37), { daysLeft });
    ok(r.details.some((d) => /counter\.days = 37/.test(d)) && r.details.some((d) => /الموقع .* بيقول 36/.test(d)),
      'رقم وقت البناء (٣٧) = مشكلة', JSON.stringify(r.details));

    r = checkPackageSlotNumber(mk('split', 36, 37), { daysLeft });
    ok(r.details.some((d) => /الرقم على الأصل 37/.test(d)), 'غلاف/ريل برقم مختلف عن السلوت = مشكلة', JSON.stringify(r.details));

    fs.rmSync(tmp, { recursive: true, force: true });
    console.log(fail ? 'فيه اختبار فشل' : 'كل الاختبارات عدّت');
    process.exit(fail);
  }

  const daysLeft = loadDaysLeft();
  const pkg = argOf('--package');
  const dateArg = argOf('--date') || (pkg ? path.basename(path.resolve(pkg)).slice(0, 10) : slotDate(new Date(), SLOT_HOUR, SLOT_MINUTE));

  if (pkg) {
    const dir = path.isAbsolute(pkg) ? pkg : path.join(ROOT, pkg);
    const { details, want } = checkPackageSlotNumber(dir, { daysLeft });
    if (details.length) {
      for (const d of details) console.log(`- ${d}`);
      console.log(`✗ رقم العدّاد مش رقم السلوت (${dateArg} · ٢٠:٤٥ = ${want}) — النشر بيقف.`);
      process.exit(1);
    }
    console.log(`✓ رقم العدّاد على كل أصول الباقة = ${want} — نفس اللي الموقع بيقوله الساعة ٢٠:٤٥ يوم ${dateArg}`);
    process.exit(0);
  }

  const { days, at } = slotNumber(dateArg, { daysLeft });
  console.log(String(days));
  if (process.env.SLOT_NUMBER_VERBOSE) console.error(`سلوت ${dateArg} ٢٠:٤٥ = ${at} → ${days}`);
}
