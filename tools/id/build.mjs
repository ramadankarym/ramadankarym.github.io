#!/usr/bin/env node
/* Halaman Indonesia (Bahasa Indonesia) — fase 1.
   Menghasilkan /id/ dan 10 halaman kota: hitung mundur, jadwal salat hari ini,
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
const V = '3';                       /* versi berkas bersama halaman Indonesia */
const LAST_MOD = '2026-12-21';

/* Ramadan 1448 H: perkiraan Kemenag, menunggu sidang isbat */
const RAMADAN = { y: 2027, m: 2, d: 8, days: 30 };

const CITIES = [
  { slug: 'jakarta',    name: 'Jakarta',    prov: 'DKI Jakarta',        lat: -6.2088, lon: 106.8456, tz: 7, tzName: 'Asia/Jakarta',    kemenag: '1301' },
  { slug: 'surabaya',   name: 'Surabaya',   prov: 'Jawa Timur',         lat: -7.2575, lon: 112.7521, tz: 7, tzName: 'Asia/Jakarta',    kemenag: '1638' },
  /* موقوفة: مغربنا بيطلع ٦ دقايق بدري عن صف Kemenag لباندونج (KOTA BANDUNG / SIHAT).
     الصفحة بتفضل موجودة للمعاينة بس — مش في القايمة، مش في الـsitemap، وعليها noindex. */
  { slug: 'bandung',    name: 'Bandung',    prov: 'Jawa Barat',         lat: -6.9175, lon: 107.6191, tz: 7, tzName: 'Asia/Jakarta',    kemenag: '1219', hold: true },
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

/* Menu bahasa: tombol yang membuka daftar tiga bahasa. Tombolnya digerakkan oleh
   lang-switch.js yang sama dengan halaman Arab dan Inggris, jadi perilakunya
   (klik, Escape, klik di luar, scroll) persis sama di tiga bahasa.
   `selfPath` adalah alamat halaman ini sendiri, supaya entri Bahasa Indonesia
   menunjuk ke halaman yang sedang dibuka, bukan selalu ke beranda. */
/* المدن اللي بتظهر للناس: الموقوفة مش منها. */
const LIVE = CITIES.filter((c) => !c.hold);

const GA = `<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-QSDY2V3R1E"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());

  gtag('config', 'G-QSDY2V3R1E');
</script>`;

// نفس سكربت القياس اللي على الرئيسية — القسم ده كان برّه القياس خالص.
const GOAT = `<script>
(function(){try{if(window.__rkApp)return;var H=location.hostname;if(H!=='ramadankarym.github.io')return;var B='https://ramadankarym.goatcounter.com/count';
function hit(p,ev,x){try{var u=B+'?p='+encodeURIComponent(p)+'&t='+encodeURIComponent(p)+(ev?'&e=true':'')+(x||'')+'&rnd='+Math.random().toString(36).slice(2,8);var i=new Image();i.referrerPolicy='no-referrer';i.src=u}catch(e){}}
function path(){var p=location.pathname||'/';p=p.replace(/\\/index\\.html$/,'/');if(p.charAt(0)!=='/')p='/'+p;return p||'/'}
function go(){if(navigator.doNotTrack==='1')return;var rs=document.getElementById('rk-result');if(rs&&window.MutationObserver)new MutationObserver(function(){if(!rs.hidden)hit('made',1)}).observe(rs,{attributes:true,attributeFilter:['hidden']});
['video','wa','fb','tg'].forEach(function(n){var e=document.getElementById('rk-share-'+n);if(e)e.addEventListener('click',function(){hit('share-'+n,1)})});var d=document.getElementById('rk-download');if(d)d.addEventListener('click',function(){hit('downloads',1)});
var p=path(),s=window.sessionStorage,k='rkv:'+p;if(s.getItem(k))return;s.setItem(k,'1');var r=(document.referrer||'').toLowerCase(),q=new URLSearchParams(location.search),t=(q.get('s')||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,24),x='direct';
if(/facebook|fb\\.com|l\\.messenger/.test(r)||q.has('fbclid'))x='facebook';else if(/whatsapp|wa\\.me/.test(r))x='whatsapp';else if(/instagram/.test(r))x='instagram';else if(/tiktok/.test(r))x='tiktok';else if(/google|bing|duckduckgo|yahoo/.test(r))x='search';else if(r&&r.indexOf(H)<0)x='other';
hit(p,0,'&r='+encodeURIComponent(x==='direct'?'':(document.referrer||('https://'+x+'.com')))+(t?'&q='+encodeURIComponent('utm_campaign='+t):''));hit('src-'+x,1);if(t)hit('tag-'+t,1)}
addEventListener('load',function(){setTimeout(go,2500)})}catch(e){}})();
</script>`;

const langMenu = (selfPath) => `<span class="lang-switch"><button class="lang-btn" type="button" aria-haspopup="menu" aria-expanded="false" aria-label="Bahasa"><svg class="globe" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.4 2.6 3.6 5.7 3.6 9s-1.2 6.4-3.6 9c-2.4-2.6-3.6-5.7-3.6-9S9.6 5.6 12 3z"/></svg><span>Bahasa Indonesia</span></button><span class="lang-menu" role="menu" hidden><a role="menuitem" href="${selfPath}" hreflang="id" lang="id" aria-current="page">Bahasa Indonesia</a><a role="menuitem" href="/" hreflang="ar" lang="ar">العربية</a><a role="menuitem" href="/en/" hreflang="en" lang="en">English</a><a role="menuitem" href="/ru/" hreflang="ru" lang="ru">Русский</a></span></span>`;

const TOP = (home, selfPath) => `<div class="top">
  <a class="brand" href="${home}"><img src="${home === './' ? '../' : '../../'}2-logo-full-320.webp" width="46" height="46" alt="Ramadan Kareem" decoding="async"><b class="rk-wordmark" lang="ar" dir="rtl">رمضان كريم</b></a>
  ${langMenu(selfPath)}
</div>`;

/* bingkai langit: bintang, aurora, bulan sabit, lentera */
const SKY = (root) => `<div class="stars" aria-hidden="true"></div>
<div class="aurora" aria-hidden="true"><span></span><span></span><span></span></div>
<div class="sky-art" aria-hidden="true">
  <img class="crescent" src="${root}brand/assets/crescent/crescent.svg" width="92" height="92" alt="" aria-hidden="true">
  <div class="lantern lantern-left"><span class="lantern-cap"></span><span class="lantern-glass"></span><span class="lantern-base"></span></div>
  <div class="lantern lantern-right"><span class="lantern-cap"></span><span class="lantern-glass"></span><span class="lantern-base"></span></div>
</div>`;

const TIMER = `<div class="countdown-panel" aria-label="Hitung mundur Ramadan">
  <div class="timer" role="timer" aria-live="off">
    <div class="unit big"><span class="val" id="rk-days">—</span><span class="lbl">hari</span></div>
    <span class="sep" aria-hidden="true">:</span>
    <div class="unit"><span class="val" id="rk-hours">—</span><span class="lbl">jam</span></div>
    <span class="sep" aria-hidden="true">:</span>
    <div class="unit"><span class="val" id="rk-mins">—</span><span class="lbl">menit</span></div>
    <span class="sep" aria-hidden="true">:</span>
    <div class="unit"><span class="val" id="rk-secs">—</span><span class="lbl">detik</span></div>
  </div>
  <p class="date-line">1 Ramadan 1448 H · ${HARI[FIRST.dow]}, ${FIRST.d} ${BULAN[FIRST.m - 1]} ${FIRST.y}</p>
  <p class="tiny" id="rk-flip">Berganti tiap magrib</p>
</div>`;

const TODAY_CARD = `<section class="today-card" id="jadwal" aria-label="Jadwal salat hari ini">
  <div class="tc-head">
    <span class="tc-badge" id="rk-tc-badge">Hari ini</span>
    <span class="tc-day" id="rk-tc-day">—</span>
  </div>
  <div class="tc-tiles">
    <div class="tile"><span>Imsak</span><b id="rk-tc-imsak">—</b></div>
    <div class="tile"><span>Subuh</span><b id="rk-tc-fajr">—</b></div>
    <div class="tile gold"><span>Magrib</span><b id="rk-tc-maghrib">—</b></div>
    <div class="tile"><span>Durasi puasa</span><b id="rk-tc-fast">—</b></div>
  </div>
</section>`;

const ORNAMENTS = `<span class="orn orn-a" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none"><path d="M41 6a26 26 0 1 0 0 52 20.5 20.5 0 0 1 0-52z" fill="url(#gk)"/><path d="M47.5 20.5l1.9 4.4 4.6.5-3.5 3.2 1 4.6-4-2.4-4 2.4 1-4.6-3.5-3.2 4.6-.5z" fill="#f5deb0"/><defs><linearGradient id="gk" x1="20" y1="6" x2="40" y2="58" gradientUnits="userSpaceOnUse"><stop stop-color="#f7e6bd"/><stop offset="1" stop-color="#c9a24f"/></linearGradient></defs></svg></span>
<span class="orn orn-b" aria-hidden="true"><svg viewBox="0 0 48 64" fill="none"><path d="M24 2v7" stroke="#e4c783" stroke-width="2" stroke-linecap="round"/><path d="M13 12h22l-2.5 6H15.5z" fill="#c9a24f"/><path d="M15 18h18c2.6 6.4 3.9 12.6 3.9 18.5S35.6 48 33 50H15c-2.6-2-3.9-7.6-3.9-13.5S12.4 24.4 15 18z" fill="url(#gl)"/><path d="M17 22h14M17 27h14M17 32h14M17 37h14M17 42h14" stroke="#0b241e" stroke-opacity=".45" stroke-width="1.4"/><path d="M19 50h10l-1.5 6h-7z" fill="#c9a24f"/><path d="M24 56v5" stroke="#e4c783" stroke-width="2" stroke-linecap="round"/><defs><linearGradient id="gl" x1="13" y1="18" x2="35" y2="50" gradientUnits="userSpaceOnUse"><stop stop-color="#f7e6bd" stop-opacity=".95"/><stop offset="1" stop-color="#d9b45f" stop-opacity=".55"/></linearGradient></defs></svg></span>`;

const FOOTER = `<footer>
  <p>© <span class="rk-wordmark" lang="ar" dir="rtl">رمضان كريم</span> · Ramadan Kareem</p>
  <p>Gratis, tanpa akun dan tanpa iklan. <a href="/en/privacy/">Privasi</a> · <a href="/en/terms/">Ketentuan</a> &middot; <a href="https://ramadankareem2027.blogspot.com/" target="_blank" rel="noopener">Blog</a> · <a href="/" hreflang="ar" lang="ar">العربية</a> · <a href="/en/" hreflang="en" lang="en">English</a></p>
</footer>`;

function bodyAttrs(city) {
  return `<body data-lat="${city.lat}" data-lon="${city.lon}" data-tz="${city.tz}" data-tzname="${city.tzName}" data-city="${city.name}">`;
}

/* ---------- halaman utama /id/ ---------- */
function hubPage() {
  const title = 'Ramadan 2027 Berapa Hari Lagi? Hitung Mundur dan Jadwal Salat';
  const desc = `Ramadan 1448 H diperkirakan mulai ${HARI[FIRST.dow]}, ${FIRST.d} ${BULAN[FIRST.m - 1]} ${FIRST.y}. Hitung mundur menuju Ramadan, jadwal salat hari ini, dan imsakiyah 30 hari untuk ${LIVE.length} kota di Indonesia.`;
  const alternates = `<link rel="alternate" hreflang="id-ID" href="${SITE}/id/">
<link rel="alternate" hreflang="ar" href="${SITE}/">
<link rel="alternate" hreflang="en" href="${SITE}/en/">
<link rel="alternate" hreflang="x-default" href="${SITE}/">
`;
  const faq = [
    ['Kapan Ramadan 2027 mulai?', `Diperkirakan ${HARI[FIRST.dow]}, ${FIRST.d} ${BULAN[FIRST.m - 1]} ${FIRST.y}, menunggu sidang isbat Kementerian Agama.`],
    ['Kenapa angkanya berubah tiap magrib?', 'Hari Hijriah mulai saat matahari terbenam.'],
    ['Kenapa waktu tiap kota berbeda?', 'Karena bujur dan lintangnya berbeda.'],
    ['Perlu aplikasi atau akun?', 'Tidak. Semua dihitung di ponsel Anda.']
  ];
  const jsonld = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }))
  };
  const cityCards = LIVE.map((c) => `    <a class="card" href="./${c.slug}/"><strong>${c.name}</strong><span>${c.prov} · ${ZONA[c.tz]}</span></a>`).join('\n');
  const faqCards = faq.map(([q, a]) => `    <div class="card static"><strong>${esc(q)}</strong><p>${esc(a)}</p></div>`).join('\n');

  return `<!doctype html>
<html lang="id" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="color-scheme" content="dark"><style>html{background:#071b17;color-scheme:dark}body{background:#071b17}</style>
${GA}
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
<div class="hero">
${SKY('../')}
${TOP('./', '/id/')}
<div class="hero-inner">
  <p class="eyebrow"><img class="moon-ico" src="../brand/assets/crescent/crescent.svg" width="17" height="17" alt="" aria-hidden="true">Menuju Ramadan 1448 H</p>
  <h1>Ramadan 2027 berapa hari lagi?</h1>
  <p class="sub">Hitung mundurnya, lalu lihat jadwal salat dan imsakiyah kotamu.</p>
${TIMER}
  <a class="scroll-hint" href="#jadwal">Jadwal salat hari ini ↓</a>
</div>
</div>
<main class="page">
${TODAY_CARD}
<p class="note" style="margin-top:8px">Jakarta · ${ZONA[7]}. <a href="#kota">Pilih kotamu</a> untuk jadwal 30 hari.</p>

<h2 id="kota">Pilih kota</h2>
<div class="cards">
${cityCards}
</div>

<h2>Dari mana waktunya</h2>
<div class="cards">
    <div class="card static"><strong>Metode Kemenag</strong><p>Subuh 20°, Isya 18°, Asar Syafi'i.</p></div>
    <div class="card static"><strong>Ihtiyat 2 menit</strong><p>Seperti jadwal resmi Kementerian Agama.</p></div>
    <div class="card static"><strong>Imsak 10 menit</strong><p>Sebelum Subuh, sesuai jadwal imsakiyah.</p></div>
    <div class="card static"><strong>Tanpa akun</strong><p>Dihitung di ponsel, tanpa kirim data.</p></div>
</div>

<h2>Pertanyaan singkat</h2>
<div class="cards">
${faqCards}
</div>
<p class="note" style="margin-top:14px">Tanggal 1 Ramadan 1448 H masih perkiraan sampai sidang isbat menetapkan hasil rukyatul hilal. Halaman ini bukan pengganti jadwal resmi masjid atau Kementerian Agama.</p>
${FOOTER}
</main>
<script src="../lang-switch.js?v=2" defer></script>
<script src="salat.js?v=${V}"></script>
<script src="id-page.js?v=${V}" defer></script>
<script src="https://ramadankarym.github.io/share-wa.js?v=2" defer></script>
${GOAT}
<script src="../cannon-fx.js" defer></script>
</body>
</html>
`;
}

/* ---------- halaman kota ---------- */
function cityPage(city) {
  const title = city.hold
    ? `Jadwal Salat ${city.name} Belum Diterbitkan: Ramadan 2027`
    : `Jadwal Salat dan Imsakiyah Ramadan 2027 di ${city.name}`;
  const desc = city.hold
    ? `Jadwal salat dan imsakiyah ${city.name} untuk Ramadan 1448 H belum diterbitkan. Jadwal sementara yang kami hitung berbeda sekitar 6 menit dari jadwal resmi Kementerian Agama (SIHAT) untuk Magrib, dan selisih itu terlalu besar untuk dipakai. Untuk sementara pakai jadwal resmi Kementerian Agama atau pilih kota lain.`
    : `Jadwal imsak, Subuh, Zuhur, Asar, Magrib, dan Isya selama Ramadan 1448 H di ${city.name}, ${FIRST.d} ${BULAN[FIRST.m - 1]} sampai ${LAST.d} ${BULAN[LAST.m - 1]} ${LAST.y}. Dihitung dengan metode Kementerian Agama.`;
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
        <td class="f" data-l="Durasi puasa">${S.hhmm(t.fast)}</td>
      </tr>`;
  }).join('\n');
  const chips = LIVE.filter((c) => c.slug !== city.slug)
    .map((c) => `<a href="../${c.slug}/">${c.name}</a>`).join('');

  return `<!doctype html>
<html lang="id" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="color-scheme" content="dark"><style>html{background:#071b17;color-scheme:dark}body{background:#071b17}</style>
${GA}
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#071b17">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}/id/${city.slug}/">
${city.hold ? '<meta name="robots" content="noindex, follow">' : ''}
<link rel="alternate" hreflang="id-ID" href="${SITE}/id/${city.slug}/">
<link rel="alternate" hreflang="ar" href="${SITE}/">
<link rel="alternate" hreflang="en" href="${SITE}/en/">
<link rel="alternate" hreflang="x-default" href="${SITE}/">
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
<div class="hero">
${SKY('../../')}
${TOP('../', '/id/' + city.slug + '/')}
<div class="hero-inner">
  <p class="eyebrow"><img class="moon-ico" src="../../brand/assets/crescent/crescent.svg" width="17" height="17" alt="" aria-hidden="true">Ramadan 2027 · ${city.name}</p>
  <h1>${city.hold ? `Jadwal Salat ${city.name} Belum Diterbitkan` : `Imsakiyah Ramadan 2027 di ${city.name}`}</h1>
${city.hold ? '<p class="sub">Jadwal salat dan imsakiyah kota ini belum diterbitkan.</p>' : `<p class="sub">Jadwal salat, imsak, dan iftar untuk 30 hari.</p>
${TIMER}
  <a class="scroll-hint" href="#imsakiyah">Imsakiyah 30 hari ↓</a>`}
</div>
</div>
<main class="page">
${city.hold ? `<div class="card static" style="margin-top:18px;border-color:#8a6d2f">
  <strong>Jadwal ${city.name} belum diterbitkan</strong>
  <p>Jadwal salat dan imsakiyah ${city.name} masih ditinjau ulang. Jadwal sementara yang kami hitung berbeda sekitar 6 menit dari jadwal resmi Kementerian Agama (SIHAT, KOTA BANDUNG) untuk Magrib, dan selisih itu terlalu besar untuk dipakai. Halaman ini tidak menampilkan jam sampai jadwalnya cocok dengan jadwal resmi.</p>
  <p>Untuk sementara pakai jadwal resmi Kementerian Agama, atau pilih kota lain di bawah.</p>
</div>` : `${TODAY_CARD}
<p class="note" style="margin-top:8px">${city.name} · ${city.prov} · ${ZONA[city.tz]}</p>

<h2 id="imsakiyah">Imsakiyah Ramadan 2027</h2>`}
${city.hold ? '' : `<div class="stage">
  <section class="card3d" aria-label="Imsakiyah Ramadan 2027 ${city.name}">
${ORNAMENTS}
    <div class="c3d-head">
      <span class="c3d-badge">Imsakiyah 30 hari</span>
      <span class="c3d-city">${city.name} · metode Kementerian Agama</span>
    </div>
    <div class="tw">
      <table class="imsak" id="rk-imsak">
        <thead>
          <tr><th scope="col">Hari</th><th scope="col">Tanggal</th><th scope="col">Imsak</th><th scope="col">Subuh</th><th scope="col">Terbit</th><th scope="col">Zuhur</th><th scope="col">Asar</th><th scope="col">Magrib</th><th scope="col">Isya</th><th scope="col" class="f">Durasi puasa</th></tr>
        </thead>
        <tbody>
${rows}
        </tbody>
      </table>
    </div>
  </section>
</div>
<p class="note" style="margin-top:12px">Ihtiyat 2 menit seperti jadwal resmi Kementerian Agama, imsak 10 menit sebelum Subuh. Tanggal 1 Ramadan 1448 H masih perkiraan sampai sidang isbat, jadi satu hari bisa bergeser.</p>`}

<h2>Kota lain</h2>
<nav class="chips" aria-label="Kota lain">${chips}</nav>
<a class="back" href="../">← Kembali ke hitung mundur</a>
${FOOTER}
</main>
<script src="../../lang-switch.js?v=2" defer></script>
<script src="../salat.js?v=${V}"></script>
<script src="../id-page.js?v=${V}" defer></script>
<script src="https://ramadankarym.github.io/share-wa.js?v=2" defer></script>
${GOAT}
<script src="../../cannon-fx.js" defer></script>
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
const urls = ['/id/', ...LIVE.map((c) => `/id/${c.slug}/`)];
sm = sm.replace(/\n  <url>\n    <loc>https:\/\/ramadankarym\.github\.io\/id\/[\s\S]*?<\/url>/g, '');
const block = urls.map((u) => `  <url>\n    <loc>${SITE}${u}</loc>\n    <lastmod>${LAST_MOD}</lastmod>\n  </url>`).join('\n');
if (!sm.includes('</urlset>')) throw new Error('sitemap.xml tidak lengkap');
sm = sm.replace('</urlset>', block + '\n</urlset>');
fs.writeFileSync(smPath, sm);
console.log(`sitemap: ${urls.length} URL /id/ ditulis`);
console.log(`Ramadan: ${FIRST.d} ${BULAN[FIRST.m - 1]} ${FIRST.y} (${HARI[FIRST.dow]}) – ${LAST.d} ${BULAN[LAST.m - 1]} ${LAST.y}`);
