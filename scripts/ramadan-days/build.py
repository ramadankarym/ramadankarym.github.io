#!/usr/bin/env python3
"""Regenerate the static Ramadan days pages and editorial register. Stdlib only."""
import json
from datetime import date,timedelta
from html import escape
from pathlib import Path
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
BASE='https://ramadankarym.github.io'
data=json.loads((HERE/'content.json').read_text())
cal=json.loads((HERE/'calendar.json').read_text())
first,sha,ram=(date.fromisoformat(cal[k]['start']) for k in ('rajab','shaban','ramadan'))
assert (sha-first).days in (29,30) and (ram-sha).days in (29,30)
assert [d['day'] for d in data['days']]==list(range(1,61))
assert all(d['axis']==(d['day']-1)//6+1 for d in data['days'])
assert all(urlsplit(d['source_url']).hostname=='www.dar-alifta.org' for d in data['days'])
assert len({(d['surah'],d['verse']) if d['kind']=='ayah' else d['text'] for d in data['days']})==60
AR='٠١٢٣٤٥٦٧٨٩'
def a(n): return str(n).translate(str.maketrans('0123456789',AR))
MO='يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر'.split()
WD='الاثنين الثلاثاء الأربعاء الخميس الجمعة السبت الأحد'.split()
SUR={3:('آل عمران','Ali Imran'),4:('النساء','An-Nisa'),5:('المائدة','Al-Ma’idah'),12:('يوسف','Yusuf'),16:('النحل','An-Nahl'),17:('الإسراء','Al-Isra'),19:('مريم','Maryam'),20:('طه','Ta-Ha'),21:('الأنبياء','Al-Anbiya'),23:('المؤمنون','Al-Mu’minun'),29:('العنكبوت','Al-Ankabut'),30:('الروم','Ar-Rum'),33:('الأحزاب','Al-Ahzab'),39:('الزمر','Az-Zumar'),42:('الشورى','Ash-Shura'),49:('الحجرات','Al-Hujurat'),58:('المجادلة','Al-Mujadilah'),62:('الجمعة','Al-Jumu’ah'),78:('النبأ','An-Naba'),89:('الفجر','Al-Fajr'),2:('البقرة','Al-Baqarah')}
COL={'BM':('رواه البخاري ومسلم','Recorded by al-Bukhari and Muslim'),'B':('رواه البخاري','Recorded by al-Bukhari'),'M':('رواه مسلم','Recorded by Muslim'),'T':('رواه الترمذي وصححه كما نقلت الدار','Recorded and graded authentic by al-Tirmidhi, as cited by Dar al-Ifta'),'AT':('رواه أحمد وأبو داود والترمذي، وصححه الترمذي','Recorded by Ahmad, Abu Dawud and al-Tirmidhi; graded authentic by al-Tirmidhi')}

def dates(n,ar):
    day=first+timedelta(days=n-1)
    g=f'{WD[day.weekday()]} {a(day.day)} {MO[day.month-1]} {a(day.year)}' if ar else f'{day:%A}, {day.day} {day:%B %Y}'
    if day>=ram:
        return day,g,'قراءة ختامية' if ar else 'Closing reading', 'extra'
    month='rajab' if day<sha else 'shaban'
    dd=(day-(first if month=='rajab' else sha)).days+1
    h=f'{a(dd)} {"رجب" if month=="rajab" else "شعبان"} ١٤٤٨ هـ' if ar else f'{dd} {"Rajab" if month=="rajab" else "Sha’ban"} 1448 AH'
    return day,g,h,month

def attr(s): return escape(str(s),quote=True)
def get_date_note(day,month,ar):
    uncertain=(month=='extra' or (month=='shaban' and not cal['shaban']['announced']) or (month=='rajab' and day==sha-timedelta(days=1) and not cal['shaban']['announced']))
    if uncertain and ar: return 'التاريخ الهجري تقديري حتى إعلان دار الإفتاء المصرية.'
    if uncertain: return 'The Hijri date is provisional pending Egypt’s official moon-sighting announcement.'
    return ''

def frame(n,ar,title,desc,body,cite=None):
    suffix=f'{n:02d}/' if n else ''
    lang,dr,loc,brand=('ar','rtl','ar_EG','رمضان كريم') if ar else ('en','ltr','en_GB','Ramadan Kareem')
    stem='days/' if ar else 'en/days/'
    depth=stem.count('/')+bool(n)
    up='../'*depth
    home=up if ar else up+'en/'
    other=up+('en/days/' if ar else 'days/')+suffix
    canonical=BASE+'/'+stem+suffix
    title=f'{title} | {brand}'
    structured={'@context':'https://schema.org','@type':'WebPage','name':title,'url':canonical,'inLanguage':lang,'description':desc}
    if cite: structured['citation']=cite
    return f'''<!doctype html>
<html lang="{lang}" dir="{dr}">
<head>
<meta charset="utf-8">
<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-QSDY2V3R1E"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){{dataLayer.push(arguments);}}
  gtag('js', new Date());

  gtag('config', 'G-QSDY2V3R1E');
</script>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#071b17">
<title>{attr(title)}</title>
<meta name="description" content="{attr(desc)}">
<link rel="canonical" href="{canonical}">
<link rel="alternate" hreflang="ar" href="{BASE}/days/{suffix}">
<link rel="alternate" hreflang="en" href="{BASE}/en/days/{suffix}">
<meta property="og:type" content="website">
<meta property="og:locale" content="{loc}">
<meta property="og:site_name" content="{brand}">
<meta property="og:title" content="{attr(title)}">
<meta property="og:description" content="{attr(desc)}">
<meta property="og:url" content="{canonical}">
<meta property="og:image" content="{BASE}/social-card-v2.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{up}icon-logo-32.png">
<link rel="stylesheet" href="{up}fonts.css?v=2">
<link rel="stylesheet" href="{up}days/days.css">
<script type="application/ld+json">{json.dumps(structured,ensure_ascii=False).replace('<', chr(92)+'u003c')}</script>
<script src="/clarity.js?v=1" defer></script>
<script src="/gc.js?v=1" defer></script>
</head>
<body>
<nav class="top" aria-label="{'التنقل الرئيسي' if ar else 'Main navigation'}"><a class="pill" href="{home}">{'الرئيسية' if ar else 'Home'}</a><a class="pill" lang="{'en' if ar else 'ar'}" href="{other}">{'English' if ar else 'العربية'}</a></nav>
<main>
{body}
<footer><p>{'جميع الحقوق محفوظة <span class="rk-wordmark">رمضان كريم</span>' if ar else 'All rights reserved <span class="rk-wordmark">Ramadan Kareem</span>'}</p><p><a href="{home}">{'عداد رمضان' if ar else 'Ramadan countdown'}</a> · <a href="{up}privacy/">{'الخصوصية' if ar else 'Privacy'}</a></p></footer>
</main>
{f'<script src="{up}countdown-core.js" defer></script><script src="{up}days/live.js" defer></script>' if n else ''}
<script src="https://ramadankarym.github.io/share-wa.js?v=2" defer></script>
<script src="{up}cannon-fx.js" defer></script>
</body>
</html>
'''

def header(up,title,detail,before=''):
    return f'<header class="head"><img class="logo" src="{up}2-logo-full-320.webp" alt="" width="84" height="84">{before}<h1>{attr(title)}</h1>{detail}</header>'

def daypage(d,ar):
    n=d['day']; ax=d['axis']; nloc=a(n) if ar else str(n); iso,g,h,month=dates(n,ar)
    axis=data['axes'][ax-1][0 if ar else 1]; action=d['action_ar' if ar else 'action_en']
    up='../../' if ar else '../../../'; home=up if ar else up+'en/'
    maybe=get_date_note(iso,month,ar)
    date_label=f'<p class="gdate"><time datetime="{iso}">{g}</time></p>' if month!='extra' else ''
    if maybe and month!='extra': date_label+=f'<p class="note">{maybe}</p>'
    cite=d['source_url']
    source=f'<a href="{attr(cite)}" rel="noopener">دار الإفتاء المصرية: {attr(d["source_title"])}</a>' if ar else f'<a href="{attr(cite)}" rel="noopener">Egypt’s Dar al-Ifta (in Arabic)</a>'
    if d['kind']=='ayah':
        s,v=d['surah'],d['verse']
        verse=json.loads((ROOT/'muallem/quran'/f'{s:03d}.json').read_text())['a'][v-1]
        text=f'<p class="text quran" lang="ar" dir="rtl">{attr(verse)}</p>'
        ref=(f'سورة {SUR[s][0]}، الآية {a(v)}' if ar else f'Surah {SUR[s][1]}, verse {v}')
        kind='آية اليوم' if ar else 'Quran verse'
        credit=f'<p class="ref">{("النص العثماني من مشروع" if ar else "Uthmani text from")} <a href="https://tanzil.net/">{("تنزيل" if ar else "Tanzil")}</a> · <a href="{up}muallem/quran/COPYRIGHT.txt">{("حقوق النص والترخيص" if ar else "Text copyright and license")}</a></p>'
    else:
        text=f'<p class="text" lang="ar" dir="rtl">«{attr(d["text"])}»</p>'
        ref=COL[d['collection']][0 if ar else 1]
        if d.get('excerpt'): ref=('مقتطف من حديث، ' if ar else 'Hadith excerpt, ')+ref
        kind='حديث اليوم' if ar else 'Hadith'; credit=''
    nav=[]
    if n>1: nav.append(f'<a rel="prev" href="../{n-1:02d}/">{"اليوم السابق" if ar else "Previous day"}</a>')
    nav.append(f'<a href="../">{"كل الأيام" if ar else "All days"}</a>')
    if n<60: nav.append(f'<a rel="next" href="../{n+1:02d}/">{"اليوم التالي" if ar else "Next day"}</a>')
    if ar:
        ref_short = f'سورة {SUR[d["surah"]][0]}' if d['kind']=='ayah' else COL[d['collection']][0]
        heading = f'اليوم {nloc} من ٦٠ — {axis} | {ref_short}'
    else:
        heading = f'Day {nloc} · {h}'
    desc=f'{axis}. {action}'
    sequence=f'<p class="kicker">{(f"اليوم {nloc} من السلسلة" if ar else f"Day {nloc} of the series")}</p>'
    # شريط المرحلة (نزرع/نروي/نحصد) — عربي بس، وبيظهر من اليوم ١٧ زي الصفحات المنشورة
    if ar and d.get('phase_ar'):
        sequence=f'<p class="kicker">{attr(d["phase_ar"])} · يوم {a(d["phase_day"])} من {a(d["phase_len"])}</p>'+sequence
    # سؤال النهارده — عربي بس، ومحتاجه نص في content.json
    question=''
    if ar and d.get('question_ar'):
        question=f'<section class="panel"><p class="kicker">سؤال النهارده</p><h2>{attr(d["question_ar"])}</h2></section>\n'
    # شرح المحور — كلامنا إحنا عن محور اليوم، من content.json (مفيش نص ديني جديد)
    explain=''
    if ar and d.get('note_ar'):
        explain=f'<section class="panel"><p class="kicker">شرح المحور</p><p>{attr(d["note_ar"])}</p></section>\n'
    # خطوات النهارده — أكتر من خطوة، من content.json
    steps=''
    if ar and d.get('steps_ar'):
        items=''.join(f'<li>{attr(x)}</li>' for x in d['steps_ar'])
        steps=f'<ol class="steps">{items}</ol>'
    # أيام نفس المحور — لينكات داخلية حقيقية بين أيام المحور الواحد
    same=''
    if ar:
        peers=[x['day'] for x in data['days'] if x['axis']==ax and x['day']!=n]
        if peers:
            links=''.join(f'<a href="../{q:02d}/">اليوم {a(q)}</a>' for q in peers)
            same=(f'<section class="panel"><p class="kicker">أيام في نفس المحور</p>'
                  f'<nav class="nav" aria-label="أيام نفس المحور">{links}</nav></section>\n')
    # لينكات داخلية — مسارات حقيقية بتتأكد في الفحص
    inside=''
    if ar:
        inside=('<nav class="nav" aria-label="لينكات مرتبطة">'
                f'<a href="{home}">عدّاد رمضان</a>'
                f'<a href="{up}imsakiyya/cairo/">إمساكية القاهرة</a>'
                f'<a href="{up}muallem/">المصحف</a>'
                f'<a href="{up}sitemap/">خريطة الموقع</a>'
                '</nav>')
    body=f'''{header(up,h,date_label,sequence)}
<p class="count" hidden><span>{'باقي على رمضان' if ar else 'Live Ramadan countdown'}</span><b data-days-left></b><span>{'يوم' if ar else 'days left'}</span></p>
<p class="note" data-clock-fallback><a href="{home}">{'شوف عداد رمضان على الرئيسية' if ar else 'Open the live Ramadan countdown'}</a></p>
<section class="panel"><p class="kicker">{'محور اليوم' if ar else 'Today’s theme'}</p><h2>{attr(axis)}</h2></section>
<figure class="item panel"><figcaption class="kicker">{kind}</figcaption>{text}<p class="ref">{ref}</p><p class="ref source">{source}</p>{credit}</figure>
{explain}{question}<section class="action"><h2 class="kicker">{'خطوة النهارده' if ar else 'One thing to do today'}</h2><p>{attr(action)}</p>{steps}</section>
{same}<nav class="nav" aria-label="{'أيام السلسلة' if ar else 'Series navigation'}">{''.join(nav)}</nav>
{inside}'''
    return frame(n,ar,heading,desc,body,cite)

def index(ar):
    up='../' if ar else '../../'; n=lambda x:a(x) if ar else str(x)
    title='٦٠ يوم قبل رمضان' if ar else '60 days before Ramadan'
    desc='١٠ محاور من العلم والعبادة لحقوق الناس، في ٦٠ قراءة قصيرة. كل يوم فيه آية أو حديث موثّق وخطوة عملية.' if ar else 'Sixty short readings across ten themes, from learning and worship to how we treat others. Each has a sourced verse or hadith and one practical action.'
    item_url=attr(cal['rajab']['source'])
    source=f'<p class="note">١ رجب ١٤٤٨ بدأ الخميس ١٠ ديسمبر ٢٠٢٦ <a href="{item_url}">وفق إعلان دار الإفتاء المصرية</a>. تتحدث التواريخ بعد إعلان شعبان ورمضان.</p>' if ar else f'<p class="note">1 Rajab 1448 began on Thursday, 10 December 2026, <a href="{item_url}">as announced by Egypt’s Dar al-Ifta</a>. Dates will be updated after the Sha’ban and Ramadan announcements.</p>'
    extra='القراءات مرقّمة، وعدد أيام رجب وشعبان يتحدد بالرؤية؛ لو السلسلة أطول من الفترة، تكمل القراءات بعنوان «قراءة ختامية».' if ar else 'Readings keep their numbers. The moon sightings determine how many dates fall before Ramadan; any extra reading stays available as a closing reading.'
    panels=[]
    for j,axis in enumerate(data['axes']):
        items=[]
        for i in range(j*6+1,j*6+7):
            iso,g,h,m=dates(i,ar); note=' *' if get_date_note(iso,m,ar) and m!='extra' else ''
            items.append(f'<li><a class="pill" href="{i:02d}/">{attr(h)}{note}</a></li>')
        panels.append(f'<section class="panel"><h2>{attr(axis[0 if ar else 1])}</h2><ul class="list">{"".join(items)}</ul></section>')
    foot='<p class="note">* التاريخ الهجري تقديري.</p>' if ar else '<p class="note">* Provisional Hijri date.</p>'
    return frame(None,ar,title,desc,header(up,title,f'<p class="lead">{desc}</p>{source}<p class="note">{extra}</p>')+''.join(panels)+foot)

def sitemap():
    p=ROOT/'sitemap.xml'; s=p.read_text(); import re
    s=re.sub(r'  <url>\s*<loc>https://ramadankarym\.github\.io/(?:en/)?days/(?:\d+/)?</loc>.*?</url>\n','',s,flags=re.S)
    urls=[f'{BASE}/{language}days/{tail}' for language in ('','en/') for tail in ['']+[f'{i:02d}/' for i in range(1,61)]]
    s=s.replace('</urlset>',''.join(f'  <url>\n    <loc>{url}</loc>\n  </url>\n' for url in urls)+'</urlset>')
    ET.fromstring(s); p.write_text(s)

def build():
    for ar,pfx in [(True,'days'),(False,'en/days')]:
        p=ROOT/pfx; p.mkdir(parents=True,exist_ok=True); (p/'index.html').write_text(index(ar))
        for d in data['days']:
            child=p/f'{d["day"]:02d}'; child.mkdir(exist_ok=True)
            (child/'index.html').write_text(daypage(d,ar))
    sitemap()
    cols=['Day','Gregorian date (Cairo)','Hijri display','Theme','Item','Arabic path','English path','Official source URL']
    import csv
    with (HERE/'page-register.csv').open('w',encoding='utf-8-sig',newline='') as out:
        writer=csv.writer(out); writer.writerow(cols)
        for d in data['days']:
            n=d['day']; dt,_,h,m=dates(n,True)
            item=(f'{SUR[d["surah"]][1]} {d["verse"]}' if d['kind']=='ayah' else d['text'][:70]+'…' if len(d['text'])>70 else d['text'])
            writer.writerow([n,dt if m!='extra' else '',h+(' (تقديري)' if get_date_note(dt,m,True) and m!='extra' else ''),data['axes'][d['axis']-1][0],item,f'/days/{n:02d}/',f'/en/days/{n:02d}/',d['source_url']])

if __name__=='__main__': build()
