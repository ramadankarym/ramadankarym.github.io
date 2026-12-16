import path from 'node:path';
import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url));
const ROOT=process.env.SITE_ROOT||process.cwd();
import fs from 'node:fs';
const govs=JSON.parse(fs.readFileSync(path.join(HERE,'governorates.json'),'utf8'));
function mins(t){const m=t.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/);if(!m)return null;let h=+m[1]%12;if(m[3]==='PM')h+=12;return h*60+ +m[2];}
let fails=0;
for(const g of govs){
  const s=fs.readFileSync(path.join(ROOT,'en','imsakiyya',g.slug,'index.html'),'utf8');
  const rows=[...s.matchAll(/<tr[^>]*data-iso="([^"]+)"[^>]*>([\s\S]*?)<\/tr>/g)];
  const problems=[];
  if(s.includes('{{')) problems.push('unfilled token');
  if(rows.length!==30) problems.push('rows='+rows.length);
  for(const r of rows){
    const cells=[...r[2].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c=>c[1].replace(/<[^>]+>/g,' ').trim());
    const im=mins(cells[1]), fa=mins(cells[2]), mg=mins(cells[6]);
    if(im==null||fa==null||mg==null){problems.push('parse '+r[1]);continue;}
    let d=fa-im; if(d<0)d+=1440;
    if(d!==20) problems.push('imsak '+d+' '+r[1]);
    if(mg<=fa) problems.push('maghrib '+r[1]);
    const fp=cells[8]&&cells[8].match(/(\d{1,2}):(\d{2})/);
    if(!fp) problems.push('no fasting length '+r[1]);
    else { const got=(+fp[1])*60+ +fp[2], want=(mg-im+1440)%1440; if(got!==want) problems.push('fasting '+got+' vs '+want+' on '+r[1]); }
  }
  if(!s.includes('lang="en"')||!s.includes('dir="ltr"')) problems.push('direction');
  if(problems.length){fails++;console.log('FAIL',g.slug,problems.slice(0,3).join('; '));}
}
console.log(fails?`${fails} EN pages with problems`:'all 27 EN pages pass: 30 rows, imsak = fajr - 20, fasting length = iftar - imsak, ltr');
const hub=fs.readFileSync(path.join(ROOT,'en','imsakiyya','index.html'),'utf8');
console.log('EN hub cards:',(hub.match(/href="\.\//g)||[]).length);
