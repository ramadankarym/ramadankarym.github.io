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
const govs=JSON.parse(fs.readFileSync(path.join(HERE,'governorates.json'),'utf8'));
const checks=JSON.parse(fs.readFileSync(path.join(HERE,'checks.json'),'utf8'));
const bySlug=Object.fromEntries(govs.map(g=>[g.slug,g]));
const chk=Object.fromEntries(checks.map(c=>[c.slug,c]));

function hm(d){const p=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(d);
  let h=0,m=0;for(const x of p){if(x.type==='hour')h=(+x.value)%24;else if(x.type==='minute')m=+x.value;}return h*60+m;}
const norm=s=>s.replace(/[ـ\s\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).toLowerCase();
function parseTimes(cells){return cells.map(t=>{const m=t.match(/(\d{1,2}):(\d{1,2})\s*([صم])/);if(!m)return null;let h=+m[1]%12,mi=+m[2];if(m[3]==='م')h+=12;return h*60+mi;});}

/* official ESA rows */
const html=await (await fetch('https://www.esa.gov.eg/praytimes.aspx')).text();
const rows=[...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(m=>[...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(c=>c[1].replace(/<[^>]+>/g,'').trim()));
const esa={};
for(const r of rows){
  if(r.length<9||!/\d{4}-\d{2}-\d{2}/.test(r[1])) continue;
  const t=parseTimes(r.slice(3,9)); if(t.some(v=>v==null)) continue;
  esa[norm(r[0])]={city:r[0],times:t};
}
const officialFor=(slug)=>{const g=bySlug[slug];
  const key=g.esaCity?norm(g.esaCity):(g.verifyCity?norm(g.verifyCity.esaName):null);
  return key&&esa[key]?esa[key]:null;};

/* reference set: governorates whose capital has an official row (matched or differs) */
const refs=govs.filter(g=>officialFor(g.slug)).map(g=>({slug:g.slug,lat:g.lat,lon:g.lon,times:officialFor(g.slug).times,city:officialFor(g.slug).city}));

const R=6371;
function dist(a,b){const dLat=(b.lat-a.lat)*Math.PI/180,dLon=(b.lon-a.lon)*Math.PI/180;
  const la1=a.lat*Math.PI/180,la2=b.lat*Math.PI/180;
  const h=Math.sin(dLat/2)**2+Math.cos(la1)*Math.cos(la2)*Math.sin(dLon/2)**2;
  return 2*R*Math.asin(Math.sqrt(h));}

function idw(target,pool,K=3,p=2,exclude=null){
  const list=pool.filter(r=>r.slug!==exclude).map(r=>({r,d:Math.max(dist(target,r),1)})).sort((a,b)=>a.d-b.d).slice(0,K);
  const out=[];
  for(let i=0;i<6;i++){
    let num=0,den=0;
    for(const {r,d} of list){const w=1/Math.pow(d,p);num+=r.times[i]*w;den+=w;}
    out.push(num/den);
  }
  return {times:out,used:list.map(x=>x.r.slug),dists:list.map(x=>Math.round(x.d))};
}
function ourTimes(g){const t=P.times(new Date(Date.UTC(new Date().getUTCFullYear(),new Date().getUTCMonth(),new Date().getUTCDate(),10)),TZ,g.lat,g.lon,'egypt',false);
  return [t.fajr,t.sunrise,t.dhuhr,t.asr,t.maghrib,t.isha].map(hm);}

const COLS=['fajr','sunrise','dhuhr','asr','maghrib','isha'];
const fmt=m=>Math.floor(m/60)%24+':'+String(Math.round(m)%60).padStart(2,'0');
const line=(label,ours,other)=>COLS.map((c,i)=>c+' '+(ours[i]-other[i]>0?'+':'')+Math.round((ours[i]-other[i])*10)/10).join('  ');

/* 1) method sanity: leave-one-out on the 24 official governorates */
console.log('=== method check: leave-one-out IDW vs each governorate\'s own official row ===');
let looMax=0, looSum=0, looN=0;
for(const g of refs){
  const ours=officialFor(g.slug).times;      // official row
  const est=idw(g,refs,3,2,g.slug).times;    // estimated from neighbours
  const diffs=ours.map((v,i)=>Math.abs(v-est[i]));
  const m=Math.max(...diffs);
  looMax=Math.max(looMax,m); looSum+=m; looN++;
  console.log(g.slug.padEnd(14), 'max '+m.toFixed(1)+' min | '+COLS.map((c,i)=>c+' '+diffs[i].toFixed(1)).join('  '));
}
console.log('leave-one-out: worst '+looMax.toFixed(1)+' min, average '+(looSum/looN).toFixed(2)+' min\n');

/* 2) the governorates without an official row (+ New Valley, which has one but differs) */
const targets=['qalyubia','menoufia','newvalley'];
console.log('=== targets: direct coordinate computation vs IDW from nearest official governorates ===');
const results=[];
for(const slug of targets){
  const g=bySlug[slug];
  const ours=ourTimes(g);
  const e=idw(g,refs,3,2,slug);
  const diffs=ours.map((v,i)=>v-e.times[i]);
  const maxAbs=Math.max(...diffs.map(Math.abs));
  results.push({slug,gov:g.gov,city:g.city,ours,est:e.times,diffs,maxAbs,used:e.used,dists:e.dists});
  console.log(slug.padEnd(11),'| our times  ',ours.map(fmt).join(' '));
  console.log(''.padEnd(11),'| IDW estimate',e.times.map(v=>fmt(v)).join(' '));
  console.log(''.padEnd(11),'| diff (min) ',diffs.map(v=>(v>0?'+':'')+v.toFixed(1)).join('  '),'| max',maxAbs.toFixed(1));
  console.log(''.padEnd(11),'| neighbours ',e.used.join(', '),'at',e.dists.join('/'),'km\n');
}
fs.writeFileSync(path.join(HERE,'interp.json'),JSON.stringify({loo:{worst:looMax,avg:looSum/looN},results},null,1));
