#!/usr/bin/env node
/* تاريخ «ليلة السلوت» — القاعدة اللي اتولدت من فشل حارس يوتيوب ١ يناير ٢٠٢٧.

   الكرون في جيتهاب بيتأخر ساعات (٢–٦ في الريبو ده). أي حارس بياخد «النهاردة»
   من ساعة الرن بيعدي نص الليل ويسأل عن يوم لسه ما بدأش — أو عن يوم خلص.

   الحساب: بنقارن الساعة والدقيقة بالقاهرة بموعد السلوت.
     - الرن بعد السلوت  → ليلة النهاردة
     - الرن قبل السلوت  → ليلة امبارح

   السلوت بيتكتب ساعة ودقيقة منفصلين (٢١، ٠) أو (٢٠، ٤٥) — مش كسر عشري،
   لأن ٢٠٫٧٥ كانت بتقع في مقارنة الساعة الصحيحة وترجّع امبارح من ٢٠:٤٥ لـ٢٠:٥٩.
*/
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TZ = 'Africa/Cairo';

export const cairoDate = (d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

/** الساعة (٠–٢٣) بالقاهرة */
export const cairoHour = (d = new Date()) =>
  Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(d));

/** الدقيقة (٠–٥٩) بالقاهرة */
export const cairoMinute = (d = new Date()) =>
  Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, minute: '2-digit' }).format(d));

/** دقايق من نص الليل بالقاهرة */
export const cairoMinutes = (d = new Date()) => cairoHour(d) * 60 + cairoMinute(d);

/** ليلة السلوت: قبل السلوت = امبارح، بعده = النهاردة. */
export function slotDate(now = new Date(), slotHour = 21, slotMinute = 0) {
  const slot = slotHour * 60 + slotMinute;
  if (cairoMinutes(now) >= slot) return cairoDate(now);
  return cairoDate(new Date(now.getTime() - 24 * 3600 * 1000));
}

/** أقرب سلوت فات: بيرجّع التاريخ والساعة. */
export function lastSlot(now = new Date(), slotHour = 21, slotMinute = 0) {
  const date = slotDate(now, slotHour, slotMinute);
  const hh = String(slotHour).padStart(2, '0');
  const mm = String(slotMinute).padStart(2, '0');
  return { date, slot: `${date} ${hh}:${mm}` };
}

// الاختبار بيشتغل بس لما الملف ده هو اللي بيتشغّل. قبل كده كان بيشتغل وقت
// الاستيراد كمان: أي سكربت بيستورد المكتبة وبيتنادى بـ--self-test بتاعه كان
// البروسيس بيخرج هنا قبل ما حالاته تشتغل — وpreflight كان بيقرا ده «أخضر»
// وهو مش بيفحص حاجة (لقاها المراجع على require-package.mjs، ١ يناير ٢٠٢٧).
const IS_ENTRY = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (IS_ENTRY && process.argv.includes('--self-test')) {
  const cases = [
    ['2027-01-01T01:59:59Z', 21, 0, '2026-12-31', 'رن ٣:٥٩ ص — ليلة امبارح'],
    ['2027-01-01T21:30:00+02:00', 21, 0, '2027-01-01', 'بعد السلوت — نفس الليلة'],
    ['2027-01-01T23:59:00+02:00', 21, 0, '2027-01-01', '١١:٥٩ م — نفس الليلة'],
    ['2027-01-02T00:05:00+02:00', 21, 0, '2027-01-01', 'بعد نص الليل — ليلة ١ يناير'],
    ['2027-01-01T06:00:00+02:00', 21, 0, '2026-12-31', '٦ الصبح — ليلة امبارح'],
    // السلوت بالدقايق: ٢٠:٤٥ — من ٢٠:٤٥ لـ٢٠:٥٩ لازم يبقى النهاردة
    ['2027-01-01T20:45:00+02:00', 20, 45, '2027-01-01', '٢٠:٤٥ بالظبط — النهاردة'],
    ['2027-01-01T20:50:00+02:00', 20, 45, '2027-01-01', '٢٠:٥٠ — النهاردة (مش امبارح)'],
    ['2027-01-01T20:59:00+02:00', 20, 45, '2027-01-01', '٢٠:٥٩ — النهاردة'],
    ['2027-01-01T20:44:00+02:00', 20, 45, '2026-12-31', '٢٠:٤٤ — لسه قبل السلوت'],
  ];
  let bad = 0;
  for (const [iso, h, m, want, why] of cases) {
    const got = slotDate(new Date(iso), h, m);
    if (got !== want) { bad++; console.log(`✗ ${why}: متوقع ${want} — طلع ${got}`); }
    else console.log(`✓ ${why} → ${got}`);
  }
  console.log(bad ? `فشل ${bad} من ${cases.length}` : `كل الحالات عدّت (${cases.length})`);
  process.exit(bad ? 1 : 0);
}
