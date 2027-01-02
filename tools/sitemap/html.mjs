#!/usr/bin/env node
/* خريطة الموقع بصفحة HTML: كل صفحات الموقع في صفحة واحدة بلينكات نصية عادية.
   السبب: جوجل مش قادر يقرا خرايط XML من النطاق ده (٣٠ ديسمبر ٢٠٢٦: الكبيرة والمسطّحة
   وملف ٣ صفحات كلهم «تعذّرت قراءة خريطة الموقع»)، لكنه بيزحف HTML عادي وبيتبع اللينكات
   اللي جواه. الصفحة دي بتفتح له الطريق لكل صفحة من غير ما يعتمد على الـXML.

   المصدر الوحيد للحقيقة هو sitemap.xml: الصفحة بتتولّد منه، فمفيش صفحة بتتنسى، ومفيش
   لينك بيشاور على صفحة اتشالت. أي صفحة جديدة بتتضاف للـsitemap بتظهر هنا في التوليد اللي بعده.

   الاستخدام:
     node tools/sitemap/html.mjs           يكتب sitemap/index.html و en/sitemap/index.html
     node tools/sitemap/html.mjs --check   يقارن الملفات المكتوبة باللي المفروض يتولّد، كود 1 لو مختلف
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SITE = 'https://ramadankarym.github.io';
const CHECK = process.argv.includes('--check');

const fileFor = (url) => {
  let p = url.startsWith(SITE) ? url.slice(SITE.length) : url;
  p = p.split('#')[0].split('?')[0];
  if (p === '' || p === '/') return 'index.html';
  return p.endsWith('/') ? p.replace(/^\//, '') + 'index.html' : p.replace(/^\//, '');
};
const hrefFor = (url) => url.startsWith(SITE) ? (url.slice(SITE.length) || '/') : url;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const arNum = (n) => String(n).replace(/[0-9]/g, (d) => AR_DIGITS[+d]);

/* ---------- الأقسام: كل قسم بيلقط صفحاته بمسارها ---------- */
const AR_SECTIONS = [
  { id: 'counter', h: 'العدّاد ومواعيد رمضان',
    note: 'العداد بيقل مع غروب الشمس بتوقيت القاهرة، والصفحات دي فيها الموعد والتاريخ الميلادي والكارت والفيديو.' ,
    files: ['index.html', 'ramadan-2027/index.html', 'how-many-days-until-ramadan/index.html', 'ramadan-2027-egypt/index.html', 'ramadan-1448-gregorian/index.html', 'card/index.html', 'embed/index.html'] },
  { id: 'imsakiyya', h: 'الإمساكية والمحافظات', prefix: 'imsakiyya/',
    note: 'لكل محافظة صفحتها بمواعيد الشهر كامل، بطريقة الهيئة المصرية العامة للمساحة.' },
  { id: 'days', h: '٦٠ يوم لرمضان', prefix: 'days/',
    note: 'صفحة لكل يوم من الستين يوم اللي قبل رمضان، فيها بطاقة اليوم وتاريخه الهجري.' },
  { id: 'tools', h: 'الأدوات', files: ['qada/index.html', 'khotta/index.html', 'shop/index.html'],
    note: 'أدوات بتشتغل على جهازك من غير تسجيل: خطة رمضان، وقضاء الصيام، وإمساكية المحلات للطبع.' },
  { id: 'quran', h: 'المصحف', prefix: 'muallem/',
    note: 'المصحف معلم ومجود ومرتل، وورد يومي بيحسب فاضل كام على الختمة.' },
  { id: 'adhkar', h: 'الأذكار', files: ['adhkar/index.html'],
    note: 'أذكار الصباح والمساء مكتوبة كاملة من حصن المسلم.' },
  { id: 'project', h: 'صفحات المشروع',
    note: 'مين اللي ورا المشروع، وإيه اللي اتبنى، والشروط والخصوصية.',
    files: ['about/index.html', 'portfolio/index.html', 'sponsors/index.html', 'terms/index.html', 'privacy/index.html', 'sitemap/index.html', 'rules/index.html'] },
  { id: 'en', h: 'النسخة الإنجليزية', prefix: 'en/',
    note: 'النسخة الإنجليزية من الموقع، بنفس الصفحات.' },
  { id: 'other', h: 'بلغات تانية', prefixes: ['ru/', 'id/'],
    note: 'صفحات بلغتين تانيين: الروسية والإندونيسية.' },
];

const EN_SECTIONS = [
  { id: 'counter', h: 'Countdown and Ramadan dates',
    note: 'The counter drops at Cairo sunset; these pages carry the date, the calendar conversion, the card and the embed.',
    files: ['en/index.html', 'en/ramadan-2027/index.html', 'en/how-many-days-until-ramadan/index.html', 'en/card/index.html', 'en/embed/index.html'] },
  { id: 'imsakiyya', h: 'Imsakiyya and governorates', prefix: 'en/imsakiyya/',
    note: 'One page per governorate, with the full month, computed the way the Egyptian Survey Authority prints it.' },
  { id: 'days', h: '60 Days to Ramadan', prefix: 'en/days/',
    note: 'One page for each of the 60 days before Ramadan, with that day card and Hijri date.' },
  { id: 'tools', h: 'Tools', files: ['en/qada/index.html', 'en/khotta/index.html', 'en/shop/index.html'],
    note: 'Tools that run on your device with no sign-up: the Ramadan plan, making up missed fasts, and a printable imsakiyya for shops.' },
  { id: 'quran', h: 'The Quran', prefix: 'en/muallem/',
    note: 'The Quran, teacher and reciter, with a daily wird and how much is left on a khatma.' },
  { id: 'project', h: 'About the project',
    note: 'Who runs the project, what is built, and the terms and privacy pages.',
    files: ['en/about/index.html', 'en/portfolio/index.html', 'en/sponsors/index.html', 'en/terms/index.html', 'en/privacy/index.html', 'en/sitemap/index.html'] },
];

/* ---------- اللينك بياخد اسم قصير مقروء، مش العنوان الكامل ---------- */
function label(rel, title, lang) {
  const short = title.replace(/\s*\|\s*(رمضان كريم|Ramadan Kareem)\s*$/, '').trim();
  if (/^(en\/)?days\//.test(rel)) {
    const m = short.match(/^(?:Day|اليوم)\s*[0-9٠-٩]+/);
    if (m) return m[0];
  }
  if (/^(en\/)?imsakiyya\//.test(rel)) {
    if (/\/(index\.html)$/.test(rel) && rel.split('/').length === (rel.startsWith('en/') ? 3 : 2)) return short;
    const m = short.match(/(?:في|in)\s+([^:]+):/);
    if (m) return m[1].trim();
  }
  if (rel.startsWith('ru/')) {
    const m = short.match(/в городе\s+(.+)$/);
    if (m) return m[1].trim();
  }
  if (rel.startsWith('id/')) {
    const m = short.match(/\sdi\s+([^:]+)$/);
    if (m) return m[1].trim();
  }
  /* العنوان الكامل طويل على الموبايل: نقصّه عند أول وقفة طبيعية (؟ أو : أو شرطة)،
     بشرط يفضل جزء مفهوم. لو النص قصير أصلًا يبقى زي ما هو. */
  if (short.length > 46) {
    const m = short.match(/^(.*?)(\s*[؟?:]\s*|\s+·\s+|\s+—\s+)/);
    const head = m ? m[1].trim() : '';
    if (head.length >= 8) return head + (m[2].includes('؟') ? '؟' : m[2].includes('?') ? '?' : '');
  }
  return short || rel;
}

/* ---------- قراءة الصفحات: العنوان + اللغة ---------- */
const sitemapXml = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
const locs = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (!locs.length) { console.error('✗ sitemap.xml مفيش فيه <loc>'); process.exit(1); }

const entries = locs.map((url) => {
  const rel = fileFor(url);
  let title = '', lang = 'ar';
  try {
    const html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
    lang = (html.match(/<html[^>]*\blang="([^"]+)"/) || [])[1] || 'ar';
  } catch {
    console.error(`✗ صفحة في الـsitemap ومش موجودة: ${rel}`);
    process.exit(1);
  }
  return { url, rel, href: SITE + hrefFor(url), title, lang, label: label(rel, title, lang) };
});

/* كل لينك في الـsitemap لازم يقع في قسم واحد بالظبط */
function group(sections) {
  const out = sections.map((s) => ({ ...s, items: [] }));
  const rest = [];
  for (const e of entries) {
    const sec = out.find((s) => (s.files && s.files.includes(e.rel))
      || (s.prefix && e.rel.startsWith(s.prefix))
      || (s.prefixes && s.prefixes.some((p) => e.rel.startsWith(p))));
    if (sec) sec.items.push(e); else rest.push(e);
  }
  return { sections: out.filter((s) => s.items.length), rest };
}

const ar = group(AR_SECTIONS);
const en = group(EN_SECTIONS);

/* لو صفحتين في نفس القسم طلع لهم نفس الاسم المختصر، نرجع للعنوان الكامل
   عندهم بس، علشان اللينك يفضل مفهوم ومش مكرر. */
const fullLabel = (e) => e.title.replace(/\s*\|\s*(رمضان كريم|Ramadan Kareem)\s*$/, '').trim() || e.rel;
for (const sec of [...ar.sections, ...en.sections]) {
  const byLabel = new Map();
  for (const e of sec.items) {
    if (!byLabel.has(e.label)) byLabel.set(e.label, []);
    byLabel.get(e.label).push(e);
  }
  for (const list of byLabel.values()) if (list.length > 1) for (const e of list) e.label = fullLabel(e);
}

/* ---------- التصميم: نفس ليلة الموقع (أخضر + دهبي) ---------- */
const CSS = `:root{--gold:#e4c783;--gold-soft:#f5deb0;--cream:#fff9e9;--night:#071b17}
*{box-sizing:border-box}
html{background:var(--night);-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;padding:28px 18px 48px;color:var(--cream);font-family:'Tajawal',Tahoma,sans-serif;background:radial-gradient(ellipse at 50% 10%,rgba(32,81,62,.32),transparent 39rem),radial-gradient(ellipse at 10% 80%,rgba(174,130,52,.07),transparent 30rem),linear-gradient(160deg,#081b17 0%,#0a211b 58%,#071814 100%)}
main{max-width:860px;margin:0 auto}
.head{text-align:center}
.logo{width:88px;height:88px;border-radius:0;filter:drop-shadow(0 8px 18px rgba(0,0,0,.45))}
h1{margin:14px 0 4px;font-family:'Amiri',serif;font-size:32px;color:var(--gold-soft)}
h2{margin:0 0 10px;font-family:'Amiri',serif;font-size:22px;color:var(--gold)}
p{color:#d3dfd6;line-height:1.9;font-size:16px}
.lead{max-width:640px;margin:10px auto 0;text-align:center;color:#bfd0c6}
.card{margin-top:20px;padding:16px 20px 20px;border:1px solid rgba(228,199,131,.22);border-radius:18px;background:rgba(255,255,255,.03)}
.count{display:inline-block;margin-inline-start:8px;padding:2px 10px;border-radius:999px;background:rgba(228,199,131,.12);border:1px solid rgba(228,199,131,.3);color:var(--gold-soft);font-size:13px;font-weight:700;vertical-align:middle}
.snote{margin:-4px 0 12px;color:#a9bcb0;font-size:14.5px;line-height:1.8}
ul.list{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:2px 18px}
ul.list li{margin:0}
ul.list a{display:block;padding:7px 0;color:#e9e2cd;text-decoration:none;font-size:15px;line-height:1.5;border-bottom:1px solid rgba(228,199,131,.08);word-break:break-word}
ul.list a:hover{color:var(--gold-soft)}
ul.list a:focus-visible{outline:2px solid var(--gold-soft);outline-offset:3px;border-radius:6px}
.jump{margin-top:18px;text-align:center;line-height:2.3}
.jump a{display:inline-block;margin:0 4px;padding:5px 12px;border-radius:999px;border:1px solid rgba(228,199,131,.3);color:var(--gold);text-decoration:none;font-size:14px}
.jump a:hover{border-color:var(--gold);background:rgba(228,199,131,.08)}
.links{margin-top:26px;text-align:center;line-height:2.2}
a{color:var(--gold)}
.note{color:#8fa496;font-size:14px;text-align:center;margin-top:16px}
.en{direction:ltr;text-align:left}
@media (max-width:420px){h1{font-size:27px}h2{font-size:20px}ul.list{grid-template-columns:1fr 1fr;gap:0 14px}ul.list a{font-size:14px;padding:6px 0}.jump{display:flex;gap:8px;overflow-x:auto;justify-content:flex-start;padding-bottom:6px;-webkit-overflow-scrolling:touch}.jump a{flex:none;margin:0;white-space:nowrap}}
@media print{.rk-home{display:none}body{background:#fff;color:#111}ul.list a{color:#111}}`;

const RK_HOME = (pre) => `<style>
.rk-home{position:fixed;top:calc(10px + env(safe-area-inset-top,0px));inset-inline-start:10px;z-index:25;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:44px;min-height:44px;padding:0 15px 0 13px;border-radius:999px;background:rgba(6,26,21,.9);border:1px solid rgba(228,199,131,.6);color:#ffd98a;font-family:Cairo,Tajawal,system-ui,sans-serif;font-size:15px;font-weight:700;line-height:1;white-space:nowrap;text-decoration:none;box-shadow:0 6px 20px rgba(0,0,0,.4);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.rk-home svg{width:17px;height:17px;flex:none}
.rk-home:hover{background:rgba(11,44,36,.95);border-color:#ffd98a}
.rk-home:focus-visible{outline:2px solid #ffd98a;outline-offset:3px}
@media (max-width:360px){.rk-home{padding:0 12px 0 11px;font-size:14px}}
</style>
<a class="rk-home" href="${SITE}/" lang="ar" aria-label="رجوع للصفحة الرئيسية" title="رجوع للصفحة الرئيسية"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="transform:scaleX(-1)"><path d="M15 5 8 12l7 7"/></svg><span>الرئيسية</span></a>`;

const GTAG = `<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-QSDY2V3R1E"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());

  gtag('config', 'G-QSDY2V3R1E');
</script>`;

const GOAT = `<script>
(function(){try{var H=location.hostname;if(H!=='ramadankarym.github.io')return;var B='https://ramadankarym.goatcounter.com/count';
function hit(p,ev,x){try{var u=B+'?p='+encodeURIComponent(p)+'&t='+encodeURIComponent(p)+(ev?'&e=true':'')+(x||'')+'&rnd='+Math.random().toString(36).slice(2,8);var i=new Image();i.referrerPolicy='no-referrer';i.src=u}catch(e){}}
function path(){var p=location.pathname||'/';p=p.replace(/\\/index\\.html$/,'/');if(p.charAt(0)!=='/')p='/'+p;return p||'/'}
function go(){if(navigator.doNotTrack==='1')return;var p=path(),s=window.sessionStorage,k='rkv:'+p;if(s.getItem(k))return;s.setItem(k,'1');hit(p,0,'')}
addEventListener('load',function(){setTimeout(go,2500)})}catch(e){}})();
</script>`;

const SHARE_WA = '<script src="https://ramadankarym.github.io/share-wa.js?v=2" defer></script>';
// مدفع السكرول: نفس السطر اللي wire.py بيحطه، وإلا توليد الخريطة بيشيله والحارس بيفشل.
// المسار من depth الصفحة: /sitemap/ واحد لفوق، و/en/sitemap/ اتنين.
const CANNON_FX = (pre) => `<script src="${pre}cannon-fx.js" defer></script>`;

function sectionHtml(s) {
  const items = s.items.slice().sort((a, b) => a.href.localeCompare(b.href, 'en'));
  return `<section class="card" id="${s.id}">
<h2>${esc(s.h)}<span class="count">${s.count}</span></h2>
${s.note ? `<p class="snote">${esc(s.note)}</p>` : ''}
<ul class="list">
${items.map((e) => `<li><a href="${esc(e.href)}">${esc(e.label)}</a></li>`).join('\n')}
</ul>
</section>`;
}

function build({ lang, sections, title, desc, h1, lead, extraLinks, jumpLabel, totalLabel, dir }) {
  const isAr = lang === 'ar';
  /* ملفات التصميم نسبية: الصفحة بتتشال من /sitemap/ أو /en/sitemap/، والمعاينة
     (raw.githack على نفس المسار) بتلاقيها كده. لينكات الصفحات مطلقة على الموقع. */
  const pre = dir.split('/').length > 2 ? '../../' : '../';
  for (const s of sections) s.count = isAr ? arNum(s.items.length) : String(s.items.length);
  const total = sections.reduce((n, s) => n + s.items.length, 0);
  const totalText = isAr ? arNum(total) : String(total);
  const jump = sections.map((s) => `<a href="#${s.id}">${esc(s.h)}</a>`).join(' ');
  const ld = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'CollectionPage',
    url: isAr ? `${SITE}/sitemap/` : `${SITE}/en/sitemap/`,
    name: title, inLanguage: lang, isPartOf: { '@type': 'WebSite', url: `${SITE}/`, name: isAr ? 'رمضان كريم' : 'Ramadan Kareem' },
  });
  const ldCrumb = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: isAr ? 'رمضان كريم' : 'Ramadan Kareem', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: isAr ? 'خريطة الموقع' : 'Site map', item: isAr ? `${SITE}/sitemap/` : `${SITE}/en/sitemap/` },
    ],
  });
  return `<!doctype html>
<html lang="${lang}" dir="${isAr ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
${GTAG}
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="${isAr ? 'ar_EG' : 'en_US'}">
<meta property="og:site_name" content="${isAr ? 'رمضان كريم' : 'Ramadan Kareem'}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${isAr ? `${SITE}/sitemap/` : `${SITE}/en/sitemap/`}">
<meta property="og:image" content="${SITE}/social-card-v2.png">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${SITE}/social-card-v2.png">
<link rel="canonical" href="${isAr ? `${SITE}/sitemap/` : `${SITE}/en/sitemap/`}">
<link rel="alternate" hreflang="ar" href="${SITE}/sitemap/">
<link rel="alternate" hreflang="en" href="${SITE}/en/sitemap/">
<link rel="icon" type="image/png" sizes="32x32" href="${pre}icon-logo-32.png">
<link rel="stylesheet" href="${pre}fonts.css?v=2">
<style>
${CSS}
</style>
<script type="application/ld+json">${ldCrumb}</script>
<script type="application/ld+json">${ld}</script>
${isAr ? `<script src="${pre}clarity.js?v=1" defer></script>\n` : ''}</head>
<body>
${RK_HOME(pre)}
<main>
<div class="head">
<img class="logo" src="${pre}logo-256.webp" width="88" height="88" alt="${isAr ? 'شعار رمضان كريم' : 'Ramadan Kareem logo'}">
<h1>${esc(h1)}</h1>
<p class="lead">${esc(lead)}</p>
</div>
<nav class="jump" aria-label="${esc(jumpLabel)}">${jump}</nav>
${sections.map(sectionHtml).join('\n')}
<p class="note">${totalLabel.replace('{n}', totalText)}</p>
${extraLinks || ''}
</main>
${GOAT}
${SHARE_WA}
${CANNON_FX(pre)}
</body>
</html>
`;
}

const arPage = build({
  lang: 'ar',
  dir: 'sitemap/index.html',
  sections: ar.sections,
  title: 'خريطة الموقع: كل صفحات رمضان كريم | رمضان كريم',
  desc: 'خريطة الموقع: كل صفحات «رمضان كريم» في صفحة واحدة — العدّاد، والإمساكية والمحافظات، و٦٠ يوم لرمضان، والمصحف، والأذكار، والأدوات، والنسخة الإنجليزية.',
  h1: 'خريطة الموقع',
  lead: 'كل صفحات الموقع في مكان واحد: العدّاد ومواعيد رمضان، والإمساكية والمحافظات، و٦٠ يوم لرمضان، والأدوات، والمصحف، والأذكار، والنسخة الإنجليزية.',
  jumpLabel: 'أقسام الصفحة',
  totalLabel: 'المجموع: {n} صفحة في الموقع.',
  extraLinks: '<p class="links"><a href="https://ramadankarym.github.io/">الرئيسية</a> &middot; <a href="https://ramadankarym.github.io/en/sitemap/">Site map in English</a></p>',
});

const enPage = build({
  lang: 'en',
  dir: 'en/sitemap/index.html',
  sections: en.sections,
  title: 'Site map: every page on Ramadan Kareem | Ramadan Kareem',
  desc: 'Site map: every page of Ramadan Kareem in one place — the countdown, the imsakiyya for every governorate, 60 Days to Ramadan, the Quran, tools and the project pages.',
  h1: 'Site map',
  lead: 'Every English page on the site in one place: the countdown and Ramadan dates, the imsakiyya and its governorates, 60 Days to Ramadan, tools, the Quran, and the project pages.',
  jumpLabel: 'Sections',
  totalLabel: 'Total: {n} English pages.',
  extraLinks: '<p class="links"><a href="https://ramadankarym.github.io/sitemap/">خريطة الموقع بالعربي (كل الصفحات)</a> &middot; <a href="https://ramadankarym.github.io/en/">Home</a></p>',
});

const targets = [
  { file: 'sitemap/index.html', body: arPage },
  { file: 'en/sitemap/index.html', body: enPage },
];

/* ---------- تحقّق: كل لينك في الـsitemap لازم يكون في الصفحة ---------- */
const problems = [];
for (const e of ar.rest) problems.push(`صفحة في الـsitemap ومش في أي قسم (العربي): ${e.rel}`);
for (const e of en.rest.filter((x) => x.rel.startsWith('en/'))) problems.push(`صفحة إنجليزية في الـsitemap ومش في أي قسم: ${e.rel}`);
const arLinks = new Set([...arPage.matchAll(/<a href="([^"]+)"/g)].map((m) => m[1].split('#')[0]));
for (const e of entries) if (!arLinks.has(e.href)) problems.push(`لينك ناقص من خريطة HTML: ${e.href}`);
if (problems.length) {
  console.error('✗ خريطة الموقع ناقصة:');
  for (const p of problems.slice(0, 20)) console.error('    ' + p);
  if (problems.length > 20) console.error(`    … و${problems.length - 20} كمان`);
  process.exit(1);
}

let changed = 0;
for (const t of targets) {
  const abs = path.join(ROOT, t.file);
  const cur = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null;
  if (cur === t.body) continue;
  changed++;
  if (!CHECK) {
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, t.body);
  }
}

const total = ar.sections.reduce((n, s) => n + s.items.length, 0);
if (CHECK) {
  if (changed) { console.log(`✗ خريطة HTML مش متزامنة مع sitemap.xml — ${changed} صفحة محتاجة توليد. شغّل node tools/sitemap/html.mjs`); process.exit(1); }
  console.log(`✓ خريطة HTML متزامنة: ${total} لينك في sitemap/index.html · ${en.sections.reduce((n, s) => n + s.items.length, 0)} في en/sitemap/index.html`);
} else {
  console.log(`خريطة HTML: ${total} لينك عربي · ${en.sections.reduce((n, s) => n + s.items.length, 0)} إنجليزي · اتكتب ${changed} ملف`);
}
