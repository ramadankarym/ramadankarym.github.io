import path from 'node:path';
import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url));
const ROOT=process.env.SITE_ROOT||process.cwd();
import fs from 'node:fs';
import vm from 'node:vm';

const ctx={window:{},Intl,Date,Math};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT,'prayer-times.js'),'utf8'),ctx);
const P=ctx.window.PrayerTimes;

const govs=JSON.parse(fs.readFileSync(path.join(HERE,'governorates.json'),'utf8'));
const TZ='Africa/Cairo';

function hm(d){const p=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(d);
  let h=0,m=0;for(const x of p){if(x.type==='hour')h=(+x.value)%24;else if(x.type==='minute')m=+x.value;}return h*60+m;}
const norm=s=>s.replace(/[ـ\s\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
  .replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/^6اكتوبر$/,'6اكتوبر').toLowerCase();

function parseTimes(cells){
  // cells: fajr, sunrise, dhuhr, asr, maghrib, isha as "5:11 ص" or "5:0 م"
  return cells.map(t=>{
    const m=t.match(/(\d{1,2}):(\d{1,2})\s*([صم])/);
    if(!m) return null;
    let h=+m[1]%12, mi=+m[2];
    if(m[3]==='م') h+=12;
    return h*60+mi;
  });
}

const html=await (await fetch('https://www.esa.gov.eg/praytimes.aspx')).text();
const rows=[...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(m=>[...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(c=>c[1].replace(/<[^>]+>/g,'').trim()));
const esa={};
for(const r of rows){
  if(r.length<9) continue;
  const name=norm(r[0]);
  if(!/\d{4}-\d{2}-\d{2}/.test(r[1])) continue;
  const t=parseTimes(r.slice(3,9));
  if(t.some(v=>v==null)) continue;
  esa[name]={city:r[0],date:r[1],times:t};
}
console.log('ESA rows parsed:',Object.keys(esa).length);

const today=new Date(Date.UTC(new Date().getUTCFullYear(),new Date().getUTCMonth(),new Date().getUTCDate(),10));
const out=[];
for(const g of govs){
  const v=g.verifyCity||{city:g.city,lat:g.lat,lon:g.lon,esaName:g.esaCity};
  const t=P.times(today,TZ,v.lat,v.lon,'egypt',false);
  const ours=[t.fajr,t.sunrise,t.dhuhr,t.asr,t.maghrib,t.isha].map(hm);
  const key=g.esaCity?norm(g.esaCity):(g.verifyCity?norm(g.verifyCity.esaName):null);
  const row=key?esa[key]:null;
  if(!row){ out.push({slug:g.slug,city:v.city,status:'unpublished',diffs:null,reason:key?'not in ESA daily table':'no ESA city'}); continue; }
  const diffs=ours.map((o,i)=>o-row.times[i]);
  const max=Math.max(...diffs.map(Math.abs));
  out.push({slug:g.slug,city:v.city,esaCity:row.city,status:max<=1?'matched':'differs',maxDiff:max,diffs});
}
fs.writeFileSync(path.join(HERE,'checks.json'),JSON.stringify(out,null,1));
for(const o of out) console.log([o.slug,o.city,o.status,o.maxDiff??'-',(o.diffs||[]).join(',')].join(' | '));
const bad=out.filter(o=>o.status==='differs');
console.log('\nmatched:',out.filter(o=>o.status==='matched').length,'differs:',bad.length,'unpublished:',out.filter(o=>o.status==='unpublished').length);
