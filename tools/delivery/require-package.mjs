#!/usr/bin/env node
/* بوابة التسليم بتحمي بس لما باقة توصل الريبو — والخطوة اللي بتوصّلها كانت
 * يدوية. النتيجة: ٢٩ ديسمبر و٣١ ديسمبر و١ يناير ٢٠٢٧ عدّوا من غير باقة، يعني
 * المحتوى اتنشر من غير أي فحص (قرار Main ١ يناير ٢٠٢٧: «مفيش يوم يعدي من غير
 * باقة، بأي طريقة»).
 *
 * الفحص ده بيتنادى قبل أي نشر: لو النهاردة ملوش `deliveries/<date>-daily/manifest.json`
 * على الريبو → exit 1، والنشر بيقف.
 *
 * تاريخ الإلزام ٢ يناير ٢٠٢٧، مش النهاردة: محتوى ١ يناير معتمد ومجدول،
 * وإحنا اللي اتأخرنا في التجميع — مش الصح إننا نوقف نشر معتمد عشان عيب في
 * خطوتنا. من بكرة، أي تاريخ ملوش باقة بيقف.
 *
 * الاستخدام:
 *   node tools/delivery/require-package.mjs                 # تاريخ القاهرة النهاردة
 *   node tools/delivery/require-package.mjs --date 2027-01-02
 *   node tools/delivery/require-package.mjs --self-test
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cairoDate, cairoMinutes, slotDate } from '../lib/slot-date.mjs';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ENFORCE_FROM = process.env.PACKAGE_ENFORCE_FROM || '2027-01-02';

/* «النهاردة» هنا = تاريخ النشر بالقاهرة، مش ساعة الرن:
   - الرن في يوم عادي → تاريخ القاهرة النهاردة.
   - الرن بعد نص الليل لحد ٤ص (الكرون في الريبو ده بيتأخر ساعات) → ليلة السلوت
     اللي فاتت، عشان ما نسألش عن باقة يوم لسه ما بدأش ونوقف سلوت متأخر.
   الحالتين من tools/lib/slot-date.mjs — مفيش حساب تاريخ من ساعة الرن هنا. */
export const todayPackageDate = (now = new Date()) => { // clock-date-ok: تاريخ النشر بالقاهرة، مش حساب سلوت من ساعة الرن
  // clock-date-ok: تاريخ النشر بالقاهرة مش حساب سلوت — والرن بعد نص الليل بيرجع
  // لليلة السلوت اللي فاتت من tools/lib/slot-date.mjs
  if (cairoMinutes(now) < 240) return slotDate(now, 20, 45); // clock-date-ok: ليلة السلوت من المكتبة المشتركة
  return cairoDate(now); // clock-date-ok: تاريخ النشر بالقاهرة
};

/* التفاصيل: مصفوفة أخطاء — فاضية معناها الباقة موجودة وسليمة الشكل */
export function checkPackage({ root = ROOT, date, enforceFrom = ENFORCE_FROM }) {
  if (!date) return ['مفيش تاريخ أفحصه'];
  if (date < enforceFrom) return [];
  const dir = path.join(root, 'deliveries', `${date}-daily`);
  const man = path.join(dir, 'manifest.json');
  if (!fs.existsSync(man)) {
    return [`مفيش باقة لتاريخ ${date} على الريبو — المتوقع deliveries/${date}-daily/manifest.json`];
  }
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(man, 'utf8'));
  } catch (e) {
    return [`${date}: manifest.json مش JSON سليم — ${e.message}`];
  }
  const errors = [];
  const publishAt = doc.publish_at || doc.counter?.publish_at;
  if (!publishAt) errors.push(`${date}: المانيفست مفيهوش publish_at`);
  else if (String(publishAt).slice(0, 10) !== date) {
    errors.push(`${date}: publish_at بيقول ${String(publishAt).slice(0, 10)} — الباقة مش بتاعة اليوم`);
  }
  if (!Number.isInteger(doc.counter?.days)) errors.push(`${date}: مفيش counter.days في المانيفست`);
  if (!Array.isArray(doc.files) || !doc.files.length) errors.push(`${date}: مفيش files[] في المانيفست`);
  if (!Array.isArray(doc.screen_text) || !doc.screen_text.length) errors.push(`${date}: مفيش screen_text — مفيش نص مسجّل من الرسم`);

  /* الاعتماد (قرار Main ١ يناير ٢٠٢٧ ٦:٢٥م): حمادة هو اللي بيعتمد المحتوى،
     والمنظومة كانت بتنشر من غير ما تسأل. من ٢ يناير: approved لازم true.
     **فشل مغلق** — الحقل الناقص مرفوض، مش مقبول. البناء بيكتب false دايمًا،
     والوحيد اللي بيقلبه true هو tools/delivery/approve.mjs بأثر كلمة حمادة. */
  if (doc.approved !== true) {
    errors.push(`${date}: الباقة مش معتمدة — approved لازم true (لقيته ${JSON.stringify(doc.approved ?? null)})`);
  } else {
    if (!doc.approved_by) errors.push(`${date}: approved_by ناقص — مين اللي اعتمد؟`);
    if (!doc.approved_at) errors.push(`${date}: approved_at ناقص`);
    if (!doc.approval_message_id) errors.push(`${date}: approval_message_id ناقص — مفيش أثر لكلمة الاعتماد`);
  }
  return errors;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const argOf = (n) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : null; };

  if (args.includes('--self-test')) {
    const os = await import('node:os');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reqpkg-'));
    let fail = 0;
    const ok = (cond, name, extra = '') => {
      if (cond) console.log(`✓ ${name}`);
      else { console.log(`✗ ${name}${extra ? ' — ' + extra : ''}`); fail = 1; }
    };
    const mk = (date, doc) => {
      const d = path.join(tmp, 'deliveries', `${date}-daily`);
      fs.mkdirSync(d, { recursive: true });
      if (doc) fs.writeFileSync(path.join(d, 'manifest.json'), JSON.stringify(doc));
      return d;
    };
    const approved = { approved: true, approved_by: 'hamada', approved_at: '2027-01-02T09:00:00+02:00', approval_message_id: 'agentmsg-x' };
    const good = { publish_at: '2027-01-02T21:20:00+02:00', counter: { days: 36 }, files: [{ path: 'a.png' }], screen_text: ['x'], ...approved };
    mk('2027-01-02', good);
    ok(checkPackage({ root: tmp, date: '2027-01-02' }).length === 0, 'باقة سليمة = مفيش أخطاء');
    ok(checkPackage({ root: tmp, date: '2027-01-03' }).length === 1, 'مفيش باقة لليوم = خطأ واحد');
    ok(checkPackage({ root: tmp, date: '2027-01-01' }).length === 0, 'قبل تاريخ الإلزام = مش منطبق');
    ok(checkPackage({ root: tmp, date: '2027-01-02', enforceFrom: '2027-02-01' }).length === 0, 'تاريخ الإلزام بيتغيّر بالمتغير');
    mk('2027-01-04', { ...good, publish_at: '2027-01-05T21:20:00+02:00' });
    ok(checkPackage({ root: tmp, date: '2027-01-04' }).some((e) => /الباقة مش بتاعة اليوم/.test(e)), 'publish_at لتاريخ تاني = خطأ');
    mk('2027-01-06', { publish_at: '2027-01-06T21:20:00+02:00' });
    const errs = checkPackage({ root: tmp, date: '2027-01-06' });
    ok(errs.length >= 3, 'باقة ناقصة الأرقام والملفات = أخطاء', JSON.stringify(errs));
    mk('2027-01-07', null);
    fs.writeFileSync(path.join(tmp, 'deliveries', '2027-01-07-daily', 'manifest.json'), '{not json');
    ok(checkPackage({ root: tmp, date: '2027-01-07' }).some((e) => /مش JSON سليم/.test(e)), 'مانيفست مكسور = خطأ');
    mk('2027-01-08', { ...good, approved: undefined });
    ok(checkPackage({ root: tmp, date: '2027-01-08' }).some((e) => /approved/.test(e)), 'approved ناقص = مرفوض (فشل مغلق)');
    mk('2027-01-09', { ...good, approved: false });
    ok(checkPackage({ root: tmp, date: '2027-01-09' }).some((e) => /مش معتمدة/.test(e)), 'approved=false = مرفوض');
    mk('2027-01-10', { ...good, approved: 'true' });
    ok(checkPackage({ root: tmp, date: '2027-01-10' }).some((e) => /مش معتمدة/.test(e)), 'approved="true" نص = مرفوض (مش boolean)');
    mk('2027-01-11', { ...good, approval_message_id: undefined });
    ok(checkPackage({ root: tmp, date: '2027-01-11' }).some((e) => /approval_message_id/.test(e)), 'approved=true من غير أثر الكلمة = مرفوض');
    fs.rmSync(tmp, { recursive: true, force: true });
    console.log(fail ? 'فيه اختبار فشل' : 'كل الاختبارات عدّت');
    process.exit(fail);
  }

  const date = argOf('--date') || todayPackageDate();
  const errors = checkPackage({ root: ROOT, date });
  if (!errors.length) {
    if (date < ENFORCE_FROM) console.log(`مش منطبق: ${date} قبل تاريخ الإلزام (${ENFORCE_FROM})`);
    else console.log(`✓ باقة ${date} موجودة على الريبو`);
    process.exit(0);
  }
  for (const e of errors) console.log(`- ${e}`);
  console.log(`✗ مفيش باقة معتمدة لـ${date} — النشر بيقف. جمّع الباقة، شغّل tools/gate.py لحد ما يرجّع ٠، وادفعها على main.`);
  process.exit(1);
}
