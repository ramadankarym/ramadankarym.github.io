import path from 'node:path';
import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url));
const ROOT=process.env.SITE_ROOT||process.cwd();
import fs from 'node:fs';
import vm from 'node:vm';

const ctx={window:{},Intl,Date,Math};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT,'prayer-times.js'),'utf8'),ctx);
const P=ctx.window.PrayerTimes;

const TZ='Africa/Cairo';
const START=Date.UTC(2027,1,8);   // 1 Ramadan 1448 (expected, Egypt)
const RAMADAN_DAYS=30;   // 29 or 30: set after the sighting; the table is cut to this length
const IMSAK_OFFSET_MIN=20;        // official ESA imsakiyya convention

const govs=JSON.parse(fs.readFileSync(path.join(HERE,'governorates.json'),'utf8'));
const checks=JSON.parse(fs.readFileSync(path.join(HERE,'checks.json'),'utf8'));
const interp=JSON.parse(fs.readFileSync(path.join(HERE,'interp.json'),'utf8'));
const interpBy=Object.fromEntries((interp.results||[]).map(r=>[r.slug,r]));
const tpl=fs.readFileSync(path.join(HERE,'template.html'),'utf8');
const OUT=path.join(ROOT,'imsakiyya');

const AR='٠١٢٣٤٥٦٧٨٩';
const ar=n=>String(n).replace(/\d/g,d=>AR[+d]);
const arPad=n=>ar(String(n).padStart(2,'0'));
function hm(d){const p=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(d);
  let h=0,m=0;for(const x of p){if(x.type==='hour')h=(+x.value)%24;else if(x.type==='minute')m=+x.value;}return [h,m];}
function t12(h,m){const pm=h>=12;let hh=h%12;if(hh===0)hh=12;return ar(hh)+':'+arPad(m)+' '+(pm?'م':'ص');}
function fastLen(a,b){let d=b-a;if(d<0)d+=1440;return ar(Math.floor(d/60))+':'+arPad(d%60);}

function daysFor(g){
  const out=[];
  for(let i=0;i<RAMADAN_DAYS;i++){
    const dayMs=START+i*864e5, noon=new Date(dayMs+12*36e5);
    const t=P.times(noon,TZ,g.lat,g.lon,'egypt',false);
    const [fh,fm]=hm(t.fajr),[mh,mm]=hm(t.maghrib);
    out.push({i:i+1,iso:new Date(dayMs).toISOString().slice(0,10),
      weekday:new Intl.DateTimeFormat('ar-EG',{timeZone:'UTC',weekday:'long'}).format(noon),
      date:new Intl.DateTimeFormat('ar-EG',{timeZone:'UTC',day:'numeric',month:'long'}).format(noon),
      fajr:[fh,fm],maghrib:[mh,mm],
      sunrise:hm(t.sunrise),dhuhr:hm(t.dhuhr),asr:hm(t.asr),isha:hm(t.isha),
      friday:new Date(dayMs).getUTCDay()===5});
  }
  return out;
}
function IMSakOFF(){return IMSAK_OFFSET_MIN;}

function rowHtml(r,noFast){
  let im=r.fajr[0]*60+r.fajr[1]-IMSakOFF(); if(im<0)im+=1440;
  const imsakT=t12(Math.floor(im/60)%24,im%60);
  let fj=r.fajr[0]*60+r.fajr[1];
  let fast= (r.maghrib[0]*60+r.maghrib[1]) - fj; if(fast<0) fast+=1440;
  const fastT=ar(Math.floor(fast/60))+':'+arPad(fast%60);
  const fastCell= noFast ? '' : `<td class="f" data-l="ساعات الصوم">${fastT}</td>`;
  const fajrT=t12(r.fajr[0],r.fajr[1]), maghT=t12(r.maghrib[0],r.maghrib[1]);
  const cls=[r.friday?'friday':''].filter(Boolean).join(' ');
  return `<tr class="${cls}" data-iso="${r.iso}" data-day="${r.i}"><td class="d">${ar(r.i)} رمضان<small>${r.weekday} ${r.date}</small></td>`
    +`<td data-l="الإمساك">${imsakT}<span class="opt">احتياطي</span></td>`
    +`<td class="i" data-l="الفجر">${fajrT}</td>`
    +`<td data-l="الشروق">${t12(...r.sunrise)}</td>`
    +`<td data-l="الظهر">${t12(...r.dhuhr)}</td>`
    +`<td data-l="العصر">${t12(...r.asr)}</td>`
    +`<td class="i" data-l="الإفطار (المغرب)">${maghT}</td>`
    +`<td data-l="العشاء">${t12(...r.isha)}</td>`
    +fastCell+`</tr>`;
}

const chips=(slug)=>govs.map(g=>`<a href="/imsakiyya/${g.slug}/"${g.slug===slug?' aria-current="page"':''}>${g.gov}</a>`).join('');

function crossCheckNote(g){
  const r=interpBy[g.slug];
  if(!r) return '';
  const m=Math.round(r.maxAbs*10)/10;
  const word = m<=0.6 ? 'نص دقيقة' : m<=1.4 ? 'دقيقة' : ar(Math.round(m))+' دقايق';
  if(m<=1.5) return `<p>اتأكدنا من مواقيت ${g.city} بطريقتين: حساب مباشر بإحداثيات المدينة، وتقدير من مواقيت المحافظات المجاورة اللي الهيئة بتنشر لها جدول، والفرق بينهم ${word}.</p>`;
  return `<p>المواقيت دي محسوبة بإحداثيات ${g.city}، والتقدير من المحافظات المجاورة بيختلف عنها بـ ${word}، فخدها كتقدير مش رقم أكيد.</p>`;
}
function accuracyNote(g){
  if(g.slug==='giza') return '<p>الهيئة المصرية للمساحة بتنشر مواقيت <b>٦ أكتوبر</b> في الجيزة، ومواقيت الجيزة هنا محسوبة بنفس طريقتها.</p>'+crossCheckNote(g);
  if(g.slug==='menoufia') return '<p>الهيئة المصرية للمساحة بتنشر مواقيت <b>منوف</b> في المنوفية، ومواقيت شبين الكوم هنا محسوبة بنفس طريقتها.</p>'+crossCheckNote(g);
  if(g.slug==='qalyubia') return '<p>بنها مش ضمن المدن اللي الهيئة بتنشر لها جدول، فالمواقيت هنا محسوبة بنفس طريقة الهيئة.</p>'+crossCheckNote(g);
  if(g.slug==='newvalley') return '<p>المواقيت هنا محسوبة بإحداثيات الخارجة، وجدول الهيئة المنشور للخارجة بيختلف عنها بدقيقتين.</p>';
  return '';
}

// JSON-LD مناسب لكل صفحة محافظة: الصفحة نفسها + مسار التصفح. مفيش أي بيانات مش ظاهرة على الصفحة.
function jsonLd(o){
  return {'@context':'https://schema.org','@graph':[
    {'@type':'WebPage','@id':o.url+'#page','url':o.url,'name':o.title,'description':o.desc,'inLanguage':o.lang,
     'isPartOf':{'@id':'https://ramadankarym.github.io/#website'},
     'about':{'@type':'Thing','name':o.pageName},
     'primaryImageOfPage':{'@id':'https://ramadankarym.github.io/#social-card'},
     'dateModified':'2026-12-17'},
    {'@type':'BreadcrumbList','itemListElement':o.crumbs.map((c,i)=>({'@type':'ListItem','position':i+1,'name':c[0],'item':c[1]}))}
  ]};
}
const manifest=[];
for(const g of govs){
  const days=daysFor(g);
  const rows=days.map(r=>rowHtml(r)).join('\n');
  const page=tpl
    .replaceAll('{{TITLE}}',`امساكية رمضان ٢٠٢٧ في ${g.gov}: مواعيد الإمساك والإفطار`)
    .replaceAll('{{DESC}}',`امساكية رمضان ٢٠٢٧ في ${g.gov} (رمضان ١٤٤٨ هـ): مواعيد الإمساك والإفطار والفجر والمغرب لكل يوم في ${g.city}، بطريقة الهيئة المصرية العامة للمساحة، مع جدول للطباعة وكارت تحمله معاك.`)
    .replaceAll('{{TODAYLINE}}',`مواقيت الصلاة في ${g.gov} اليوم`)
    .replaceAll('{{JSONLD}}',JSON.stringify(jsonLd({
      url:`https://ramadankarym.github.io/imsakiyya/${g.slug}/`,
      title:`امساكية رمضان ٢٠٢٧ في ${g.gov}: مواعيد الإمساك والإفطار`,
      desc:`امساكية رمضان ٢٠٢٧ في ${g.gov} (رمضان ١٤٤٨ هـ): مواعيد الإمساك والإفطار والفجر والمغرب لكل يوم في ${g.city}.`,
      lang:'ar', pageName:`امساكية رمضان ٢٠٢٧ في ${g.gov}`,
      crumbs:[['رمضان كريم','https://ramadankarym.github.io/'],['إمساكية رمضان ١٤٤٨','https://ramadankarym.github.io/imsakiyya/'],['إمساكية '+g.gov,`https://ramadankarym.github.io/imsakiyya/${g.slug}/`]]
    })))
    .replaceAll('{{CANONICAL}}',`https://ramadankarym.github.io/imsakiyya/${g.slug}/`)
    .replaceAll('{{H1}}',`إمساكية رمضان ١٤٤٨ في ${g.gov}`)
    .replaceAll('{{WHERE}}',(g.city===g.gov?`محافظة ${g.gov}`:`${g.city} · محافظة ${g.gov}`)+' · '+ar(RAMADAN_DAYS)+' يوم')
    .replaceAll('{{CITYLINE}}',(g.city===g.gov?g.city:`${g.city} · محافظة ${g.gov}`)+' · بطريقة الهيئة المصرية للمساحة')
    .replaceAll('{{STARTNOTE}}',`أول رمضان ١٤٤٨ في مصر متوقّع يوم الاثنين ٨ فبراير ٢٠٢٧، لحد إعلان دار الإفتاء بعد رؤية الهلال. يوم ٣٠ رمضان في الجدول احتياطي لو الشهر كمل ٣٠ يوم.`)
    .replaceAll('{{ROWS}}',rows)
    .replaceAll('{{ACCURACY}}',accuracyNote(g))
    .replaceAll('{{CHIPS}}',`<nav class="govs noprint" aria-label="محافظات تانية"><h2>إمساكية محافظات تانية</h2><div class="chips">${chips(g.slug)}</div></nav>`)
    .replaceAll('{{GOV}}',(g.city===g.gov?g.city:`محافظة ${g.gov} · ${g.city}`))
    .replaceAll('{{DAYS}}',ar(RAMADAN_DAYS))
    .replaceAll('{{YEAR}}','٢٠٢٧')
    .replaceAll('{{SLUG}}',g.slug);
  const dir=`${OUT}/${g.slug}`;
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(`${dir}/index.html`,page);
  const first=days[0];
  manifest.push({slug:g.slug,gov:g.gov,city:g.city,firstDay:{imsak:rowImsak(first),fajr:t12(...first.fajr),iftar:t12(...first.maghrib)}});
}
function rowImsak(r){let im=r.fajr[0]*60+r.fajr[1]-IMSakOFF();if(im<0)im+=1440;return t12(Math.floor(im/60)%24,im%60);}

/* ---------- hub: the existing imsakiyya page + a governorate grid ---------- */
let hub=fs.readFileSync(path.join(ROOT,'imsakiyya','index.html'),'utf8');
hub=hub.replace('<meta name="robots" content="noindex,nofollow">','<meta name="robots" content="index,follow">');
hub=hub.replace('<title>إمساكية رمضان ١٤٤٨ (٢٠٢٧) | مواقيت الإمساك والفجر والمغرب | رمضان كريم</title>',
  '<title>إمساكية رمضان ١٤٤٨ (٢٠٢٧) لكل محافظات مصر | رمضان كريم</title>');
hub=hub.replace(/<meta name="description" content="[^"]*">/,
  '<meta name="description" content="إمساكية رمضان ١٤٤٨ هـ (٢٠٢٧) لكل محافظة مصرية: مواعيد الإمساك والإفطار والفجر والمغرب لكل يوم، بطريقة الهيئة المصرية العامة للمساحة، ولأي مدينة في العالم.">');
if(!hub.includes('href="./gov.css"')){
  hub=hub.replace('<link rel="stylesheet" href="https://ramadankarym.github.io/fonts.css?v=1">',
    '<link rel="stylesheet" href="https://ramadankarym.github.io/fonts.css?v=1">\n<link rel="stylesheet" href="./gov.css">');
} else {
  // idempotent: an older run appended the link again on every rebuild
  hub=hub.replace(/(<link rel="stylesheet" href="\.\/gov\.css">\n)+/,'<link rel="stylesheet" href="./gov.css">\n');
}
// grid section after the page head
const grid=('<div class="govs noprint" style="margin-top:18px">'
  +'<h2 style="text-align:center">إمساكية محافظتك</h2>'
  +'<div class="govgrid">__GRID__</div>'
  +'<p class="hubnote">٢٧ محافظة · بطريقة الهيئة المصرية العامة للمساحة · الإمساك = الفجر ناقص ٢٠ دقيقة</p>'
  +'</div>').replace('__GRID__',govs.map(g=>`<a href="./${g.slug}/"><b>${g.gov}</b><span>${g.city}</span></a>`).join(''));
if(hub.includes('govgrid')){ console.log('hub already has the grid, leaving it as is'); }
else { const headEnd=hub.indexOf('</div>',hub.indexOf('<p class="where">')); hub=hub.slice(0,headEnd+6)+grid+hub.slice(headEnd+6); }
// imsak 10 -> 20 everywhere on the hub, and say the convention out loud
hub=hub.replaceAll('-10*6e4','-20*6e4');
hub=hub.replace('الإمساك = الفجر ناقص ١٠ دقائق','الإمساك = الفجر ناقص ٢٠ دقيقة زي إمساكية الهيئة المصرية للمساحة');
hub=hub.replace('<h1>إمساكية رمضان ١٤٤٨</h1>','<h1>إمساكية رمضان ١٤٤٨</h1>');
// static fallback rows on the hub: Cairo, same 20-minute convention (the page re-renders live anyway)
const cairo=govs.find(g=>g.slug==='cairo');
const hubRows=daysFor(cairo).map(r=>rowHtml(r,true)).join('\n');
hub=hub.replace(/(<tbody id="rows">)[\s\S]*?(<\/tbody>)/, (m,a,b)=>a+'\n'+hubRows+'\n'+b);
fs.writeFileSync(`${OUT}/index.html`,hub);

fs.writeFileSync(path.join(HERE,'manifest.json'),JSON.stringify(manifest,null,1));
console.log('pages:',manifest.length+1);
console.log('sample:',JSON.stringify(manifest[0]),JSON.stringify(manifest[26]));
console.log('hub imsak 20:',hub.includes('-20*6e4'),'| note:',hub.includes('ناقص ٢٠ دقيقة زي إمساكية'));
