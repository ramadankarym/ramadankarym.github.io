/* GoatCounter — عدّاد زيارات بدون كوكيز، شغّال على كل صفحات الموقع بغض النظر عن اللغة.
   الملف ده نسخة حرفية من السكربت اللي كان جوّه en/index.html، علشان الصفحات كلها
   تحمّله من مكان واحد بدل ما يتكرر في كل صفحة. مش بيعمل شريط ولا بيسأل الزائر. */
(function(){try{if(window.__rkApp)return;var H=location.hostname;if(H!=='ramadankarym.github.io')return;var B='https://ramadankarym.goatcounter.com/count';
function hit(p,ev,x){try{var u=B+'?p='+encodeURIComponent(p)+'&t='+encodeURIComponent(p)+(ev?'&e=true':'')+(x||'')+'&rnd='+Math.random().toString(36).slice(2,8);var i=new Image();i.referrerPolicy='no-referrer';i.src=u}catch(e){}}
function path(){var p=location.pathname||'/';p=p.replace(/\/index\.html$/,'/');if(p.charAt(0)!=='/')p='/'+p;return p||'/'}
function go(){if(navigator.doNotTrack==='1')return;var rs=document.getElementById('rk-result');if(rs&&window.MutationObserver)new MutationObserver(function(){if(!rs.hidden)hit('made',1)}).observe(rs,{attributes:true,attributeFilter:['hidden']});
['video','wa','fb','tg'].forEach(function(n){var e=document.getElementById('rk-share-'+n);if(e)e.addEventListener('click',function(){hit('share-'+n,1)})});var d=document.getElementById('rk-download');if(d)d.addEventListener('click',function(){hit('downloads',1)});
var p=path(),s=window.sessionStorage,k='rkv:'+p;if(s.getItem(k))return;s.setItem(k,'1');var r=(document.referrer||'').toLowerCase(),q=new URLSearchParams(location.search),t=(q.get('s')||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,24),x='direct';
if(/facebook|fb\.com|l\.messenger/.test(r)||q.has('fbclid'))x='facebook';else if(/whatsapp|wa\.me/.test(r))x='whatsapp';else if(/instagram/.test(r))x='instagram';else if(/tiktok/.test(r))x='tiktok';else if(/google|bing|duckduckgo|yahoo/.test(r))x='search';else if(r&&r.indexOf(H)<0)x='other';
hit(p,0,'&r='+encodeURIComponent(x==='direct'?'':(document.referrer||('https://'+x+'.com')))+(t?'&q='+encodeURIComponent('utm_campaign='+t):''));hit('src-'+x,1);if(t)hit('tag-'+t,1)}
addEventListener('load',function(){setTimeout(go,2500)})}catch(e){}})();
