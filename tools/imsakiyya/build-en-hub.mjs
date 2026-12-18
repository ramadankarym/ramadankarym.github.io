import path from 'node:path';
import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url));
const ROOT=process.env.SITE_ROOT||process.cwd();
import fs from 'node:fs';
const govs=JSON.parse(fs.readFileSync(path.join(HERE,'governorates.json'),'utf8'));
const EN={cairo:'Cairo',alexandria:'Alexandria',portsaid:'Port Said',suez:'Suez',damietta:'Damietta',dakahlia:'Dakahlia',sharqia:'Sharqia',qalyubia:'Qalyubia',kafrelsheikh:'Kafr El-Sheikh',gharbia:'Gharbia',menoufia:'Menoufia',beheira:'Beheira',ismailia:'Ismailia',giza:'Giza',benisuef:'Beni Suef',fayoum:'Fayoum',minya:'Minya',asyut:'Asyut',sohag:'Sohag',qena:'Qena',luxor:'Luxor',aswan:'Aswan',redsea:'Red Sea',newvalley:'New Valley',matrouh:'Matrouh',northsinai:'North Sinai',southsinai:'South Sinai'};
const CITY={cairo:'Cairo',alexandria:'Alexandria',portsaid:'Port Said',suez:'Suez',damietta:'Damietta',dakahlia:'Mansoura',sharqia:'Zagazig',qalyubia:'Banha',kafrelsheikh:'Kafr El-Sheikh',gharbia:'Tanta',menoufia:'Shebin El-Kom',beheira:'Damanhur',ismailia:'Ismailia',giza:'Giza',benisuef:'Beni Suef',fayoum:'Fayoum',minya:'Minya',asyut:'Asyut',sohag:'Sohag',qena:'Qena',luxor:'Luxor',aswan:'Aswan',redsea:'Hurghada',newvalley:'Kharga',matrouh:'Marsa Matruh',northsinai:'Arish',southsinai:'Sharm El-Sheikh'};
const cards=govs.map(g=>`<a href="./${g.slug}/"><b>${EN[g.slug]}</b><span>${CITY[g.slug]}</span></a>`).join('\n');
const html=`<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#071b17">
<title>Ramadan 1448 Imsakiyya for Every Egyptian Governorate | Ramadan Kareem</title>
<meta name="description" content="Imsak, iftar, fajr and maghrib for all 27 governorates of Egypt for Ramadan 1448 (2027), computed with the method of the Egyptian General Survey Authority. Imsak is 20 minutes before fajr.">
<link rel="canonical" href="https://ramadankarym.github.io/en/imsakiyya/">
<link rel="alternate" hreflang="ar" href="https://ramadankarym.github.io/imsakiyya/">
<link rel="alternate" hreflang="en" href="https://ramadankarym.github.io/en/imsakiyya/">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="icon" type="image/png" sizes="32x32" href="../../icon-logo-32.png">
<link rel="stylesheet" href="../../fonts.css?v=2">
<style>
:root{--gold:#e4c783;--gold-soft:#f5deb0;--cream:#fff9e9;--night:#071b17}
*{box-sizing:border-box}
html{background:var(--night);-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;padding:24px 16px 44px;color:var(--cream);font-family:'Tajawal',Tahoma,sans-serif;background:radial-gradient(ellipse at 50% 8%,rgba(32,81,62,.34),transparent 40rem),linear-gradient(160deg,#081b17 0%,#0a211b 58%,#071814 100%)}
main{max-width:860px;margin:0 auto}
.head{text-align:center}
.logo{width:84px;height:84px;border-radius:50%;box-shadow:0 0 0 1px rgba(228,199,131,.25),0 0 0 10px rgba(228,199,131,.04)}
h1{margin:12px 0 6px;font-family:'Amiri',serif;font-size:30px;line-height:1.35;color:var(--gold-soft)}
.lead{margin:0 auto;max-width:38rem;color:#c3d2c7;font-size:15px;line-height:1.85}
p,li{color:#cfdcd2;line-height:1.9;font-size:15px}
a{color:var(--gold)}
h2{margin:26px 0 10px;font-family:'Amiri',serif;font-size:22px;color:var(--gold-soft);text-align:center}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:14px 0 0}
.grid a{display:block;padding:13px 12px;border-radius:15px;border:1px solid rgba(228,199,131,.3);background:linear-gradient(160deg,rgba(21,60,49,.6),rgba(9,31,25,.7));color:#f3ead0;text-decoration:none}
.grid a b{display:block;font-size:15.5px;color:#f5deb0;margin-bottom:3px}
.grid a span{font-size:12px;color:#9fb3a6}
.grid a:hover{border-color:rgba(228,199,131,.75)}
.note{margin:18px auto 0;max-width:40rem;color:#9fb3a6;font-size:13.5px;text-align:center;line-height:1.9}
.links{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:14px}
.links a{padding:8px 14px;border-radius:999px;border:1px solid rgba(228,199,131,.45);text-decoration:none;font-size:14px}
.made{margin:26px 0 0;text-align:center;color:#8fa496;font-size:13px}
</style>
<link rel="stylesheet" href="../../imsakiyya/gold-type.css?v=1">
</head>
<body>
<main>
  <div class="head">
    <a href="https://ramadankarym.github.io/en/"><img class="logo" src="../../logo-256.webp" width="84" height="84" alt="Ramadan Kareem logo"></a>
    <h1>Ramadan 1448 Imsakiyya, governorate by governorate</h1>
    <p class="lead">Imsak, fajr, sunrise, dhuhr, asr, iftar and isha for every day of Ramadan 1448 (expected 8 February to 9 March 2027), for all 27 governorates of Egypt.</p>
  </div>

  <h2>Pick your governorate</h2>
  <div class="grid">
${cards}
  </div>

  <p class="note">Want the times on your phone's calendar? Open your governorate page and tap «Add to calendar (.ics)» — imsak and iftar for every day, in one file.</p>
  <p class="note">Times are computed with the method of the Egyptian General Survey Authority (fajr 19.5°, isha 17.5°, asr on the majority view). Imsak is 20 minutes before fajr, as in the Authority's own imsakiyya. Nothing about you is sent anywhere: every page is static.</p>
  <div class="links">
    <a href="https://www.esa.gov.eg/Emskaya.aspx" target="_blank" rel="noopener">The Authority's official imsakiyya</a>
    <a href="https://www.dar-alifta.org/ar/services/details/21/%D9%85%D9%88%D8%A7%D9%82%D9%8A%D8%AA-%D8%A7%D9%84%D8%B5%D9%84%D8%A7%D8%A9" target="_blank" rel="noopener">Dar al-Ifta prayer times</a>
    <a href="https://ramadankarym.github.io/imsakiyya/">العربية</a>
  </div>
  <p class="made">All rights reserved <a href="https://www.facebook.com/share/1EBsuiFdBc/" target="_blank" rel="noopener"><span class="rk-wordmark">Ramadan Kareem</span></a> · <a href="https://ramadankarym.github.io/terms/">Terms of use</a></p>
</main>
<script src="https://ramadankarym.github.io/share-wa.js?v=1" defer></script>
</body>
</html>
`;
fs.mkdirSync(path.join(ROOT,'en','imsakiyya'),{recursive:true});
fs.writeFileSync(path.join(ROOT,'en','imsakiyya','index.html'),html);
console.log('EN hub written', html.length);
