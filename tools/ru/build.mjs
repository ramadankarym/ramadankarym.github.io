#!/usr/bin/env node
/* Русские страницы (фаза 1). Генерирует /ru/ и 12 страниц городов: счётчик дней
   до Рамадана, время намаза на сегодня и расписание на 30 дней.
   Все таблицы записаны в HTML статически (не через JavaScript), чтобы поисковики
   читали содержимое. Один источник расчёта: ru/salat.js.
   Тексты только функциональные: никаких аятов, хадисов, дуа и религиозных решений.
   Запуск: node tools/ru/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const S = require(path.join(ROOT, 'ru/salat.js'));

const SITE = 'https://ramadankarym.github.io';
const V = '1';                    /* версия общих файлов русских страниц */
const LAST_MOD = '2026-12-21';

/* Рамадан 1448 г. х.: начало 8 февраля 2027, как на арабской и индонезийской версии.
   30-й день нужен только если месяц продлится 30 дней. */
const RAMADAN = { y: 2027, m: 2, d: 8, days: 30 };

/* Методы: ru = метод муфтиятов России (Фаджр 16°, Иша 15°, Аср по Шафии);
   tatarstan = Фаджр 18°, Иша 15°, Аср по Ханафи. */
const CITIES = [
  { slug: 'moskva',            name: 'Москва',            region: 'Москва',                 lat: 55.7558, lon: 37.6173, tz: 3, tzName: 'Europe/Moscow',       zone: 'МСК',   method: 'ru' },
  { slug: 'sankt-peterburg',   name: 'Санкт-Петербург',   region: 'Ленинградская обл.',  lat: 59.9343, lon: 30.3351, tz: 3, tzName: 'Europe/Moscow',       zone: 'МСК',   method: 'ru' },
  { slug: 'kazan',             name: 'Казань',            region: 'Татарстан',              lat: 55.7963, lon: 49.1088, tz: 3, tzName: 'Europe/Moscow',       zone: 'МСК',   method: 'tatarstan' },
  { slug: 'naberezhnye-chelny',name: 'Набережные Челны',  region: 'Татарстан',              lat: 55.7436, lon: 52.3958, tz: 3, tzName: 'Europe/Moscow',       zone: 'МСК',   method: 'tatarstan' },
  { slug: 'ufa',               name: 'Уфа',               region: 'Башкортостан',           lat: 54.7388, lon: 55.9721, tz: 5, tzName: 'Asia/Yekaterinburg',   zone: 'МСК+2', method: 'ru' },
  { slug: 'grozny',            name: 'Грозный',           region: 'Чечня',                  lat: 43.3169, lon: 45.6981, tz: 3, tzName: 'Europe/Moscow',       zone: 'МСК',   method: 'ru' },
  { slug: 'makhachkala',       name: 'Махачкала',         region: 'Дагестан',               lat: 42.9764, lon: 47.5024, tz: 3, tzName: 'Europe/Moscow',       zone: 'МСК',   method: 'ru' },
  { slug: 'yekaterinburg',     name: 'Екатеринбург',      region: 'Свердловская обл.',   lat: 56.8389, lon: 60.6057, tz: 5, tzName: 'Asia/Yekaterinburg',   zone: 'МСК+2', method: 'ru' },
  { slug: 'nizhny-novgorod',   name: 'Нижний Новгород',   region: 'Нижегородская обл.',  lat: 56.3269, lon: 44.0059, tz: 3, tzName: 'Europe/Moscow',       zone: 'МСК',   method: 'ru' },
  { slug: 'samara',            name: 'Самара',            region: 'Самарская обл.',      lat: 53.1959, lon: 50.1002, tz: 4, tzName: 'Europe/Samara',       zone: 'МСК+1', method: 'ru' },
  { slug: 'rostov-na-donu',    name: 'Ростов-на-Дону',    region: 'Ростовская обл.',     lat: 47.2357, lon: 39.7015, tz: 3, tzName: 'Europe/Moscow',       zone: 'МСК',   method: 'ru' },
  { slug: 'simferopol',        name: 'Симферополь',       region: 'Крым',                   lat: 44.9521, lon: 34.1024, tz: 3, tzName: 'Europe/Simferopol',   zone: 'МСК',   method: 'ru' }
];

const DOW = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const DOW3 = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MON3 = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* дни Рамадана: 1 Рамадана = первый день */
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

/* Меню языков: кнопка, которая открывает список. Кнопку двигает общий lang-switch.js,
   тот же, что на арабской, английской и индонезийской страницах, поэтому поведение
   (клик, Escape, клик вне меню) одинаковое. `selfPath` — адрес самой страницы. */
const langMenu = (selfPath) => `<span class="lang-switch"><button class="lang-btn" type="button" aria-haspopup="menu" aria-expanded="false" aria-label="Язык"><svg class="globe" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.4 2.6 3.6 5.7 3.6 9s-1.2 6.4-3.6 9c-2.4-2.6-3.6-5.7-3.6-9S9.6 5.6 12 3z"/></svg><span>Русский</span></button><span class="lang-menu" role="menu" hidden><a role="menuitem" href="${selfPath}" hreflang="ru" lang="ru" aria-current="page">Русский</a><a role="menuitem" href="/" hreflang="ar" lang="ar">العربية</a><a role="menuitem" href="/en/" hreflang="en" lang="en">English</a><a role="menuitem" href="/id/" hreflang="id" lang="id">Bahasa Indonesia</a></span></span>`;

const TOP = (home, selfPath) => `<div class="top">
  <a class="brand" href="${home}"><img src="${home === './' ? '../' : '../../'}2-logo-full-320.webp" width="46" height="46" alt="Ramadan Kareem" decoding="async"><b class="rk-wordmark" lang="ar" dir="rtl">رمضان كريم</b></a>
  ${langMenu(selfPath)}
</div>`;

/* небо: звёзды, сияние, полумесяц, фонари */
const SKY = (root) => `<div class="stars" aria-hidden="true"></div>
<div class="aurora" aria-hidden="true"><span></span><span></span><span></span></div>
<div class="sky-art" aria-hidden="true">
  <img class="crescent" src="${root}brand/assets/crescent/crescent.svg" width="92" height="92" alt="" aria-hidden="true">
  <div class="lantern lantern-left"><span class="lantern-cap"></span><span class="lantern-glass"></span><span class="lantern-base"></span></div>
  <div class="lantern lantern-right"><span class="lantern-cap"></span><span class="lantern-glass"></span><span class="lantern-base"></span></div>
</div>`;

const TIMER = `<div class="countdown-panel" aria-label="Счётчик до Рамадана">
  <div class="timer" role="timer" aria-live="off">
    <div class="unit big"><span class="val" id="rk-days">—</span><span class="lbl">дней</span></div>
    <span class="sep" aria-hidden="true">:</span>
    <div class="unit"><span class="val" id="rk-hours">—</span><span class="lbl">часов</span></div>
    <span class="sep" aria-hidden="true">:</span>
    <div class="unit"><span class="val" id="rk-mins">—</span><span class="lbl">минут</span></div>
    <span class="sep" aria-hidden="true">:</span>
    <div class="unit"><span class="val" id="rk-secs">—</span><span class="lbl">секунд</span></div>
  </div>
  <p class="date-line">1 Рамадана 1448 · ${DOW3[FIRST.dow].toLowerCase()}, ${FIRST.d} ${MON[FIRST.m - 1]} ${FIRST.y}</p>
  <p class="tiny" id="rk-flip">Переключается на магрибе</p>
</div>`;

const TODAY_CARD = `<section class="today-card" id="namaz" aria-label="Время намаза на сегодня">
  <div class="tc-head">
    <span class="tc-badge" id="rk-tc-badge">Сегодня</span>
    <span class="tc-day" id="rk-tc-day">—</span>
  </div>
  <div class="tc-tiles">
    <div class="tile"><span>Фаджр</span><b id="rk-tc-fajr">—</b></div>
    <div class="tile"><span>Зухр</span><b id="rk-tc-dhuhr">—</b></div>
    <div class="tile gold"><span>Магриб</span><b id="rk-tc-maghrib">—</b></div>
    <div class="tile"><span>Длительность поста</span><b id="rk-tc-fast">—</b></div>
  </div>
</section>`;

const ORNAMENTS = `<span class="orn orn-a" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none"><path d="M41 6a26 26 0 1 0 0 52 20.5 20.5 0 0 1 0-52z" fill="url(#gk)"/><path d="M47.5 20.5l1.9 4.4 4.6.5-3.5 3.2 1 4.6-4-2.4-4 2.4 1-4.6-3.5-3.2 4.6-.5z" fill="#f5deb0"/><defs><linearGradient id="gk" x1="20" y1="6" x2="40" y2="58" gradientUnits="userSpaceOnUse"><stop stop-color="#f7e6bd"/><stop offset="1" stop-color="#c9a24f"/></linearGradient></defs></svg></span>
<span class="orn orn-b" aria-hidden="true"><svg viewBox="0 0 48 64" fill="none"><path d="M24 2v7" stroke="#e4c783" stroke-width="2" stroke-linecap="round"/><path d="M13 12h22l-2.5 6H15.5z" fill="#c9a24f"/><path d="M15 18h18c2.6 6.4 3.9 12.6 3.9 18.5S35.6 48 33 50H15c-2.6-2-3.9-7.6-3.9-13.5S12.4 24.4 15 18z" fill="url(#gl)"/><path d="M17 22h14M17 27h14M17 32h14M17 37h14M17 42h14" stroke="#0b241e" stroke-opacity=".45" stroke-width="1.4"/><path d="M19 50h10l-1.5 6h-7z" fill="#c9a24f"/><path d="M24 56v5" stroke="#e4c783" stroke-width="2" stroke-linecap="round"/><defs><linearGradient id="gl" x1="13" y1="18" x2="35" y2="50" gradientUnits="userSpaceOnUse"><stop stop-color="#f7e6bd" stop-opacity=".95"/><stop offset="1" stop-color="#d9b45f" stop-opacity=".55"/></linearGradient></defs></svg></span>`;

/* شريط السوشيال: نفس ترتيب ومقاسات ur/tr/fr — ٨ أزرار من غير Pi، وأسماء المنصات
   بالحروف اللاتينية زي ما هي. */
const FOLLOW = `<nav class="follow" aria-label="Мы в соцсетях">
  <span class="follow-label">Мы в соцсетях</span>
  <a href="https://www.facebook.com/RamadanKarym1448" target="_blank" rel="noopener">Facebook</a>
  <a href="https://www.facebook.com/groups/ramadankarem1" target="_blank" rel="noopener">Группа</a>
  <a href="https://chat.whatsapp.com/BnFgo6SITL71IDhUFScol3" target="_blank" rel="noopener">WhatsApp</a>
  <a href="https://t.me/ramadankarym_eg" target="_blank" rel="noopener">Telegram</a>
  <a href="https://ramadankareem2027.blogspot.com/" target="_blank" rel="noopener">Блог</a>
  <a href="https://www.tiktok.com/@ramadankarym" target="_blank" rel="noopener">TikTok</a>
  <a href="https://www.youtube.com/@ramadankareem_eg" target="_blank" rel="noopener">YouTube</a>
  <a href="https://www.instagram.com/ramadankarym2027/" target="_blank" rel="noopener">Instagram</a>
</nav>`;

const FOOTER = `<footer>
  <p>© <span class="rk-wordmark" lang="ar" dir="rtl">رمضان كريم</span> · Ramadan Kareem</p>
  <p>Бесплатно, без аккаунта и без рекламы. <a href="/en/privacy/">Приватность</a> · <a href="/en/terms/">Условия</a> &middot; <a href="https://ramadankareem2027.blogspot.com/" target="_blank" rel="noopener">Blog</a> · <a href="/" hreflang="ar" lang="ar">العربية</a> · <a href="/en/" hreflang="en" lang="en">English</a> · <a href="/id/" hreflang="id" lang="id">Bahasa Indonesia</a></p>
</footer>`;

const METHOD_LINE = {
  ru: 'Метод муфтиятов России: Фаджр 16°, Иша 15°, Аср по Шафии.',
  tatarstan: 'Метод Татарстана: Фаджр 18°, Иша 15°, Аср по Ханафи.'
};

function bodyAttrs(city) {
  return `<body data-lat="${city.lat}" data-lon="${city.lon}" data-tz="${city.tz}" data-tzname="${city.tzName}" data-city="${esc(city.name)}" data-method="${city.method}">`;
}

const ALTERNATES = `<link rel="alternate" hreflang="ru-RU" href="${SITE}/ru/">
<link rel="alternate" hreflang="ar" href="${SITE}/">
<link rel="alternate" hreflang="en" href="${SITE}/en/">
<link rel="alternate" hreflang="id" href="${SITE}/id/">
<link rel="alternate" hreflang="x-default" href="${SITE}/">
`;

/* ---------- главная /ru/ ---------- */
function hubPage() {
  const title = 'Рамадан 2027: сколько дней осталось, время намаза и расписание';
  const desc = `Рамадан 1448 г. х. ожидается с ${DOW[FIRST.dow]}, ${FIRST.d} ${MON[FIRST.m - 1]} ${FIRST.y}. Счётчик дней до Рамадана, время намаза на сегодня и расписание на 30 дней для 12 городов России.`;
  const faq = [
    ['Когда начинается Рамадан в 2027 году?', `Ожидается ${DOW[FIRST.dow]}, ${FIRST.d} ${MON[FIRST.m - 1]} ${FIRST.y}. Точная дата зависит от объявления муфтиятов.`],
    ['Почему число дней меняется на магрибе?', 'Новый день по хиджре начинается с заходом солнца.'],
    ['Почему в городах разное время?', 'Из-за разной широты, долготы и часового пояса.'],
    ['Нужно ли приложение или аккаунт?', 'Нет. Всё считается в браузере на вашем телефоне.']
  ];
  const jsonld = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }))
  };
  const cityCards = CITIES.map((c) => `    <a class="card" href="./${c.slug}/"><strong>${c.name}</strong><span>${c.region}</span></a>`).join('\n');
  const faqCards = faq.map(([q, a]) => `    <div class="card static"><strong>${esc(q)}</strong><p>${esc(a)}</p></div>`).join('\n');

  return `<!doctype html>
<html lang="ru" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="color-scheme" content="dark"><style>html{background:#071b17;color-scheme:dark}body{background:#071b17}</style>
<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-QSDY2V3R1E"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());

  gtag('config', 'G-QSDY2V3R1E');
</script>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#071b17">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}/ru/">
${ALTERNATES}<meta property="og:type" content="website">
<meta property="og:site_name" content="Ramadan Kareem">
<meta property="og:locale" content="ru_RU">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}/ru/">
<meta property="og:image" content="${SITE}/social-card-v2.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="32x32" href="../icon-logo-32.png">
<link rel="stylesheet" href="ru.css?v=${V}">
<script type="application/ld+json">${JSON.stringify(jsonld)}</script>
</head>
${bodyAttrs(CITIES[0])}
<div class="hero">
${SKY('../')}
${TOP('./', '/ru/')}
<div class="hero-inner">
  <p class="eyebrow"><img class="moon-ico" src="../brand/assets/crescent/crescent.svg" width="17" height="17" alt="" aria-hidden="true">До Рамадана 1448 г. х.</p>
  <h1>Сколько дней до Рамадана?</h1>
  <p class="sub">Счётчик, время намаза и расписание на месяц для вашего города.</p>
${TIMER}
  <a class="scroll-hint" href="#namaz">Время намаза на сегодня ↓</a>
</div>
</div>
<main class="page">
${TODAY_CARD}
<p class="note" style="margin-top:8px">Москва · МСК. <a href="#goroda">Расписание по городам</a>.</p>

<h2 id="goroda">Выберите город</h2>
<div class="cards">
${cityCards}
</div>

<h2>Откуда берётся время</h2>
<div class="cards">
    <div class="card static"><strong>Метод муфтиятов России</strong><p>Фаджр 16°, Иша 15°, Аср по Шафии.</p></div>
    <div class="card static"><strong>Татарстан</strong><p>Фаджр 18°, Иша 15°, Аср по Ханафи.</p></div>
    <div class="card static"><strong>Без поправки</strong><p>Время без дополнительных минут, как в таблицах муфтиятов.</p></div>
    <div class="card static"><strong>Без аккаунта</strong><p>Считается на телефоне, данные никуда не уходят.</p></div>
</div>

<h2>Коротко о главном</h2>
<div class="cards">
${faqCards}
</div>
<p class="note" style="margin-top:14px">Дата 1 Рамадана 1448 г. х. остаётся предварительной до объявления результатов наблюдения за луной. Страница не заменяет расписание, которое публикует местный муфтият или мечеть.</p>
${FOLLOW}
${FOOTER}
</main>
<script src="../lang-switch.js?v=2" defer></script>
<script src="salat.js?v=${V}"></script>
<script src="ru-page.js?v=${V}" defer></script>
<script src="https://ramadankarym.github.io/share-wa.js?v=2" defer></script>
  <script src="/gc.js?v=1" defer></script>
<script src="../cannon-fx.js" defer></script>
</body>
</html>
`;
}

/* ---------- страница города ---------- */
function cityPage(city) {
  const title = `Время намаза и расписание Рамадана 2027 в городе ${city.name}`;
  const desc = `Фаджр, восход, зухр, аср, магриб и иша на весь Рамадан 1448 г. х. в городе ${city.name} (${city.region}), с ${FIRST.d} ${MON[FIRST.m - 1]} по ${LAST.d} ${MON[LAST.m - 1]} ${LAST.y}. Расчёт по методу муфтиятов России.`;
  const rows = DAYS.map((day) => {
    const t = S.times(day.y, day.m, day.d, city.lat, city.lon, city.tz, S.METHODS[city.method]);
    const iso = `${day.y}-${String(day.m).padStart(2, '0')}-${String(day.d).padStart(2, '0')}`;
    return `      <tr data-date="${iso}">
        <td data-l="День">${day.n}</td>
        <td data-l="Дата">${DOW3[day.dow]}, ${day.d} ${MON3[day.m - 1]}</td>
        <td data-l="Фаджр"><b>${S.hhmm(t.fajr)}</b></td>
        <td data-l="Восход">${S.hhmm(t.sunrise)}</td>
        <td data-l="Зухр">${S.hhmm(t.dhuhr)}</td>
        <td data-l="Аср">${S.hhmm(t.asr)}</td>
        <td data-l="Магриб"><b>${S.hhmm(t.maghrib)}</b></td>
        <td data-l="Иша">${S.hhmm(t.isha)}</td>
        <td class="f" data-l="Пост">${S.hhmm(t.fast)}</td>
      </tr>`;
  }).join('\n');
  const chips = CITIES.filter((c) => c.slug !== city.slug)
    .map((c) => `<a href="../${c.slug}/">${c.name}</a>`).join('');

  return `<!doctype html>
<html lang="ru" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="color-scheme" content="dark"><style>html{background:#071b17;color-scheme:dark}body{background:#071b17}</style>
<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-QSDY2V3R1E"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());

  gtag('config', 'G-QSDY2V3R1E');
</script>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#071b17">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}/ru/${city.slug}/">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Ramadan Kareem">
<meta property="og:locale" content="ru_RU">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}/ru/${city.slug}/">
<meta property="og:image" content="${SITE}/social-card-v2.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="32x32" href="../../icon-logo-32.png">
<link rel="stylesheet" href="../ru.css?v=${V}">
</head>
${bodyAttrs(city)}
<div class="hero">
${SKY('../../')}
${TOP('../', '/ru/' + city.slug + '/')}
<div class="hero-inner">
  <p class="eyebrow"><img class="moon-ico" src="../../brand/assets/crescent/crescent.svg" width="17" height="17" alt="" aria-hidden="true">Рамадан 2027 · ${city.name}</p>
  <h1>Расписание Рамадана 2027 в городе ${city.name}</h1>
  <p class="sub">Время намаза и все 30 дней месяца.</p>
${TIMER}
  <a class="scroll-hint" href="#raspisanie">Расписание на 30 дней ↓</a>
</div>
</div>
<main class="page">
${TODAY_CARD}
<p class="note" style="margin-top:8px">${city.name} · ${city.region} · ${city.zone}</p>

<h2 id="raspisanie">Расписание на 30 дней</h2>
<div class="stage">
  <section class="card3d" aria-label="Расписание Рамадана 2027 в городе ${city.name}">
${ORNAMENTS}
    <div class="c3d-head">
      <span class="c3d-badge">30 дней</span>
      <span class="c3d-city">${city.name} · ${city.zone}</span>
    </div>
    <div class="tw">
      <table class="imsak" id="rk-imsak">
        <thead>
          <tr><th scope="col">День</th><th scope="col">Дата</th><th scope="col">Фаджр</th><th scope="col">Восход</th><th scope="col">Зухр</th><th scope="col">Аср</th><th scope="col">Магриб</th><th scope="col">Иша</th><th scope="col" class="f">Пост</th></tr>
        </thead>
        <tbody>
${rows}
        </tbody>
      </table>
    </div>
  </section>
</div>
<p class="note" style="margin-top:12px">${METHOD_LINE[city.method]} Время без дополнительных минут. 30-й день нужен, если Рамадан продлится 30 дней. Даты предварительные до объявления муфтията, поэтому один день может сдвинуться.</p>

<h2>Другие города</h2>
<nav class="chips" aria-label="Другие города">${chips}</nav>
<a class="back" href="../">← Вернуться к счётчику</a>
${FOLLOW}
${FOOTER}
</main>
<script src="../../lang-switch.js?v=2" defer></script>
<script src="../salat.js?v=${V}"></script>
<script src="../ru-page.js?v=${V}" defer></script>
<script src="https://ramadankarym.github.io/share-wa.js?v=2" defer></script>
  <script src="/gc.js?v=1" defer></script>
<script src="../../cannon-fx.js" defer></script>
</body>
</html>
`;
}

/* ---------- запись страниц ---------- */
function write(rel, html) {
  const p = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, html);
  console.log('  ' + rel);
}

console.log('русские страницы:');
write('ru/index.html', hubPage());
for (const c of CITIES) write(`ru/${c.slug}/index.html`, cityPage(c));

/* ---------- sitemap: блок /ru/ ---------- */
const smPath = path.join(ROOT, 'sitemap.xml');
let sm = fs.readFileSync(smPath, 'utf8');
const urls = ['/ru/', ...CITIES.map((c) => `/ru/${c.slug}/`)];
sm = sm.replace(/\n  <url>\n    <loc>https:\/\/ramadankarym\.github\.io\/ru\/[\s\S]*?<\/url>/g, '');
const block = urls.map((u) => `  <url>\n    <loc>${SITE}${u}</loc>\n    <lastmod>${LAST_MOD}</lastmod>\n  </url>`).join('\n');
if (!sm.includes('</urlset>')) throw new Error('sitemap.xml неполный');
sm = sm.replace('</urlset>', block + '\n</urlset>');
fs.writeFileSync(smPath, sm);
console.log(`sitemap: ${urls.length} адресов /ru/ записано`);
console.log(`Рамадан: ${FIRST.d} ${MON[FIRST.m - 1]} ${FIRST.y} (${DOW[FIRST.dow]}) – ${LAST.d} ${MON[LAST.m - 1]} ${LAST.y}`);
