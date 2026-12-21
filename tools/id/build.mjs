#!/usr/bin/env node
/* Halaman Indonesia (Bahasa Indonesia) — fase 1.
   Menghasilkan /id/ dan 10 halaman kota dengan hitung mundur, jadwal salat hari ini,
   dan imsakiyah 30 hari Ramadan 1448 H. Semua tabel ditulis sebagai HTML statis
   (bukan hasil JavaScript), supaya mesin pencari membaca isinya.
   Satu sumber hitungan waktu: id/salat.js (metode Kemenag, ihtiyat 2 menit).
   Penggunaan: node tools/id/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const S = require(path.join(ROOT, 'id/salat.js'));

const SITE = 'https://ramadankarym.github.io';
const V = '1';                       /* versi berkas bersama halaman Indonesia */
const LAST_MOD = '2026-12-21';

/* Ramadan 1448 H: perkiraan Kemenag, menunggu sidang isbat */
const RAMADAN = { y: 2027, m: 2, d: 8, days: 30 };

const CITIES = [
  { slug: 'jakarta',    name: 'Jakarta',    prov: 'DKI Jakarta',        lat: -6.2088, lon: 106.8456, tz: 7, tzName: 'Asia/Jakarta',    kemenag: '1301' },
  { slug: 'surabaya',   name: 'Surabaya',   prov: 'Jawa Timur',         lat: -7.2575, lon: 112.7521, tz: 7, tzName: 'Asia/Jakarta',    kemenag: '1638' },
  { slug: 'bandung',    name: 'Bandung',    prov: 'Jawa Barat',         lat: -6.9175, lon: 107.6191, tz: 7, tzName: 'Asia/Jakarta',    kemenag: '1219' },
  { slug: 'medan',      name: 'Medan',      prov: 'Sumatera Utara',     lat: 3.5952,  lon: 98.6722,  tz: 7, tzName: 'Asia/Jakarta',    kemenag: '0228' },
  { slug: 'semarang',   name: 'Semarang',   prov: 'Jawa Tengah',        lat: -6.9932, lon: 110.4203, tz: 7, tzName: 'Asia/Jakarta',    kemenag: '1433' },
  { slug: 'makassar',   name: 'Makassar',   prov: 'Sulawesi Selatan',   lat: -5.1477, lon: 119.4327, tz: 8, tzName: 'Asia/Makassar',   kemenag: '2622' },
  { slug: 'palembang',  name: 'Palembang',  prov: 'Sumatera Selatan',   lat: -2.9761, lon: 104.7754, tz: 7, tzName: 'Asia/Jakarta',    kemenag: '0816' },
  { slug: 'yogyakarta', name: 'Yogyakarta', prov: 'DI Yogyakarta',      lat: -7.7956, lon: 110.3695, tz: 7, tzName: 'Asia/Jakarta',    kemenag: '1505' },
  { slug: 'denpasar',   name: 'Denpasar',   prov: 'Bali',               lat: -8.6705, lon: 115.2126, tz: 8, tzName: 'Asia/Makassar',   kemenag: '1709' },
  { slug: 'bekasi',     name: 'Bekasi',     prov: 'Jawa Barat',         lat: -6.2383, lon: 106.9756, tz: 7, tzName: 'Asia/Jakarta',    kemenag: '1221' }
];

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const HARI3 = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BULAN3 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const ZONA = { 7: 'WIB', 8: 'WITA', 9: 'WIT' };

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* daftar hari Ramadan: 1 Ramadan = hari pertama */
function ramadanDays() {
  const out = [];
  for (let i = 0; i < RAMADAN.days; i++) {
    const dt = new Date(Date.UTC(RAMADAN.y, RAMADAN.m - 1, RAMADAN.d + i));
    out.push({ n: i + 1, y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate(), dow: dt.getUTCDay() });
  }
  return out;
}
const DAYS = ramadanDays();
const FIRST = DAYS[0];
const LAST = DAYS[DAYS.length - 1];

const LANG_MENU = `<span class="lang-switch"><button class="lang-btn" type="button" aria-haspopup="menu" aria-expanded="false" aria-label="Bahasa"><svg class="globe" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.4 2.6 3.6 5.7 3.6 9s-1.2 6.4-3.6 9c-2.4-2.6-3.6-5.7-3.6-9S9.6 5.6 12 3z"/></svg><span>Bahasa Indonesia</span></button><span class="lang-menu" role="menu" hidden><a role="menuitem" href="/id/" hreflang="id" lang="id" aria-current="true">Bahasa Indonesia</a><a role="menuitem" href="/" hreflang="ar" lang="ar">العربية</a><a role="menuitem" href="/en/" hreflang="en" lang="en">English</a></span></span>`;

const TOP = (home) => `<div class="top">
  <a class="brand" href="${home}"><img src="${home === './' ? '../' : '../../'}2-logo-full-320.webp" width="46" height="46" alt="" decoding="async"><b class="rk-wordmark" lang="ar" dir="rtl">رمضان كريم</b></a>
  ${LANG_MENU}
</div>`;

const FOOTER = (home) => `<footer>
  <p>© <span class="rk-wordmark" lang="ar" dir="rtl">رمضان كريم</span> · Ramadan Kareem</p>
  <p>Proyek gratis, tanpa akun dan tanpa iklan. <a href="/en/privacy/">Privasi</a> · <a href="/en/terms/">Ketentuan</a> · <a href="/" hreflang="ar" lang="ar">العربية</a> · <a href="/en/" hreflang="en" lang="en">English</a></p>
</footer>`;

const TIMES_LIST = `<ul class="times" id="rk-times">
  <li><span>Imsak</span><b data-t="imsak">—</b></li>
  <li><span>Subuh</span><b data-t="fajr">—</b></li>
  <li><span>Terbit</span><b data-t="sunrise">—</b></li>
  <li><span>Zuhur</span><b data-t="dhuhr">—</b></li>
  <li><span>Asar</span><b data-t="asr">—</b></li>
  <li><span>Magrib</span><b data-t="maghrib">—</b></li>
  <li><span>Isya</span><b data-t="isha">—</b></li>
</ul>`;

function bodyAttrs(city) {
  return `<body data-lat="${city.lat}" data-lon="${city.lon}" data-tz="${city.tz}" data-tzname="${city.tzName}">`;
}

/* ---------- halaman utama /id/ ---------- */
function hubPage() {
  const title = 'Ramadan 2027 Berapa Hari Lagi? Hitung Mundur dan Jadwal Salat';
  const desc = `Ramadan 1448 H diperkirakan mulai ${HARI[FIRST.dow]}, ${FIRST.d} ${BULAN[FIRST.m - 1]} ${FIRST.y}. Sisa hari menuju Ramadan, jadwal salat hari ini, dan imsakiyah 30 hari untuk 10 kota di Indonesia.`;
  const alternates = `<link rel="alternate" hreflang="id-ID" href="${SITE}/id/">
<link rel="alternate" hreflang="ar" href="${SITE}/">
<link rel="alternate" hreflang="en" href="${SITE}/en/">
<link rel="alternate" hreflang="x-default" href="${SITE}/">
`;
  const faq = [
    ['Kapan Ramadan 2027 dimulai di Indonesia?',
      `Diperkirakan ${HARI[FIRST.dow]}, ${FIRST.d} ${BULAN[FIRST.m - 1]} ${FIRST.y} (1 Ramadan 1448 H). Tanggal resminya ditetapkan lewat sidang isbat Kementerian Agama setelah rukyatul hilal, jadi bisa bergeser satu hari.`],
    ['Berapa hari lagi menuju Ramadan?',
      'Angka di bagian atas halaman ini berkurang satu setiap magrib, karena hari dalam kalender Hijriah dimulai saat matahari terbenam.'],
    ['Dari mana waktu salat di halaman ini?',
      'Dihitung dengan metode Kementerian Agama: Subuh 20°, Isya 18°, Asar Syafi\'i, ditambah ihtiyat 2 menit. Waktu imsak 10 menit sebelum Subuh.'],
    ['Apakah perlu akun atau aplikasi?',
      'Tidak. Halaman ini berjalan di ponsel Anda, tidak ada pendaftaran, dan tidak ada data yang dikirim ke mana pun.'],
    ['Kenapa waktu setiap kota berbeda?',
      'Karena letak bujur dan lintangnya berbeda. Pilih kota Anda di daftar di bawah untuk melihat jadwal 30 hari Ramadan.']
  ];
  const jsonld = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }))
  };
  const cityCards = CITIES.map((c) => `    <a class="city" href="./${c.slug}/"><strong>${c.name}</strong><span>${c.prov} · ${ZONA[c.tz]}</span></a>`).join('\n');
  const faqHtml = faq.map(([q, a]) => `  <h3>${esc(q)}</h3>\n  <p>${esc(a)}</p>`).join('\n');

  return `<!doctype html>
<html lang="id" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#071b17">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}/id/">
${alternates}<meta property="og:type" content="website">
<meta property="og:site_name" content="Ramadan Kareem">
<meta property="og:locale" content="id_ID">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}/id/">
<meta property="og:image" content="${SITE}/social-card-v2.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="32x32" href="../icon-logo-32.png">
<link rel="stylesheet" href="id.css?v=${V}">
<script type="application/ld+json">${JSON.stringify(jsonld)}</script>
</head>
${bodyAttrs(CITIES[0])}
<main>
${TOP('./')}
<h1>Ramadan 2027 berapa hari lagi?</h1>
<p class="lead">Hitung mundur menuju Ramadan 1448 H, jadwal salat hari ini, dan imsakiyah sebulan penuh untuk kota Anda. Semua dihitung di ponsel Anda, tanpa akun dan tanpa mengirim data.</p>

<section class="count" aria-label="Hitung mundur Ramadan">
  <div class="num"><b id="rk-days">—</b><span>hari lagi</span></div>
  <p class="when">1 Ramadan 1448 H · ${HARI[FIRST.dow]}, ${FIRST.d} ${BULAN[FIRST.m - 1]} ${FIRST.y}</p>
  <p class="tiny">Angka berganti setiap magrib di Jakarta (${ZONA[7]}).</p>
</section>

<h2>Jadwal salat hari ini di Jakarta</h2>
<p class="today" id="rk-today">—</p>
${TIMES_LIST}
<p class="note">Metode Kementerian Agama: Subuh 20°, Isya 18°, Asar Syafi'i, ihtiyat 2 menit. Imsak 10 menit sebelum Subuh. Dihitung di perangkat Anda, tanpa mengirim lokasi.</p>

<h2>Pilih kota Anda</h2>
<p class="note">Imsakiyah 30 hari Ramadan 1448 H untuk 10 kota besar di Indonesia.</p>
<div class="cities">
${cityCards}
</div>

<h2>Pertanyaan yang sering diajukan</h2>
${faqHtml}
<p class="note">Sumber tanggal: perkiraan 1 Ramadan 1448 H (${FIRST.d} ${BULAN[FIRST.m - 1]} ${FIRST.y}), menunggu pengumuman sidang isbat Kementerian Agama. Halaman ini bukan pengganti jadwal resmi masjid atau Kementerian Agama.</p>
${FOOTER('./')}
</main>
<script src="salat.js?v=${V}"></script>
<script src="id-page.js?v=${V}" defer></script>
<script src="https://ramadankarym.github.io/share-wa.js?v=1" defer></script>
</body>
</html>
`;
}

/* ---------- halaman kota ---------- */
function cityPage(city) {
  const title = `Jadwal Salat dan Imsakiyah Ramadan 2027 di ${city.name}`;
  const desc = `Jadwal imsak, Subuh, Zuhur, Asar, Magrib, dan Isya selama Ramadan 1448 H di ${city.name}, ${FIRST.d} ${BULAN[FIRST.m - 1]} sampai ${LAST.d} ${BULAN[LAST.m - 1]} ${LAST.y}. Dihitung dengan metode Kementerian Agama.`;
  const rows = DAYS.map((day) => {
    const t = S.times(day.y, day.m, day.d, city.lat, city.lon, city.tz);
    const iso = `${day.y}-${String(day.m).padStart(2, '0')}-${String(day.d).padStart(2, '0')}`;
    return `      <tr data-date="${iso}">
        <td data-l="Hari">${day.n}</td>
        <td data-l="Tanggal">${HARI3[day.dow]}, ${day.d} ${BULAN3[day.m - 1]}</td>
        <td data-l="Imsak"><b>${S.hhmm(t.imsak)}</b></td>
        <td data-l="Subuh">${S.hhmm(t.fajr)}</td>
        <td data-l="Terbit">${S.hhmm(t.sunrise)}</td>
        <td data-l="Zuhur">${S.hhmm(t.dhuhr)}</td>
        <td data-l="Asar">${S.hhmm(t.asr)}</td>
        <td data-l="Magrib"><b>${S.hhmm(t.maghrib)}</b></td>
        <td data-l="Isya">${S.hhmm(t.isha)}</td>
      </tr>`;
  }).join('\n');
  const chips = CITIES.filter((c) => c.slug !== city.slug)
    .map((c) => `<a href="../${c.slug}/">${c.name}</a>`).join('');

  return `<!doctype html>
<html lang="id" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#071b17">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}/id/${city.slug}/">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Ramadan Kareem">
<meta property="og:locale" content="id_ID">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}/id/${city.slug}/">
<meta property="og:image" content="${SITE}/social-card-v2.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="32x32" href="../../icon-logo-32.png">
<link rel="stylesheet" href="../id.css?v=${V}">
</head>
${bodyAttrs(city)}
<main>
${TOP('../')}
<h1>Jadwal salat dan imsakiyah Ramadan 2027 di ${city.name}</h1>
<p class="lead">Imsak, Subuh, Zuhur, Asar, Magrib, dan Isya untuk 30 hari Ramadan 1448 H di ${city.name}, ${city.prov} (${ZONA[city.tz]}).</p>

<section class="count" aria-label="Hitung mundur Ramadan">
  <div class="num"><b id="rk-days">—</b><span>hari lagi</span></div>
  <p class="when">1 Ramadan 1448 H · ${HARI[FIRST.dow]}, ${FIRST.d} ${BULAN[FIRST.m - 1]} ${FIRST.y}</p>
  <p class="tiny">Angka berganti setiap magrib di ${city.name}.</p>
</section>

<h2>Jadwal salat hari ini di ${city.name}</h2>
<p class="today" id="rk-today">—</p>
${TIMES_LIST}

<h2>Imsakiyah Ramadan 2027 di ${city.name}</h2>
<div class="tablewrap">
  <table class="imsak" id="rk-imsak">
    <thead>
      <tr><th scope="col">Hari</th><th scope="col">Tanggal</th><th scope="col">Imsak</th><th scope="col">Subuh</th><th scope="col">Terbit</th><th scope="col">Zuhur</th><th scope="col">Asar</th><th scope="col">Magrib</th><th scope="col">Isya</th></tr>
    </thead>
    <tbody>
${rows}
    </tbody>
  </table>
</div>
<p class="note">Metode Kementerian Agama: Subuh 20°, Isya 18°, Asar Syafi'i, ihtiyat 2 menit. Imsak 10 menit sebelum Subuh. Tanggal 1 Ramadan 1448 H masih perkiraan sampai sidang isbat menetapkan hasil rukyatul hilal, jadi satu hari bisa bergeser.</p>

<h2>Kota lain</h2>
<nav class="chips" aria-label="Kota lain">${chips}</nav>
<a class="back" href="../">← Kembali ke hitung mundur</a>
${FOOTER('../')}
</main>
<script src="../salat.js?v=${V}"></script>
<script src="../id-page.js?v=${V}" defer></script>
<script src="https://ramadankarym.github.io/share-wa.js?v=1" defer></script>
</body>
</html>
`;
}

/* ---------- tulis halaman ---------- */
function write(rel, html) {
  const p = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, html);
  console.log('  ' + rel);
}

console.log('halaman Indonesia:');
write('id/index.html', hubPage());
for (const c of CITIES) write(`id/${c.slug}/index.html`, cityPage(c));

/* ---------- sitemap: ganti blok /id/ ---------- */
const smPath = path.join(ROOT, 'sitemap.xml');
let sm = fs.readFileSync(smPath, 'utf8');
const urls = ['/id/', ...CITIES.map((c) => `/id/${c.slug}/`)];
sm = sm.replace(/\n  <url>\n    <loc>https:\/\/ramadankarym\.github\.io\/id\/[\s\S]*?<\/url>/g, '');
const block = urls.map((u) => `  <url>\n    <loc>${SITE}${u}</loc>\n    <lastmod>${LAST_MOD}</lastmod>\n  </url>`).join('\n');
if (!sm.includes('</urlset>')) throw new Error('sitemap.xml tidak lengkap');
sm = sm.replace('</urlset>', block + '\n</urlset>');
fs.writeFileSync(smPath, sm);
console.log(`sitemap: ${urls.length} URL /id/ ditulis`);
console.log(`Ramadan: ${FIRST.d} ${BULAN[FIRST.m - 1]} ${FIRST.y} (${HARI[FIRST.dow]}) – ${LAST.d} ${BULAN[LAST.m - 1]} ${LAST.y}`);
