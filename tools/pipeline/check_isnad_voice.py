#!/usr/bin/env python3
"""يفحص نص الفويس: ممنوع رقم في الإسناد (أو رقم آية/سورة) يتنطق.
قاعدة Hamada ٢٣ ديسمبر ٢٠٢٦: الرقم مكانه على الشاشة بس.
الاستخدام: python3 check_isnad_voice.py <manifest.json> [...]
exit 0 = نضيف · 1 = فيه سطر مرفوض
"""
import json, re, sys, unicodedata

DIAC = re.compile(r'[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]')
NUM_WORDS = ['واحد','اثن','ثلاث','اربع','أربع','خمس','ست','سبع','ثمان','تسع','عشر',
             'مية','مئه','مئة','مائه','مائة','الف','ألف','مليون','نصف','ربع','ثلث',
             'عشرين','ثلاثين','اربعين','أربعين','خمسين','ستين','سبعين','ثمانين','تسعين']
ISNAD = ['رواه','رواة','روه','اخرجه','أخرجه','الترمذي','الترمذى','البخاري','البخارى',
         'مسلم','ابو داود','أبو داود','ابن ماجه','احمد','أحمد','النسائي','مالك',
         'ابن حبان','الحاكم','الدارمي','الطبراني','البيهقي','النسائى']
AYAH = ['سورة','سوره','آية','ايه','اية']

def norm(s):
    s = unicodedata.normalize('NFKC', s)
    s = DIAC.sub('', s)
    s = s.replace('ى','ي').replace('أ','ا').replace('إ','ا').replace('آ','ا').replace('ة','ه')
    return s

def tokens(t):
    out = []
    for w in re.split(r'[^\w\u0600-\u06FF]+', norm(t)):
        w = w.strip()
        if not w:
            continue
        for pre in ('وال','بال','كال','فال','لل','ال','و','ف','ب','ل','ك'):
            if w.startswith(pre) and len(w) > len(pre) + 1:
                w2 = w[len(pre):]
                out.append(w2)
        out.append(w)
    return out

NUM_SET = None
def num_set():
    global NUM_SET
    if NUM_SET is None:
        NUM_SET = set()
        for w in NUM_WORDS:
            n = norm(w)
            NUM_SET.add(n)
            NUM_SET.add(n + 'ه')   # سبعه / ميته
            NUM_SET.add(n + 'ين')  # سبعين / تلاتين
            NUM_SET.add(n + 'ون')
    return NUM_SET

def has_num(t):
    if re.search(r'[0-9\u0660-\u0669]', t):
        return 'رقم مكتوب'
    ns = num_set()
    for w in tokens(t):
        if w in ns:
            return 'رقم منطوق بالكلمات (' + w + ')'
    return None

def lines_of(d):
    v = d.get('voice') or {}
    out = []
    for ln in (v.get('lines') or []):
        if isinstance(ln, dict) and ln.get('text'):
            out.append(ln['text'])
    if not out and v.get('script'):
        out = [x.strip() for x in re.split(r'[.،\n]', v['script']) if x.strip()]
    if not out and d.get('script'):
        out = [x.strip() for x in re.split(r'[.،\n]', d['script']) if x.strip()]
    return out

if not sys.argv[1:]:
    print('ERROR: مفيش مانيفست — مرّر مسار ملف أو أكتر: python3 check_isnad_voice.py <manifest.json>')
    print('RESULT FAIL 1')
    sys.exit(2)

bad = 0
for path in sys.argv[1:]:
    try:
        d = json.load(open(path, encoding='utf-8'))
    except Exception as e:
        print('ERROR', path, e); bad += 1; continue
    for ln in lines_of(d):
        n = norm(ln)
        isnad = [k for k in ISNAD if norm(k) in n]
        ayah  = [k for k in AYAH if norm(k) in n]
        num   = has_num(ln)
        if num and (isnad or ayah):
            why = 'إسناد:' + isnad[0] if isnad else 'آية/سورة:' + ayah[0]
            print('REJECT %s | %s | %s\n  %s' % (path, why, num, ln))
            bad += 1
print('RESULT', 'FAIL ' + str(bad) if bad else 'PASS')
sys.exit(1 if bad else 0)
