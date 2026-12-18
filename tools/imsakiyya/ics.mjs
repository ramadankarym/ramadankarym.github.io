/* تقويم .ics لإمساكية رمضان ١٤٤٨: إمساك وإفطار لكل يوم، من نفس مواقيت الجدول.
   بيستخدمه build.mjs (عربي) وbuild-en.mjs (إنجليزي). */
const TZ = 'Africa/Cairo';
const IMSAK_OFFSET_MIN = 20;
const STAMP = '20261218T000000Z';   // ثابت: إعادة البناء تطلع نفس الملف بالظبط
const AR = '٠١٢٣٤٥٦٧٨٩';
const ar = n => String(n).replace(/\d/g, d => AR[+d]);

function utcFromLocal(y, m, d, h, mi) {
  const want = Date.UTC(y, m - 1, d, h, mi);
  let guess = want;
  for (let k = 0; k < 2; k++) {
    const o = {};
    new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
      .formatToParts(new Date(guess)).forEach(x => { o[x.type] = +x.value; });
    guess += want - Date.UTC(o.year, o.month - 1, o.day, o.hour % 24, o.minute);
  }
  return new Date(guess);
}
const icsTime = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const esc = t => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

export function icsFor(g, days, lang = 'ar') {
  const en = lang === 'en';
  const place = g.city === g.gov ? g.city : (en ? g.city : g.city + ' · محافظة ' + g.gov);
  const num = i => (en ? String(i) : ar(i));
  const L = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ramadan Kareem//Imsakiyya 1448//' + (en ? 'EN' : 'AR'),
    'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:' + esc((en ? 'Ramadan 1448 imsakiyya — ' : 'إمساكية رمضان ١٤٤٨ — ') + g.gov),
    'X-WR-TIMEZONE:' + TZ,
    'X-WR-CALDESC:' + esc(en
      ? 'Imsak and iftar times in ' + place + ', Ramadan 1448 AH, Egyptian General Survey Authority method.'
      : 'مواعيد الإمساك والإفطار في ' + place + '، رمضان ١٤٤٨ هـ، بطريقة الهيئة المصرية العامة للمساحة.'),
    'REFRESH-INTERVAL;VALUE=DURATION:P1D', 'X-PUBLISHED-TTL:P1D'
  ];
  for (const r of days) {
    const [Y, M, D] = r.iso.split('-').map(Number);
    let im;
    if (r.imsak) im = r.imsak[0] * 60 + r.imsak[1];
    else { im = r.fajr[0] * 60 + r.fajr[1] - IMSAK_OFFSET_MIN; if (im < 0) im += 1440; }
    const evs = [
      { kind: 'imsak', h: Math.floor(im / 60) % 24, m: im % 60, alarm: 15,
        title: en ? 'Imsak' : 'الإمساك',
        desc: en ? 'Imsak in ' + place + ' — Ramadan 1448, day ' + r.i + '.' : 'الإمساك في ' + place + ' — رمضان ١٤٤٨، اليوم ' + ar(r.i) + '.' },
      { kind: 'iftar', h: r.maghrib[0], m: r.maghrib[1], alarm: 0,
        title: en ? 'Iftar' : 'الإفطار',
        desc: en ? 'Iftar (maghrib) in ' + place + ' — Ramadan 1448, day ' + r.i + '.' : 'الإفطار (المغرب) في ' + place + ' — رمضان ١٤٤٨، اليوم ' + ar(r.i) + '.' }
    ];
    for (const e of evs) {
      L.push('BEGIN:VEVENT',
        'UID:rk-1448-' + g.slug + '-' + e.kind + '-' + r.iso + (en ? '-en' : '') + '@ramadankarym.github.io',
        'DTSTAMP:' + STAMP,
        'DTSTART:' + icsTime(utcFromLocal(Y, M, D, e.h, e.m)),
        'DURATION:PT10M',
        'SUMMARY:' + esc(e.title + ' · ' + num(r.i) + (en ? ' Ramadan' : ' رمضان') + ' (' + g.gov + ')'),
        'DESCRIPTION:' + esc(e.desc + (en
          ? ' Source: Egyptian General Survey Authority. Ramadan Kareem https://ramadankarym.github.io/en/imsakiyya/' + g.slug + '/'
          : ' المصدر: الهيئة المصرية العامة للمساحة. رمضان كريم https://ramadankarym.github.io/imsakiyya/' + g.slug + '/')),
        'CATEGORIES:' + esc(en ? 'Ramadan' : 'رمضان'),
        'TRANSP:TRANSPARENT',
        'BEGIN:VALARM', 'ACTION:DISPLAY',
        'DESCRIPTION:' + esc(e.title + (en ? ' — Ramadan Kareem' : ' — رمضان كريم')),
        e.alarm ? 'TRIGGER:-PT' + e.alarm + 'M' : 'TRIGGER:PT0M',
        'END:VALARM', 'END:VEVENT');
    }
  }
  L.push('END:VCALENDAR');
  // RFC 5545: كل سطر أطول من ٧٥ بايت بيتطوى بسطر جديد يبدأ بمسافة.
  const fold = line => {
    const bytes = Buffer.from(line, 'utf8');
    if (bytes.length <= 75) return line;
    const out = [];
    let start = 0, limit = 75;
    while (start < bytes.length) {
      let end = Math.min(start + limit, bytes.length);
      while (end > start && (bytes[end] & 0xC0) === 0x80) end--;   // ما نكسرش حرف UTF-8
      out.push((start === 0 ? '' : ' ') + bytes.slice(start, end).toString('utf8'));
      start = end; limit = 74;
    }
    return out.join('\r\n');
  };
  return L.map(fold).join('\r\n') + '\r\n';
}
