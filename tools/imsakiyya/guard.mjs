/* حارس الإمساكية — بيمنع أي تغيير يكسر حاجات اتفقنا عليها، قبل ما يتنشر.
   بيشتغل على الملفات المبنية نفسها اللي بتطلع للناس، مش على النية في الكود. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url));
const ROOT=process.env.SITE_ROOT||process.cwd();
const OUT=path.join(ROOT,'imsakiyya');
const AR='٠١٢٣٤٥٦٧٨٩';
const fail=[];
const rd=p=>fs.readFileSync(p,'utf8');
const num=s=>+(String(s).replace(/[٠-٩]/g,d=>AR.indexOf(d)));
const mins=t=>{const m=String(t).match(/([٠-٩]+):([٠-٩]+)\s*([صم])/);if(!m)return null;let h=num(m[1])%12;if(m[3]==='م')h+=12;return h*60+num(m[2]);};
const hm=t=>{const m=String(t).match(/([٠-٩]+):([٠-٩]+)/);return m?num(m[1])*60+num(m[2]):null;};
const rowsOf=html=>[...html.matchAll(/<tr[^>]*data-iso="[\d-]+"[\s\S]*?<\/tr>/g)].map(m=>m[0]);
const cellsOf=tr=>[...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m=>m[1]);

/* ١) الهَب وصفحة المحافظة من نفس التمبلت ونفس ملف المنطق */
const hub=rd(path.join(OUT,'index.html'));
const gov=rd(path.join(OUT,'cairo/index.html'));
const ver=s=>(s.match(/imsakiyya-shared\.js\?v=(\d+)/)||[])[1];
if(!ver(hub)||!ver(gov)) fail.push('one of the pages does not load imsakiyya-shared.js at all');
else if(ver(hub)!==ver(gov)) fail.push(`hub loads imsakiyya-shared.js?v=${ver(hub)} but the governorate page loads v=${ver(gov)}`);
const build=rd(path.join(HERE,'build.mjs'));
if(!/hub-template\.html/.test(build)) fail.push('build.mjs does not build the hub from tools/imsakiyya/hub-template.html');
if(/readFileSync\(path\.join\(ROOT,\s*'imsakiyya',\s*'index\.html'\)/.test(build)) fail.push('build.mjs reads the live hub file again instead of hub-template.html');
if(!fs.existsSync(path.join(HERE,'hub-template.html'))) fail.push('tools/imsakiyya/hub-template.html is missing');

/* ٢) ساعات الصوم موجودة في كل كارت وفي كل صف، في الخانة اللي تحت الظهر */
const tpl=rd(path.join(HERE,'template.html'));
const hubTpl=rd(path.join(HERE,'hub-template.html'));
if(!/data-k="fast"/.test(tpl)) fail.push('governorate template: the day card has no fasting cell');
if(!/data-k="fast"/.test(hubTpl)) fail.push('hub template: the day card has no fasting cell');
if(/\.times div\.fast\{[^}]*grid-column/.test(tpl)||/\.times div\.fast\{[^}]*grid-column/.test(hubTpl))
  fail.push('the fasting cell is forced full-width again; it belongs in the 8th cell, under الظهر');
for(const [name,html] of [['hub',hub],['cairo',gov]]){
  const rows=rowsOf(html);
  if(rows.length!==30) fail.push(`${name}: ${rows.length} day rows, expected 30`);
  rows.forEach((tr,i)=>{
    const c=cellsOf(tr);
    if(c.length!==9) fail.push(`${name} day ${i+1}: ${c.length} cells, expected 9`);
    if(!/class="f"[^>]*data-l="ساعات الصوم"/.test(tr)) fail.push(`${name} day ${i+1}: no fasting cell at the end of the row`);
  });
}

/* ٣) قيمة ساعات الصوم = المغرب ناقص الفجر، في كل صف، وفي الملخص الثابت فوق */
for(const [name,html] of [['hub',hub],['cairo',gov]]){
  rowsOf(html).forEach((tr,i)=>{
    const c=cellsOf(tr);
    const fajr=mins(c[2]), magh=mins(c[6]), fast=hm(c[8]);
    if(fajr==null||magh==null||fast==null){ fail.push(`${name} day ${i+1}: unreadable times`); return; }
    let d=magh-fajr; if(d<0)d+=1440;
    if(Math.floor(d/60)!==Math.floor(fast/60)||d%60!==fast%60)
      fail.push(`${name} day ${i+1}: fasting ${c[8]} != maghrib - fajr ${Math.floor(d/60)}:${String(d%60).padStart(2,'0')}`);
  });
}
const heroIftar=(gov.match(/<b id="tcIftar">([^<]*)<\/b>/)||[])[1];
const heroFajr=(gov.match(/<b id="tcFajr">([^<]*)<\/b>/)||[])[1];
const heroFast=(gov.match(/<b id="tcFast">([^<]*)<\/b>/)||[])[1];
const r1=cellsOf(rowsOf(gov)[0]);
if(heroIftar!==r1[6].trim()) fail.push(`static hero iftar ${heroIftar} != table row 1 ${r1[6].trim()} (crawlers index the static value)`);
if(heroFajr!==r1[2].trim()) fail.push(`static hero fajr ${heroFajr} != table row 1 ${r1[2].trim()}`);
if(heroFast!==r1[8].trim()) fail.push(`static hero fasting ${heroFast} != table row 1 ${r1[8].trim()}`);

/* ٤) هايلايت واحد بس، على الوقت الجاي */
const css=rd(path.join(OUT,'page.css'));
const shared=rd(path.join(OUT,'imsakiyya-shared.js'));
if(!/\.times div\.next\{/.test(css)) fail.push('page.css: missing the single .times div.next highlight');
if(/\.times div\.(fajr|maghrib)\{/.test(css)||/\.times div\.(fajr|maghrib)\{/.test(hub))
  fail.push('a fixed tint on fajr or maghrib is back: that makes two highlights');
const adds=(shared.match(/classList\.add\('next'\)/g)||[]).length;
if(adds!==2) fail.push(`shared logic adds .next in ${adds} places, expected 2 (the table row and the day card)`);
if(!/function nextKey/.test(shared)) fail.push('shared logic has no nextKey(): the highlight is not the next upcoming time');
if(!/Africa\/Cairo/.test(shared)) fail.push('shared logic does not use Africa/Cairo for "now"');

if(fail.length){
  console.error('imsakiyya guard: FAILED');
  for(const f of fail) console.error(' - '+f);
  process.exit(1);
}
console.log('imsakiyya guard: OK — hub+gov share one template and one logic file, fasting cell in place, maghrib-fajr everywhere, one next-time highlight');
