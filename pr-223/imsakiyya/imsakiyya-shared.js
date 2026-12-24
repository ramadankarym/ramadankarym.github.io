/* رمضان كريم — السلوك المشترك لصفحة الإمساكية: الهَب وصفحات المحافظات.
   ملف واحد للاتنين، عشان الهايلايت وحساب ساعات الصوم ما يختلفوش بين الصفحات تاني. */
(function(){
  var AR='٠١٢٣٤٥٦٧٨٩';
  function num(s){return +(String(s==null?'':s).replace(/[٠-٩]/g,function(d){return AR.indexOf(d)}))}
  function mins(t){
    var m=String(t==null?'':t).match(/([٠-٩0-9]+):([٠-٩0-9]+)/);
    if(!m) return null;
    var h=num(m[1])%12, mi=num(m[2]);
    if(/م/.test(String(t))) h+=12;
    return h*60+mi;
  }
  function ar2(n){return String(n).replace(/[0-9]/g,function(d){return AR[+d]})}
  /* ساعات الصوم = من الفجر للمغرب، من نص الخانتين نفسهم */
  function fastLen(fajrTxt,iftarTxt){
    var a=mins(fajrTxt),b=mins(iftarTxt);
    if(a==null||b==null) return '—';
    var d=b-a; if(d<0)d+=1440;
    return ar2(Math.floor(d/60))+':'+ar2(String(d%60).padStart(2,'0'));
  }
  /* دقايق دلوقتي بتوقيت القاهرة */
  function nowMin(){
    var p=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(new Date());
    var h=0,m=0;
    for(var i=0;i<p.length;i++){ if(p[i].type==='hour')h=(+p[i].value)%24; else if(p[i].type==='minute')m=+p[i].value; }
    return h*60+m;
  }
  /* هايلايت واحد بس: الوقت الجاي. قبل الفجر = الفجر، بين الفجر والمغرب = المغرب، بعد المغرب = فجر بكرة */
  function nextKey(fajrTxt,maghribTxt){
    var f=mins(fajrTxt), g=mins(maghribTxt), n=nowMin();
    if(f==null||g==null) return null;
    if(n<f) return 'fajr';
    if(n<g) return 'maghrib';
    return 'fajr';
  }
  /* صف الجدول: ٠ اليوم · ١ الإمساك · ٢ الفجر · ٦ المغرب */
  function paintRow(tr,isToday){
    if(!tr) return;
    var old=tr.querySelectorAll('.next'); for(var i=0;i<old.length;i++) old[i].classList.remove('next');
    if(!isToday) return;
    var c=tr.cells; if(!c||c.length<7) return;
    var k=nextKey(c[2].textContent,c[6].textContent); if(!k) return;
    var cell=c[k==='fajr'?2:6]; if(cell) cell.classList.add('next');
  }
  /* كارت اليوم المفتوح: الخانات فيها data-k، والهايلايت للوقت الجاي دايمًا */
  function paintSheet(box,isToday,fajrTxt,maghribTxt){
    if(!box) return;
    var old=box.querySelectorAll('.next'); for(var i=0;i<old.length;i++) old[i].classList.remove('next');
    var k=nextKey(fajrTxt,maghribTxt); if(!k) return;
    var el=box.querySelector('[data-k="'+k+'"]'); if(el) el.classList.add('next');
  }
  window.RK={mins:mins,fastLen:fastLen,nowMin:nowMin,nextKey:nextKey,paintRow:paintRow,paintSheet:paintSheet};
})();
