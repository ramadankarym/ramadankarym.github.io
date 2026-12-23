#!/usr/bin/env node
/* بيانات أداة إمساكية المحلات.
   نفس المصدر اللي بيغذّي صفحات /imsakiyya/<gov>/ بالظبط: prayer-times.js + governorates.json
   بنفس الثوابت (بداية رمضان، عدد الأيام، الإمساك = الفجر − ٢٠ دقيقة)، وبعد ما نكتب الملف
   بنقارن كل خانة في كل يوم لكل محافظة بالصفحة المنشورة، ولو فيه فرق بنفشل.

   الاستخدام: node tools/shop/build-data.mjs
*/
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.SITE_ROOT || path.resolve(HERE, '..', '..');
const OUT_DIR = path.join(ROOT, 'shop');
const OUT_FILE = path.join(OUT_DIR, 'data.json');

/* نفس ثوابت tools/imsakiyya/build.mjs — لو اتغيرت هناك لازم تتغير هنا، والفحص تحت بيمسك الفرق */
const TZ = 'Africa/Cairo';
const START = Date.UTC(2027, 1, 8); // 1 Ramadan 1448 (تقديري لحد إعلان دار الإفتاء)
const RAMADAN_DAYS = 30;
const IMSAK_OFFSET_MIN = 20;

const ctx = { window: {}, Intl, Date, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'prayer-times.js'), 'utf8'), ctx);
const P = ctx.window.PrayerTimes;

const govs = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'imsakiyya', 'governorates.json'), 'utf8'));

/* نفس أسماء المدن الإنجليزية اللي في tools/imsakiyya/build-en.mjs */
const CITY_EN = {cairo:'Cairo',alexandria:'Alexandria',portsaid:'Port Said',suez:'Suez',damietta:'Damietta',dakahlia:'Mansoura',sharqia:'Zagazig',qalyubia:'Banha',kafrelsheikh:'Kafr El-Sheikh',gharbia:'Tanta',menoufia:'Shebin El-Kom',beheira:'Damanhur',ismailia:'Ismailia',giza:'Giza',benisuef:'Beni Suef',fayoum:'Fayoum',minya:'Minya',asyut:'Asyut',sohag:'Sohag',qena:'Qena',luxor:'Luxor',aswan:'Aswan',redsea:'Hurghada',newvalley:'Kharga',matrouh:'Marsa Matruh',northsinai:'Arish',southsinai:'Sharm El-Sheikh'};

const AR = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => AR[+d]);
const arPad = (n) => ar(String(n).padStart(2, '0'));

function hm(d) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d);
  let h = 0, m = 0;
  for (const x of p) { if (x.type === 'hour') h = (+x.value) % 24; else if (x.type === 'minute') m = +x.value; }
  return [h, m];
}
const t12ar = (h, m) => { const pm = h >= 12; let hh = h % 12; if (hh === 0) hh = 12; return ar(hh) + ':' + arPad(m) + ' ' + (pm ? 'م' : 'ص'); };
const t12en = (h, m) => { const pm = h >= 12; let hh = h % 12; if (hh === 0) hh = 12; return hh + ':' + String(m).padStart(2, '0') + ' ' + (pm ? 'PM' : 'AM'); };
const fastLenAr = (a, b) => { let d = b - a; if (d < 0) d += 1440; return ar(Math.floor(d / 60)) + ':' + arPad(d % 60); };
const fastLenEn = (a, b) => { let d = b - a; if (d < 0) d += 1440; return Math.floor(d / 60) + ':' + String(d % 60).padStart(2, '0'); };

function daysFor(g) {
  const out = [];
  for (let i = 0; i < RAMADAN_DAYS; i++) {
    const dayMs = START + i * 864e5;
    const noon = new Date(dayMs + 12 * 36e5);
    const t = P.times(noon, TZ, g.lat, g.lon, 'egypt', false);
    const [fh, fm] = hm(t.fajr);
    const [mh, mm] = hm(t.maghrib);
    let im = fh * 60 + fm - IMSAK_OFFSET_MIN; if (im < 0) im += 1440;
    const imsak = [Math.floor(im / 60) % 24, im % 60];
    const sunrise = hm(t.sunrise), dhuhr = hm(t.dhuhr), asr = hm(t.asr), isha = hm(t.isha);
    const fajrMin = fh * 60 + fm, maghMin = mh * 60 + mm;
    out.push({
      n: i + 1,
      iso: new Date(dayMs).toISOString().slice(0, 10),
      wd: new Intl.DateTimeFormat('ar-EG', { timeZone: 'UTC', weekday: 'long' }).format(noon),
      dt: new Intl.DateTimeFormat('ar-EG', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(noon),
      wdEn: new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long' }).format(noon),
      dtEn: new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(noon),
      imsak: t12ar(imsak[0], imsak[1]), fajr: t12ar(fh, fm), sunrise: t12ar(sunrise[0], sunrise[1]),
      dhuhr: t12ar(dhuhr[0], dhuhr[1]), asr: t12ar(asr[0], asr[1]), iftar: t12ar(mh, mm), isha: t12ar(isha[0], isha[1]),
      fast: fastLenAr(fajrMin, maghMin),
      imsakEn: t12en(imsak[0], imsak[1]), fajrEn: t12en(fh, fm), sunriseEn: t12en(sunrise[0], sunrise[1]),
      dhuhrEn: t12en(dhuhr[0], dhuhr[1]), asrEn: t12en(asr[0], asr[1]), iftarEn: t12en(mh, mm), ishaEn: t12en(isha[0], isha[1]),
      fastEn: fastLenEn(fajrMin, maghMin),
      friday: new Date(dayMs).getUTCDay() === 5,
    });
  }
  return out;
}

const data = {
  source: 'prayer-times.js (egypt) + tools/imsakiyya/governorates.json',
  note: 'نفس أرقام صفحات /imsakiyya/<المحافظة>/ — الإمساك = الفجر − ٢٠ دقيقة، ساعات الصوم من الفجر للمغرب',
  start: '2027-02-08',
  days: RAMADAN_DAYS,
  imsakOffsetMin: IMSAK_OFFSET_MIN,
  govs: govs.map((g) => ({ slug: g.slug, gov: g.gov, city: g.city, cityEn: CITY_EN[g.slug] || g.en, en: g.en, days: daysFor(g) })),
};

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT_FILE, JSON.stringify(data));

/* ---------- الفحص: كل خانة في كل يوم لكل محافظة ضد الصفحة المنشورة ---------- */
const num = (s) => +(String(s).replace(/[٠-٩]/g, (d) => AR.indexOf(d)));
const mins = (t) => { const m = String(t).match(/([٠-٩0-9]+):([٠-٩0-9]+)\s*([صم])/); if (!m) return null; let h = num(m[1]) % 12; if (m[3] === 'م') h += 12; return h * 60 + num(m[2]); };
const cellsOf = (tr) => [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());

let checked = 0;
const problems = [];
for (const g of data.govs) {
  const page = path.join(ROOT, 'imsakiyya', g.slug, 'index.html');
  if (!fs.existsSync(page)) { problems.push(`${g.slug}: الصفحة المنشورة مش موجودة`); continue; }
  const html = fs.readFileSync(page, 'utf8');
  const rows = [...html.matchAll(/<tr[^>]*data-iso="([\d-]+)"[\s\S]*?<\/tr>/g)];
  if (rows.length !== RAMADAN_DAYS) { problems.push(`${g.slug}: ${rows.length} صف في الصفحة بدل ${RAMADAN_DAYS}`); continue; }
  rows.forEach((m, i) => {
    const iso = m[1];
    const c = cellsOf(m[0]);
    const d = g.days[i];
    if (iso !== d.iso) problems.push(`${g.slug} يوم ${i + 1}: التاريخ ${iso} ≠ ${d.iso}`);
    // الخانات: ٠ اليوم · ١ الإمساك · ٢ الفجر · ٣ الشروق · ٤ الظهر · ٥ العصر · ٦ الإفطار · ٧ العشاء · ٨ ساعات الصوم
    const want = [d.imsak, d.fajr, d.sunrise, d.dhuhr, d.asr, d.iftar, d.isha, d.fast];
    want.forEach((w, k) => {
      const got = c[k + 1];
      checked++;
      if (got !== w) problems.push(`${g.slug} يوم ${i + 1} خانة ${k + 1}: الصفحة «${got}» ≠ المولّد «${w}»`);
    });
    // اليوم في الخانة الأولى: «١ رمضان» + التاريخ الميلادي
    if (!c[0].startsWith(ar(d.n) + ' رمضان')) problems.push(`${g.slug} يوم ${i + 1}: خانة اليوم «${c[0]}»`);
    if (!c[0].includes(d.dt)) problems.push(`${g.slug} يوم ${i + 1}: التاريخ الميلادي «${c[0]}» ≠ «${d.dt}»`);
  });
}

if (problems.length) {
  console.error('shop data: FAILED');
  for (const p of problems.slice(0, 30)) console.error(' - ' + p);
  if (problems.length > 30) console.error(` … و${problems.length - 30} غيرهم`);
  process.exit(1);
}

const bytes = fs.statSync(OUT_FILE).size;
console.log(`shop data: ok — ${data.govs.length} محافظة × ${RAMADAN_DAYS} يوم، ${checked} خانة مطابقة للصفحات المنشورة`);
console.log(`كتب: ${path.relative(ROOT, OUT_FILE)} (${(bytes / 1024).toFixed(0)} كيلوبايت)`);
