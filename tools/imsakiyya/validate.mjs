import path from 'node:path';
import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url));
const ROOT=process.env.SITE_ROOT||process.cwd();
import fs from 'node:fs';
const OUT=path.join(ROOT,'imsakiyya');
const govs=JSON.parse(fs.readFileSync(path.join(HERE,'governorates.json'),'utf8'));
const AR='٠١٢٣٤٥٦٧٨٩';
const num=s=>+String(s).replace(/[٠-٩]/g,d=>AR.indexOf(d));
function mins(t){const m=t.match(/([٠-٩]+):([٠-٩]+)\s*([صم])/);if(!m)return null;let h=num(m[1])%12;if(m[3]==='م')h+=12;return h*60+num(m[2]);}
let fails=0;
for(const g of govs){
  const p=`${OUT}/${g.slug}/index.html`;
  const s=fs.readFileSync(p,'utf8');
  const rows=[...s.matchAll(/<tr[^>]*data-iso="([^"]+)"[^>]*>([\s\S]*?)<\/tr>/g)];
  const problems=[];
  if(s.includes('{{')) problems.push('unfilled token');
  if(rows.length!==30) problems.push('rows='+rows.length);
  const isos=rows.map(r=>r[1]);
  for(let i=1;i<isos.length;i++){
    const d=(Date.parse(isos[i])-Date.parse(isos[i-1]))/864e5;
    if(d!==1) problems.push('gap at '+isos[i]);
  }
  let prevMagh=null, prevFajr=null;
  for(const r of rows){
    const cells=[...r[2].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c=>c[1].replace(/<[^>]+>/g,' ').trim());
    const im=mins(cells[1]), fa=mins(cells[2]), mg=mins(cells[6]);
    if(im==null||fa==null||mg==null){ problems.push('parse '+r[1]); continue; }
    let d=fa-im; if(d<0)d+=1440;
    if(d!==20) problems.push('imsak offset '+d+' on '+r[1]);
    if(mg<=fa) problems.push('maghrib before fajr '+r[1]);
    const fp=cells[8]&&cells[8].match(/([٠-٩]+):([٠-٩]+)/);
    if(!fp) problems.push('no fasting length '+r[1]);
    else { const got=num(fp[1])*60+num(fp[2]), want=(mg-im+1440)%1440; if(got!==want) problems.push('fasting '+got+' vs '+want+' on '+r[1]); }
    if(prevFajr!=null && (fa-prevFajr+1440)%1440>5 && (prevFajr-fa+1440)%1440>5) problems.push('fajr jump '+r[1]);
    prevFajr=fa;
  }
  if(problems.length){ fails++; console.log('FAIL',g.slug,problems.slice(0,4).join('; ')); }
}
console.log(fails? `${fails} pages with problems` : 'all 27 pages pass: 30 continuous days, imsak = fajr - 20, iftar after fajr, fasting length = iftar - imsak, no day-to-day jumps > 5 min');
// hub checks
const hub=fs.readFileSync(`${OUT}/index.html`,'utf8');
console.log('hub: noindex removed =', !hub.includes('noindex'), '| grid links =', (hub.match(/govgrid[\s\S]*?<\/div>/)?.[0].match(/href="\.\//g)||[]).length, '| imsak 20 =', hub.includes('-20*6e4'));
