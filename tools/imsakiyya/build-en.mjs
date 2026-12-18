import path from 'node:path';
import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url));
const ROOT=process.env.SITE_ROOT||process.cwd();
import fs from 'node:fs';
import vm from 'node:vm';
import {icsFor} from './ics.mjs';
const ctx={window:{},Intl,Date,Math};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT,'prayer-times.js'),'utf8'),ctx);
const P=ctx.window.PrayerTimes;
const TZ='Africa/Cairo';
const START=Date.UTC(2027,1,8);
const RAMADAN_DAYS=30;
const IMSAK_OFFSET_MIN=20;
const govs=JSON.parse(fs.readFileSync(path.join(HERE,'governorates.json'),'utf8'));
const interp=JSON.parse(fs.readFileSync(path.join(HERE,'interp.json'),'utf8'));
const interpBy=Object.fromEntries((interp.results||[]).map(r=>[r.slug,r]));
const tpl=fs.readFileSync(path.join(HERE,'en-template.html'),'utf8');
const OUT=path.join(ROOT,'en','imsakiyya');

const EN={cairo:'Cairo',alexandria:'Alexandria',portsaid:'Port Said',suez:'Suez',damietta:'Damietta',dakahlia:'Dakahlia',sharqia:'Sharqia',qalyubia:'Qalyubia',kafrelsheikh:'Kafr El-Sheikh',gharbia:'Gharbia',menoufia:'Menoufia',beheira:'Beheira',ismailia:'Ismailia',giza:'Giza',benisuef:'Beni Suef',fayoum:'Fayoum',minya:'Minya',asyut:'Asyut',sohag:'Sohag',qena:'Qena',luxor:'Luxor',aswan:'Aswan',redsea:'Red Sea',newvalley:'New Valley',matrouh:'Matrouh',northsinai:'North Sinai',southsinai:'South Sinai'};
const CITY={cairo:'Cairo',alexandria:'Alexandria',portsaid:'Port Said',suez:'Suez',damietta:'Damietta',dakahlia:'Mansoura',sharqia:'Zagazig',qalyubia:'Banha',kafrelsheikh:'Kafr El-Sheikh',gharbia:'Tanta',menoufia:'Shebin El-Kom',beheira:'Damanhur',ismailia:'Ismailia',giza:'Giza',benisuef:'Beni Suef',fayoum:'Fayoum',minya:'Minya',asyut:'Asyut',sohag:'Sohag',qena:'Qena',luxor:'Luxor',aswan:'Aswan',redsea:'Hurghada',newvalley:'Kharga',matrouh:'Marsa Matruh',northsinai:'Arish',southsinai:'Sharm El-Sheikh'};

function hm(d){const p=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(d);
  let h=0,m=0;for(const x of p){if(x.type==='hour')h=(+x.value)%24;else if(x.type==='minute')m=+x.value;}return [h,m];}
function t12([h,m]){const pm=h>=12;let hh=h%12;if(hh===0)hh=12;return hh+':'+String(m).padStart(2,'0')+' '+(pm?'PM':'AM');}
function fastLen(a,b){let d=b-a;if(d<0)d+=1440;return Math.floor(d/60)+':'+String(d%60).padStart(2,'0');}

function daysFor(g,days){
  const out=[];
  for(let i=0;i<days;i++){
    const dayMs=START+i*864e5, noon=new Date(dayMs+12*36e5);
    const t=P.times(noon,TZ,g.lat,g.lon,'egypt',false);
    const fajr=hm(t.fajr), magh=hm(t.maghrib);
    let im=fajr[0]*60+fajr[1]-IMSakOFF(); if(im<0)im+=1440;
    out.push({i:i+1,iso:new Date(dayMs).toISOString().slice(0,10),
      weekday:new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',weekday:'long'}).format(noon),
      date:new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',day:'numeric',month:'long'}).format(noon),
      imsak:[Math.floor(im/60)%24,im%60], fajr, maghrib:magh,
      sunrise:hm(t.sunrise),dhuhr:hm(t.dhuhr),asr:hm(t.asr),isha:hm(t.isha),
      friday:new Date(dayMs).getUTCDay()===5});
  }
  return out;
}
function IMSakOFF(){return IMSAK_OFFSET_MIN;}
function rowHtml(r){
  const cls=r.friday?'friday':'';
  const fastT=fastLen(r.fajr[0]*60+r.fajr[1], r.maghrib[0]*60+r.maghrib[1]);
  return `<tr class="${cls}" data-iso="${r.iso}" data-day="${r.i}"><td class="d">${r.i} Ramadan<small>${r.weekday} ${r.date}</small></td>`
    +`<td data-l="Imsak">${t12(r.imsak)}<span class="opt">precaution</span></td>`
    +`<td class="i" data-l="Fajr">${t12(r.fajr)}</td>`
    +`<td data-l="Sunrise">${t12(r.sunrise)}</td>`
    +`<td data-l="Dhuhr">${t12(r.dhuhr)}</td>`
    +`<td data-l="Asr">${t12(r.asr)}</td>`
    +`<td class="i" data-l="Iftar (Maghrib)">${t12(r.maghrib)}</td>`
    +`<td data-l="Isha">${t12(r.isha)}</td>`
    +`<td class="f" data-l="Fasting hours">${fastT}</td></tr>`;
}
const chips=(slug)=>govs.map(g=>`<a href="/en/imsakiyya/${g.slug}/"${g.slug===slug?' aria-current="page"':''}>${EN[g.slug]}</a>`).join('');

function accuracyNote(g){
  const cross=()=>{
    const r=interpBy[g.slug]; if(!r) return '';
    const m=Math.round(r.maxAbs*10)/10;
    if(m<=1.5) return `<p>Cross-checked two ways: a direct computation for ${CITY[g.slug]}, and an estimate from the nearest governorates whose times the Authority publishes. The two agree within ${m<=0.6?'half a minute':'about a minute'}.</p>`;
    return `<p>Computed for ${CITY[g.slug]}; an estimate from the neighbouring governorates differs by about ${Math.round(m)} minutes, so treat these as approximate.</p>`;
  };
  if(g.slug==='giza') return '<p>The Authority publishes times for <b>6 October</b> in Giza; Giza\'s own times here are computed the same way.</p>'+cross();
  if(g.slug==='menoufia') return '<p>The Authority publishes times for <b>Menouf</b> in Menoufia; Shebin El-Kom\'s times here are computed the same way.</p>'+cross();
  if(g.slug==='qalyubia') return '<p>Banha is not among the cities the Authority publishes for, so the times here are computed the same way it computes.</p>'+cross();
  if(g.slug==='newvalley') return '<p>Computed for Kharga; the Authority\'s published Kharga row differs from it by two minutes.</p>';
  return '';
}

// JSON-LD for each governorate page: the page itself plus its breadcrumb. Nothing that is not on the page.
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
  const days=daysFor(g,RAMADAN_DAYS);
  const rows=days.map(r=>rowHtml(r)).join('\n');
  const page=tpl
    .replaceAll('{{TITLE}}',`Ramadan 2027 Imsakiyya in ${EN[g.slug]}: Imsak and Iftar Times`)
    .replaceAll('{{TODAYLINE}}',`Prayer times in ${EN[g.slug]} today`)
    .replaceAll('{{JSONLD}}',JSON.stringify(jsonLd({
      url:`https://ramadankarym.github.io/en/imsakiyya/${g.slug}/`,
      title:`Ramadan 2027 Imsakiyya in ${EN[g.slug]}: Imsak and Iftar Times`,
      desc:`Ramadan 2027 imsakiyya for ${EN[g.slug]} (Ramadan 1448 AH): imsak and iftar times, fajr and maghrib for every day in ${CITY[g.slug]}.`,
      lang:'en', pageName:`Ramadan 2027 imsakiyya in ${EN[g.slug]}`,
      crumbs:[['Ramadan Kareem','https://ramadankarym.github.io/en/'],['Ramadan 1448 imsakiyya','https://ramadankarym.github.io/en/imsakiyya/'],['Imsakiyya '+EN[g.slug],`https://ramadankarym.github.io/en/imsakiyya/${g.slug}/`]]
    })))
    .replaceAll('{{DESC}}',`Ramadan 2027 imsakiyya for ${EN[g.slug]} (Ramadan 1448 AH): imsak and iftar times, fajr and maghrib for every day in ${CITY[g.slug]}, Egyptian General Survey Authority method, with a printable sheet and a card you can download.`)
    .replaceAll('{{CANONICAL}}',`https://ramadankarym.github.io/en/imsakiyya/${g.slug}/`)
    .replaceAll('{{ALT_AR}}',`https://ramadankarym.github.io/imsakiyya/${g.slug}/`)
    .replaceAll('{{H1}}',`Ramadan 1448 Imsakiyya in ${EN[g.slug]}`)
    .replaceAll('{{WHERE}}',(CITY[g.slug]===EN[g.slug]?`${EN[g.slug]} Governorate`:`${CITY[g.slug]} · ${EN[g.slug]} Governorate`)+` · ${RAMADAN_DAYS} days`)
    .replaceAll('{{CITYLINE}}',(EN[g.slug]===CITY[g.slug]?CITY[g.slug]:`${CITY[g.slug]} · ${EN[g.slug]}`)+' · Egyptian General Survey Authority method')
    .replaceAll('{{STARTNOTE}}','The first day of Ramadan 1448 in Egypt is expected to be Monday 8 February 2027, pending Dar al-Ifta\'s moon-sighting announcement. Day 30 applies only if Ramadan lasts 30 days.')
    .replaceAll('{{ROWS}}',rows)
    .replaceAll('{{ACCURACY}}',accuracyNote(g))
    .replaceAll('{{CHIPS}}',`<nav class="govs noprint" aria-label="Other governorates"><h2>Other governorates</h2><div class="chips">${chips(g.slug)}</div></nav>`)
    .replaceAll('{{GOV}}',EN[g.slug]===CITY[g.slug]?CITY[g.slug]:`${EN[g.slug]} · ${CITY[g.slug]}`)
    .replaceAll('{{DAYS}}',String(RAMADAN_DAYS))
    .replaceAll('{{YEAR}}','2027')
    .replaceAll('{{SLUG}}',g.slug);
  const dir=`${OUT}/${g.slug}`; fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(`${dir}/index.html`,page);
  fs.writeFileSync(`${dir}/ramadan-1448.ics`,icsFor({...g,gov:EN[g.slug]||g.gov,city:CITY[g.slug]||g.city},days,'en'));
  manifest.push({slug:g.slug});
}
console.log('EN pages:',manifest.length);
