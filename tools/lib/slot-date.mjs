#!/usr/bin/env node
/* تاريخ «ليلة السلوت» — القاعدة اللي اتولدت من فشل حارس يوتيوب ١ يناير ٢٠٢٧.

   الكرون في جيتهاب بيتأخر ساعات (٢–٦ في الريبو ده). أي حارس بياخد «النهاردة»
   من ساعة الرن بيعدي نص الليل ويسأل عن يوم لسه ما بدأش — أو عن يوم خلص.
   الحل: التاريخ بيتحسب من السلوت اللي بيتحقق منه:
     - الرن بعد السلوت  → ليلة النهاردة
     - الرن قبل السلوت  → ليلة امبارح
*/
export const TZ = 'Africa/Cairo';

export const cairoDate = (d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

export const cairoHour = (d = new Date()) =>
  Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(d));

/** ليلة السلوت: قبل السلوت = امبارح، بعده = النهاردة. */
export function slotDate(now = new Date(), slotHour = 21) {
  if (cairoHour(now) >= slotHour) return cairoDate(now);
  return cairoDate(new Date(now.getTime() - 24 * 3600 * 1000));
}

/** أقرب سلوت فات: بيرجّع {date, slot} — التاريخ والساعة اللي بيتحقق منهم. */
export function lastSlot(now = new Date(), slotHour = 21) {
  const date = slotDate(now, slotHour);
  const hh = String(slotHour).padStart(2, '0');
  return { date, slot: `${date} ${hh}:00` };
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop());
if (process.argv.includes('--self-test')) {
  const cases = [
    ['2027-01-01T01:59:59Z', '2026-12-31', 'رن ٣:٥٩ ص — ليلة امبارح'],
    ['2027-01-01T21:30:00+02:00', '2027-01-01', 'بعد السلوت — نفس الليلة'],
    ['2027-01-01T23:59:00+02:00', '2027-01-01', '١١:٥٩ م — نفس الليلة'],
    ['2027-01-02T00:05:00+02:00', '2027-01-01', 'بعد نص الليل — ليلة ١ يناير'],
    ['2027-01-01T06:00:00+02:00', '2026-12-31', '٦ الصبح — ليلة امبارح'],
  ];
  let bad = 0;
  for (const [iso, want, why] of cases) {
    const got = slotDate(new Date(iso));
    if (got !== want) { bad++; console.log(`✗ ${why}: متوقع ${want} — طلع ${got}`); }
    else console.log(`✓ ${why} → ${got}`);
  }
  console.log(bad ? `فشل ${bad} من ${cases.length}` : `كل الحالات عدّت (${cases.length})`);
  process.exit(bad ? 1 : 0);
}
