#!/usr/bin/env python3
"""check_quoted — مقارنة نص القرآن والحديث بالمصدر بالحرف قبل النشر.

المصادر اللي بيتقارن بيها (جوه الريبو):
  tools/quran/quran-uthmani.txt   نص القرآن (رواية حفص، الرسم العثماني) من مشروع تنزيل.
                                  الملف منسوخ زي ما نزل بالحرف (sha256 في quran-meta.json)
                                  وتغييره ممنوع بترخيص المصدر (CC BY 3.0).
  tools/quran/hadith.json         ملف الحديث المتزايد: النص + المرجع + رابط المصدر + تاريخ التحقق.

الحكم:
  - أي اقتباس في quoted_text لازم يكون له مصدر (quran:سورة:آية أو صحيح مسلم <رقم>).
    اقتباس من غير مصدر = FAIL، مش SKIP. ومصدر من script_rules لوحده = FAIL كمان:
    كل اقتباس بيحمل مصدره بنفسه.
  - المقارنة بالحرف مع التشكيل. اختلاف حرف واحد = FAIL مع بيان الكلمة وموضعها
    والمتوقع والموجود.
  - أي نص قرآني أو حديث على صورة (screen_text / screen_text_by_asset / drawn_text.json)
    لازم يكون معلن في screen_text ومتحقق منه، وإلا FAIL. ده اللي كان بيسمح بتزوير ٢٤ ديسمبر.

الاستخدام:
  python3 tools/quran/check_quoted.py --package deliveries/2027-01-02-daily
  python3 tools/quran/check_quoted.py --package A --package B --json
  python3 tools/quran/check_quoted.py --self-test

كود الخروج: 0 = كله عدّى، 1 = فيه فشل، 2 = خطأ في الاستخدام أو في ملفات المصدر.
"""

import argparse
import difflib
import json
import re
import sys
import tempfile
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
QURAN_TXT = HERE / "quran-uthmani.txt"
HADITH_JSON = HERE / "hadith.json"

TATWEEL = "\u0640"
ALEF_WASLA = "\u0671"
DAGGER_ALIF = "\u0670"
SMALL_MARKS = "".join(chr(c) for c in range(0x06D6, 0x06EE))
HARAKAT = set("\u064B\u064C\u064D\u064E\u064F\u0650\u0651\u0652\u0653\u0654\u0655\u0670")

# عدد آيات كل سورة (١١٤) — المجموع لازم يكون ٦٢٣٦
SURAH_AYAT = [
    7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98,
    135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85,
    54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11,
    11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25,
    22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3,
    5, 4, 5, 6,
]

AR_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
ARABIC_ONLY = re.compile(r"[\u0621-\u064A\u0671]+")

HADITH_MARKERS = (
    "قال رسول الله",
    "قال النبي",
    "صلى الله عليه وسلم",
    "رضي الله عنه",
    "رواه البخاري",
    "رواه مسلم",
)


# ----------------------------------------------------------------- المستويات
def n0(s):
    # NFC بترتب الحركات المركبة ترتيب قانوني (شدة قبل فتحة = فتحة قبل شدة)،
    # فاختلاف الترتيب اللي مش بيبان للعين مايتحسبش اختلاف حرف
    return " ".join(unicodedata.normalize("NFC", str(s)).split())


def n1(s):
    """تشكيل زي ما هو، بس الرسم يتوحّد (تطويل، ألف وصل، حروف فارسية)."""
    s = n0(s).replace(TATWEEL, "").replace(ALEF_WASLA, "\u0627")
    return s.replace("\u06A9", "\u0643").replace("\u06CC", "\u064A")


def n2(s):
    """+ شيل الألف الخنجرية والعلامات الصغيرة (فرق رسم عثماني/إملائي، مش فرق حرف)."""
    s = n1(s).replace(DAGGER_ALIF, "")
    for ch in SMALL_MARKS:
        s = s.replace(ch, "")
    return s


def n3(s):
    """حروف بس من غير تشكيل — للكشف والتشخيص، مش للحكم."""
    return "".join(ch for ch in n2(s) if ch not in HARAKAT)


def words_of(s):
    return ARABIC_ONLY.findall(n3(s))


RAW_WORD = re.compile(r"[\u0621-\u064A\u0671\u064B-\u0652\u0670]+")


def raw_words(s):
    """كلمات بالتشكيل زي ما هي (بعد توحيد الرسم)."""
    return [w for w in RAW_WORD.findall(n2(s)) if ARABIC_ONLY.search(w)]


LEVELS = [("L1-حرفي", n0), ("L2-رسم", n1), ("L3-رسم-عثماني", n2)]


def match_levels(quote, source):
    for name, fn in LEVELS:
        if fn(quote) in fn(source):
            return name
    return None


def letters_ok(quote, source):
    return n3(quote) in n3(source)


def explain(quote, source, limit=5):
    """الفروق بالكلمة: الموضع في المصدر، المتوقع، الموجود في النص."""
    qw = n1(quote).split()
    sw = n1(source).split()
    if not qw or not sw:
        return []
    out = []
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, sw, qw, autojunk=False).get_opcodes():
        if tag == "equal":
            continue
        exp = sw[i1:i2]
        fnd = qw[j1:j2]
        n = max(len(exp), len(fnd))
        for k in range(n):
            a = exp[k] if k < len(exp) else ""
            b = fnd[k] if k < len(fnd) else ""
            char_diffs = []
            if a and b:
                for t2, a1, a2, b1, b2 in difflib.SequenceMatcher(None, a, b).get_opcodes():
                    if t2 == "equal":
                        continue
                    char_diffs.append({"pos": a1 + 1, "expected": a[a1:a2], "found": b[b1:b2]})
            out.append({
                "word_no": i1 + k + 1,
                "word_pos_in_quote": j1 + k + 1,
                "expected": a,
                "found": b,
                "char_diffs": char_diffs,
            })
            if len(out) >= limit:
                break
    # لو النص أقصر من الآية، الفروق اللي من ناحية واحدة ضوضاء — نفضّل الفروق الحقيقية
    both = [r for r in out if r["expected"] and r["found"]]
    one_sided = [r for r in out if not (r["expected"] and r["found"])][:1]
    return (both + one_sided)[:limit]


def fmt_diffs(diffs):
    parts = []
    for d in diffs:
        cd = "; ".join(
            f"حرف {c['pos']}: متوقع «{c['expected']}» موجود «{c['found']}»" for c in d["char_diffs"]
        )
        parts.append(f"كلمة {d['word_no']}: متوقع «{d['expected']}» موجود «{d['found']}»" + (f" ({cd})" if cd else ""))
    return " | ".join(parts)


# ----------------------------------------------------------------- المصحف
_AYAT = None


def ayat():
    global _AYAT
    if _AYAT is None:
        if not QURAN_TXT.exists():
            raise SystemExit(f"ملف القرآن مش موجود: {QURAN_TXT}")
        lines = [
            l for l in QURAN_TXT.read_text(encoding="utf-8").split("\n")
            if l.strip() and not l.lstrip().startswith("#")
        ]
        if len(lines) != 6236:
            raise SystemExit(f"ملف القرآن فيه {len(lines)} آية مش 6236 — الملف مش سليم، مش هحكم بيه")
        _AYAT = lines
    return _AYAT


def ayah_ref(surah, ayah):
    if not (1 <= surah <= 114):
        return None
    if not (1 <= ayah <= SURAH_AYAT[surah - 1]):
        return None
    return ayat()[sum(SURAH_AYAT[: surah - 1]) + ayah - 1]


_QW = None
_WILD = None
_WORD_INDEX = None
_TRIGRAMS = None
_FORMS = None


def quran_index():
    global _QW, _WILD, _WORD_INDEX, _TRIGRAMS, _FORMS
    if _QW is not None:
        return _QW, _WILD, _WORD_INDEX
    qw, wild, widx, tri, forms = set(), {}, {}, set(), {}
    for i, a in enumerate(ayat()):
        ws = words_of(a)
        for raw in raw_words(a):
            forms.setdefault(n3(raw), set()).add(n2(raw))
        for w in ws:
            if len(w) < 2:
                continue
            qw.add(w)
            widx.setdefault(w, i)
            for k in range(len(w)):
                wild.setdefault(w[:k] + "*" + w[k + 1:], w)
        for k in range(len(ws) - 2):
            tri.add((ws[k], ws[k + 1], ws[k + 2]))
    _QW, _WILD, _WORD_INDEX, _TRIGRAMS, _FORMS = qw, wild, widx, tri, forms
    return _QW, _WILD, _WORD_INDEX


def tashkeel_forms():
    quran_index()
    return _FORMS


def trigrams():
    quran_index()
    return _TRIGRAMS


def near_quran(word):
    """أقرب كلمة في المصحف لو الكلمة مش موجودة بالحرف."""
    qw, wild, _ = quran_index()
    if word in qw:
        return ("exact", word)
    for i in range(len(word)):
        v = wild.get(word[:i] + "*" + word[i + 1:])
        if v:
            return ("حرف مختلف", v)
    for i in range(len(word)):
        if word[:i] + word[i + 1:] in qw:
            return ("حرف زيادة", word[:i] + word[i + 1:])
    for i in range(len(word) + 1):
        v = wild.get(word[:i] + "*" + word[i:])
        if v:
            return ("حرف ناقص", v)
    return None


def best_ayah(line):
    """أقرب آية لنص: الأولوية لآية فيها النص بالحرف، وبعدين أعلى تشابه."""
    target = n3(line)
    if not target:
        return None
    for i, a in enumerate(ayat()):
        if target in n3(a):
            return (i, 1.0)
    ws = words_of(line)
    if not ws:
        return None
    _qw, _wild, widx = quran_index()
    cands = set()
    for w in sorted(ws, key=len, reverse=True)[:3]:
        if w in widx:
            cands.add(widx[w])
        nr = near_quran(w)
        if nr and nr[1] in widx:
            cands.add(widx[nr[1]])
    best = None
    for i in cands:
        r = difflib.SequenceMatcher(None, n3(ayat()[i]), target).ratio()
        if best is None or r > best[1]:
            best = (i, r)
    return best


# ----------------------------------------------------------------- الحديث
def hadith_entries():
    if not HADITH_JSON.exists():
        return []
    d = json.loads(HADITH_JSON.read_text(encoding="utf-8"))
    return d.get("entries") or []


def find_hadith(collection, number):
    for e in hadith_entries():
        if str(e.get("collection")) == str(collection) and int(e.get("number") or -1) == int(number):
            return e
    return None


def find_in_hadith(text):
    for e in hadith_entries():
        if match_levels(text, e.get("text") or ""):
            return e
    return None


def hadith_shingles():
    out = set()
    for e in hadith_entries():
        ws = words_of(e.get("text") or "")
        for k in range(len(ws) - 3):
            out.add((ws[k], ws[k + 1], ws[k + 2], ws[k + 3]))
    return out


# ----------------------------------------------------------------- المصدر
QURAN_HINT = ("قرآن", "قران", "آية", "ايه", "سورة", "quran")
HADITH_COLL = {
    "muslim": ("مسلم", "muslim"),
    "bukhari": ("بخاري", "bukhari"),
}


def parse_source(src):
    s = n0(src).translate(AR_DIGITS)
    if not s:
        return ("none", None)
    low = s.lower()
    has_quran_hint = any(h in s or h in low for h in QURAN_HINT)
    m = re.search(r"(\d{1,3})\s*[:.]\s*(\d{1,3})", s)
    if m and has_quran_hint:
        return ("quran", (int(m.group(1)), int(m.group(2))))
    if has_quran_hint:
        return ("bad", s)
    coll = None
    for key, (ar, en) in HADITH_COLL.items():
        if ar in s or en in low:
            coll = key
            break
    num = None
    mm = re.search(r"\d{1,5}", s)
    if mm:
        num = int(mm.group(0))
    if coll and num is not None:
        return ("hadith", (coll, num))
    return ("bad", s)


# ----------------------------------------------------------------- الاقتباسات
def declared_quotes(manifest):
    out = []
    qt = manifest.get("quoted_text") or []
    if isinstance(qt, (str, dict)):
        qt = [qt]
    sr = manifest.get("script_rules") or {}
    for i, item in enumerate(qt):
        if isinstance(item, dict):
            out.append({
                "where": f"quoted_text[{i}]",
                "text": str(item.get("text") or ""),
                "source": str(item.get("source") or ""),
                "at": str(item.get("verified_at") or item.get("at") or ""),
            })
        else:
            out.append({"where": f"quoted_text[{i}]", "text": str(item), "source": "", "at": ""})
    if len(out) == 1 and not out[0]["source"]:
        out[0]["source"] = str(sr.get("quote_source") or "")
        out[0]["at"] = str(sr.get("quote_verified_at") or "")
        if out[0]["source"]:
            out[0]["source_origin"] = "script_rules"
    return [q for q in out if n0(q["text"])]


def verify_one(q):
    text = n0(q["text"])
    src = n0(q["source"])
    kind, ref = parse_source(src)
    base = {"where": q["where"], "text": text, "source": src,
            "source_origin": q.get("source_origin")}

    if q.get("source_origin") == "script_rules":
        return dict(base, ok=False, code="SOURCE_FROM_SCRIPT_RULES",
                    detail="الاقتباس نفسه مالوش مصدر — المصدر اللي في script_rules مش كفاية: "
                           "كل اقتباس لازم يحمل source وverified_at بتاعه جوه quoted_text")

    if kind == "none":
        hit = find_in_hadith(text)
        msg = "اقتباس من غير مصدر — مفيش حاجة أتحقق منها"
        if hit:
            msg += f" (النص موجود في ملف الحديث: {hit.get('reference')} — المصدر مش مكتوب في الاقتباس)"
        return dict(base, ok=False, code="NO_SOURCE", detail=msg)

    if kind == "bad":
        return dict(base, ok=False, code="BAD_SOURCE",
                    detail=f"مصدر مش قابل للتحقق: «{src[:90]}» — لازم quran:سورة:آية أو صحيح مسلم <رقم>")

    if kind == "quran":
        surah, num = ref
        # ملاحظة: مصدر الاقتباس جه من script_rules مش من الاقتباس نفسه (بيتطبع في التقرير)
        source_text = ayah_ref(surah, num)
        refname = f"quran:{surah}:{num}"
        if source_text is None:
            return dict(base, ok=False, code="BAD_REF", ref=refname,
                        detail=f"المرجع {refname} مش موجود في المصحف")
        lvl = match_levels(text, source_text)
        if lvl:
            return dict(base, ok=True, code="OK", level=lvl, ref=refname, source_text=source_text)
        diffs = explain(text, source_text)
        if letters_ok(text, source_text):
            return dict(base, ok=False, code="TASHKEEL", ref=refname, diffs=diffs,
                        source_text=source_text,
                        detail="الحروف صح بس التشكيل مختلف عن المصدر — " + fmt_diffs(diffs))
        return dict(base, ok=False, code="MISMATCH", ref=refname, diffs=diffs,
                    source_text=source_text,
                    detail="النص مختلف عن المصدر — " + (fmt_diffs(diffs) or "مفيش تطابق"))

    coll, num = ref
    entry = find_hadith(coll, num)
    refname = f"{coll}:{num}"
    if not entry:
        return dict(base, ok=False, code="NO_ENTRY", ref=refname,
                    detail=f"مفيش مدخل لـ{refname} في ملف الحديث — لازم يتضاف بمصدره وتاريخ تحققه قبل الاستخدام")
    source_text = entry.get("text") or ""
    lvl = match_levels(text, source_text)
    if lvl:
        return dict(base, ok=True, code="OK", level=lvl, ref=entry.get("reference") or refname,
                    source_text=source_text, entry=entry.get("id"))
    diffs = explain(text, source_text)
    code = "TASHKEEL" if letters_ok(text, source_text) else "MISMATCH"
    return dict(base, ok=False, code=code, ref=entry.get("reference") or refname, diffs=diffs,
                source_text=source_text, entry=entry.get("id"),
                detail="النص مختلف عن الحديث في الملف — " + (fmt_diffs(diffs) or "مفيش تطابق"))


# ----------------------------------------------------------------- نص الصور
def image_texts(pkg, manifest):
    out = []
    for i, t in enumerate(manifest.get("screen_text") or []):
        if n0(t):
            out.append((f"screen_text[{i}]", str(t)))
    by_asset = manifest.get("screen_text_by_asset") or {}
    if isinstance(by_asset, dict):
        for asset, value in by_asset.items():
            vals = value if isinstance(value, list) else [value]
            for j, t in enumerate(vals):
                if n0(t):
                    out.append((f"screen_text_by_asset[{asset}][{j}]", str(t)))
    f = pkg / "drawn_text.json"
    if f.exists():
        try:
            d = json.loads(f.read_text(encoding="utf-8"))
        except Exception:
            d = None
        if isinstance(d, dict):
            for asset, vals in d.items():
                vals = vals if isinstance(vals, list) else [vals]
                for j, t in enumerate(vals):
                    if isinstance(t, dict):
                        t = t.get("text") or ""
                    if n0(t):
                        out.append((f"drawn_text.json:{asset}[{j}]", str(t)))
        elif isinstance(d, list):
            for j, t in enumerate(d):
                if isinstance(t, dict):
                    t = t.get("text") or ""
                if n0(t):
                    out.append((f"drawn_text.json[{j}]", str(t)))
    return out


def declared_on_screen(manifest):
    vals = []
    for t in manifest.get("screen_text") or []:
        if n0(t):
            vals.append(n2(t))
    by_asset = manifest.get("screen_text_by_asset") or {}
    if isinstance(by_asset, dict):
        for value in by_asset.values():
            for t in (value if isinstance(value, list) else [value]):
                if n0(t):
                    vals.append(n2(t))
    return vals


def _w2(s):
    """كلمات بالتشكيل (بعد توحيد الرسم) — للمقارنة على مستوى الكلمة مش الحرف."""
    return [w for w in RAW_WORD.findall(n2(s)) if ARABIC_ONLY.search(w)]


def _contains_seq(big, small):
    n = len(small)
    if n == 0 or n > len(big):
        return False
    for i in range(len(big) - n + 1):
        if big[i:i + n] == small:
            return True
    return False


def covers(a, b):
    """نص أ و نص ب: واحد فيهم جوه التاني على مستوى الكلمة (يتجاهل علامات الترقيم
    بس مش التشكيل — تشكيل مختلف = مش مغطّي)."""
    aw, bw = _w2(a), _w2(b)
    if not aw or not bw:
        return False
    return _contains_seq(bw, aw) or _contains_seq(aw, bw)


def classify_line(line):
    """نوع النص: 'quran' | 'hadith' | 'ok'."""
    ws = words_of(line)
    if not ws:
        return ("ok", None)
    if len(ws) >= 3:
        tri = trigrams()
        hit = [(ws[k], ws[k + 1], ws[k + 2]) for k in range(len(ws) - 2)
               if (ws[k], ws[k + 1], ws[k + 2]) in tri]
        if hit:
            return ("quran", {"match": hit[0], "how": "تلات كلمات متتالية من المصحف"})
    if len(ws) >= 4:
        hs = hadith_shingles()
        hit = [tuple(ws[k:k + 4]) for k in range(len(ws) - 3) if tuple(ws[k:k + 4]) in hs]
        if hit:
            return ("hadith", {"match": hit[0], "how": "أربع كلمات من حديث في الملف"})
    if len(ws) <= 4:
        forms = tashkeel_forms()
        for raw in raw_words(line):
            if len(raw) < 5 or not (HARAKAT & set(raw)):
                continue
            base = n3(raw)
            allowed = forms.get(base)
            if allowed and n2(raw) not in allowed:
                return ("quran", {"form": (raw, sorted(allowed)[:2]),
                                  "how": "نفس حروف كلمة قرآنية بتشكيل مختلف"})
    if any(m in line for m in HADITH_MARKERS):
        return ("hadith", {"how": "فيها علامة حديث"})
    return ("ok", None)


def check_image_texts(pkg, manifest, verified):
    """كل نص قرآني/حديث على صورة لازم يكون معلن في screen_text ومتحقق منه."""
    findings = []
    lines = image_texts(pkg, manifest)
    on_screen = declared_on_screen(manifest)
    quran_quotes = [v for v in verified if v.get("ok") and str(v.get("ref", "")).startswith("quran:")]
    hadith_quotes = [v for v in verified if v.get("ok") and v.get("entry")]
    seen = set()
    for where, text in lines:
        kind, info = classify_line(text)
        if kind == "ok":
            continue
        declared = any(covers(t, text) for t in on_screen)
        # التغطية بأي اقتباس متحقق منه (قرآن أو حديث): القطعة ممكن تكون من آية
        # أو من حديث، والمهم إن فيه مصدر متحقق منه بيغطيها
        covered = any(covers(v["text"], text) for v in quran_quotes + hadith_quotes)
        snippet = n0(text)[:70]
        if not declared:
            extra = ""
            if kind == "quran":
                ay = best_ayah(text)
                if ay:
                    i, ratio = ay
                    diffs = explain(text, ayat()[i])
                    if diffs:
                        extra = f" | أقرب آية (تشابه {ratio:.0%}): " + fmt_diffs(diffs)
                    else:
                        extra = f" | النص موجود في المصحف (تشابه {ratio:.0%})"
            key = ("undeclared", n2(text))
            if key not in seen:
                seen.add(key)
                findings.append({"where": where, "code": "IMAGE_UNDECLARED",
                                 "detail": f"{where}: نص ديني على الصورة مش معلن في screen_text — «{snippet}»{extra}"})
        elif not covered:
            key = ("unverified", n2(text))
            if key not in seen:
                seen.add(key)
                findings.append({"where": where, "code": "IMAGE_UNVERIFIED",
                                 "detail": f"{where}: نص ديني معلن على الصورة بس مفيش اقتباس متحقق منه بيغطيه — «{snippet}»"})
    return findings


# ----------------------------------------------------------------- الكابشنات والوصف والستوري
CAPTION_GLOBS = ("cap_*.txt", "m25_*.txt")


def caption_texts_in_pkg(pkg, manifest):
    """كل ملفات نص المنصات في الباقة: المعلنة في caption_file/caption_files
    + أي cap_*.txt أو m25_*.txt موجود (حتى لو مش معلن)."""
    names = []
    cf = manifest.get("caption_files")
    if isinstance(cf, dict):
        names += [str(k) for k in cf]
    elif isinstance(cf, list):
        names += [str(x) for x in cf]
    elif isinstance(cf, str):
        names.append(cf)
    if manifest.get("caption_file"):
        names.append(str(manifest["caption_file"]))
    for pat in CAPTION_GLOBS:
        for f in sorted(Path(pkg).glob(pat)):
            names.append(f.name)
    out, seen = [], set()
    for n in names:
        if n in seen:
            continue
        seen.add(n)
        f = Path(pkg) / n
        if f.is_file():
            out.append((n, f.read_text(encoding="utf-8", errors="replace")))
    return out


def check_caption_texts(pkg, manifest, verified):
    """كل سطر في كابشن أو وصف يوتيوب أو ستوري: نص ديني لازم يكون مغطّى باقتباس متحقق منه.
    ملف الستوري لو مش موجود = تخطّي، مش فشل."""
    findings = []
    ok_quotes = [v for v in verified if v.get("ok")]
    for name, text in caption_texts_in_pkg(pkg, manifest):
        for i, line in enumerate(text.split("\n"), 1):
            if not n0(line):
                continue
            kind, _info = classify_line(line)
            if kind == "ok":
                continue
            if any(covers(v["text"], line) for v in ok_quotes):
                continue
            snippet = n0(line)[:70]
            detail = (f"{name} سطر {i}: نص ديني في الكابشن من غير اقتباس متحقق منه "
                      f"بيغطيه — «{snippet}»")
            if kind == "quran":
                ay = best_ayah(line)
                if ay:
                    idx, ratio = ay
                    diffs = explain(line, ayat()[idx])
                    if diffs:
                        detail += f" | أقرب آية (تشابه {ratio:.0%}): " + fmt_diffs(diffs)
            findings.append({"where": f"{name}:{i}", "code": "CAPTION_UNVERIFIED", "detail": detail})
    return findings


# ----------------------------------------------------------------- فحص باقة
def check_package(pkg):
    pkg = Path(pkg)
    mf = pkg / "manifest.json"
    if not mf.exists():
        return {"package": str(pkg), "error": "مفيش manifest.json", "checked": 0, "failed": 1,
                "quotes": [], "image": [], "image_lines": 0}
    manifest = json.loads(mf.read_text(encoding="utf-8"))
    quotes = declared_quotes(manifest)
    results = [verify_one(q) for q in quotes]
    image_findings = check_image_texts(pkg, manifest, results)
    caption_findings = check_caption_texts(pkg, manifest, results)
    failed = (sum(1 for r in results if not r["ok"]) + len(image_findings)
              + len(caption_findings))
    return {
        "package": str(pkg),
        "package_id": manifest.get("package_id"),
        "checked": len(results),
        "failed": failed,
        "quotes": results,
        "image": image_findings,
        "captions": caption_findings,
        "image_lines": len(image_texts(pkg, manifest)),
        "caption_files": len(caption_texts_in_pkg(pkg, manifest)),
    }


def print_report(rep):
    print(f"\n=== {rep.get('package_id') or rep['package']} ===")
    if rep.get("error"):
        print("  خطأ:", rep["error"])
        return
    print(f"  اقتباسات مفحوصة: {rep['checked']} | فشل: {rep['failed']} "
          f"| سطور نص على الصور: {rep.get('image_lines', 0)} "
          f"| ملفات كابشن/وصف: {rep.get('caption_files', 0)}")
    for r in rep["quotes"]:
        if r["ok"]:
            origin = ""
            print(f"  ✓ {r['where']} [{r.get('level')}] {r.get('ref')} — «{r['text'][:60]}»{origin}")
        else:
            print(f"  ✗ {r['where']} [{r['code']}] {r.get('ref', '')}")
            print(f"      {r['detail']}")
            if r.get("source_text"):
                print(f"      المصدر: «{n0(r['source_text'])[:160]}»")
    for f in rep["image"] + rep.get("captions", []):
        print(f"  ✗ {f['where']} [{f['code']}]")
        print(f"      {f['detail']}")


# ----------------------------------------------------------------- الاختبار الذاتي
def _mkpkg(root, name, manifest, drawn=None, files=None):
    d = Path(root) / name
    d.mkdir(parents=True, exist_ok=True)
    (d / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
    if drawn is not None:
        (d / "drawn_text.json").write_text(json.dumps(drawn, ensure_ascii=False), encoding="utf-8")
    for fname, ftext in (files or {}).items():
        (d / fname).write_text(ftext, encoding="utf-8")
    return d


def _mutate(word):
    """تغيير حرف واحد في كلمة (للاختبار السلبي)."""
    for i, ch in enumerate(word):
        if ch not in HARAKAT and ARABIC_ONLY.match(ch):
            return word[:i] + ("\u0628" if ch != "\u0628" else "\u062A") + word[i + 1:]
    return word + "\u064E"


def _mutate_word(text, idx):
    ws = text.split()
    if len(ws) > idx:
        ws[idx] = _mutate(ws[idx])
    return " ".join(ws)


def _matn(hadith_text):
    """آخر مقطع كلمات عربي خالص من نص الحديث (المتن من غير الإسناد وعلامات الترقيم)."""
    ws = hadith_text.split()
    i = len(ws) - 1
    while i >= 0 and not ARABIC_ONLY.fullmatch(ws[i]):
        i -= 1
    run = []
    while i >= 0 and ARABIC_ONLY.fullmatch(ws[i]):
        run.append(ws[i])
        i -= 1
    return " ".join(reversed(run))


def self_test():
    ay = ayah_ref(2, 255)
    ws = ay.split()
    frag = " ".join(ws[4:10])
    frag_bad = " ".join(ws[4:7] + [_mutate(ws[7])] + ws[8:10])
    had = find_hadith("muslim", 408)
    if not had:
        raise SystemExit("ملف الحديث مفيهوش مسلم ٤٠٨ — الاختبار الذاتي مش هيشتغل")
    htext = _matn(had["text"])
    if n0(htext) not in n0(had["text"]):
        raise SystemExit("متن الحديث المستخرج مش جزء من نص المصدر — الاختبار الذاتي مش هيعتمد")
    had_bad = _mutate_word(htext, 2)
    ay28 = ayah_ref(2, 28)
    forged = None
    for w in ay28.split():
        if n3(w) == "\u062A\u0643\u0641\u0631\u0648\u0646":
            forged = w + "\u0650"  # نفس الكلمة بكسرة زيادة في الآخر
    if not forged:
        raise SystemExit("مش لاقي الكلمة اللي عليها الاختبار في ٢:٢٨ — الاختبار الذاتي مش هيعتمد")

    cases = []

    def add(name, manifest, drawn, expect, why, files=None):
        cases.append((name, manifest, drawn, expect, why, files))

    add("good_quran", {"package_id": "self-good-quran",
                       "quoted_text": [{"text": frag, "source": "quran:2:255", "verified_at": "2027-01-02"}],
                       "screen_text": [frag]}, None, True, "آية بالحرف مع مصدرها")

    add("changed_word", {"package_id": "self-changed",
                         "quoted_text": [{"text": frag_bad, "source": "quran:2:255", "verified_at": "2027-01-02"}],
                         "screen_text": [frag_bad]}, None, False, "كلمة متغيرة في آية")

    add("no_source", {"package_id": "self-nosource",
                      "quoted_text": [{"text": frag}], "screen_text": [frag]}, None, False,
        "اقتباس من غير مصدر")

    add("source_in_script_rules", {"package_id": "self-script-rules",
                                   "quoted_text": [frag],
                                   "script_rules": {"quote_source": "quran:2:255",
                                                    "quote_verified_at": "2027-01-02"},
                                   "screen_text": [frag]}, None, False,
        "مصدر الاقتباس في script_rules بس")

    add("wrong_ref", {"package_id": "self-wrongref",
                      "quoted_text": [{"text": frag, "source": "quran:3:1", "verified_at": "2027-01-02"}],
                      "screen_text": [frag]}, None, False, "مرجع غلط")

    add("image_undeclared", {"package_id": "self-image",
                             "quoted_text": [{"text": frag, "source": "quran:2:255", "verified_at": "2027-01-02"}],
                             "screen_text": []}, {"reel.mp4": [frag]}, False,
        "آية على الصورة مش في screen_text")

    if forged:
        add("forged_image", {"package_id": "self-forged", "quoted_text": [], "screen_text": []},
            {"reel.mp4": [forged]}, False, "حرف مزوّد في كلمة قرآنية على الصورة")

    add("good_hadith", {"package_id": "self-good-hadith",
                        "quoted_text": [{"text": htext, "source": "صحيح مسلم ٤٠٨", "verified_at": "2027-01-02"}],
                        "screen_text": [htext]}, None, True, "حديث من ملف الحديث بمصدره")

    add("hadith_unknown", {"package_id": "self-hadith-unknown",
                           "quoted_text": [{"text": htext, "source": "صحيح مسلم ٩٩٩٩", "verified_at": "2027-01-02"}],
                           "screen_text": [htext]}, None, False, "حديث برقم مش موجود في الملف")

    add("hadith_changed", {"package_id": "self-hadith-changed",
                           "quoted_text": [{"text": had_bad, "source": "صحيح مسلم ٤٠٨", "verified_at": "2027-01-02"}],
                           "screen_text": [had_bad]}, None, False, "كلمة متغيرة في حديث")

    cap_line = "قال رسول الله: «" + htext + "»"

    add("caption_ok_no_story", {"package_id": "self-caption-ok",
                                 "quoted_text": [{"text": htext, "source": "صحيح مسلم ٤٠٨",
                                                  "verified_at": "2027-01-02"}],
                                 "caption_files": ["cap_2045_reel.txt"]}, None, True,
        "كابشن فيه الحديث بمصدره، ومفيش ملف ستوري (تخطّي مش فشل)",
        files={"cap_2045_reel.txt": cap_line + "\nباقي ٣٨ يوم على رمضان"})

    add("caption_changed_hadith", {"package_id": "self-caption-changed",
                                   "quoted_text": [{"text": htext, "source": "صحيح مسلم ٤٠٨",
                                                    "verified_at": "2027-01-02"}],
                                   "caption_files": ["cap_2045_reel.txt"]}, None, False,
        "حديث متغير في كابشن",
        files={"cap_2045_reel.txt": "قال رسول الله: «" + had_bad + "»"})

    add("desc_no_quote", {"package_id": "self-desc-noquote", "quoted_text": [],
                          "caption_files": ["m25_shorts_desc.txt"]}, None, False,
        "حديث في وصف يوتيوب من غير اقتباس",
        files={"m25_shorts_desc.txt": cap_line})

    add("story_religious", {"package_id": "self-story", "quoted_text": [],
                            "caption_files": ["cap_1900_story.txt"]}, None, False,
        "ستوري فيها نص قرآني من غير اقتباس",
        files={"cap_1900_story.txt": frag})

    root = tempfile.mkdtemp(prefix="check-quoted-selftest-")
    ok_all = True
    print(f"=== الاختبار الذاتي ({len(cases)} حالة) ===")
    for name, manifest, drawn, expect, why, files in cases:
        pkg = _mkpkg(root, name, manifest, drawn, files)
        rep = check_package(pkg)
        if expect and rep["checked"] == 0:
            rep["failed"] = rep["failed"] + 1
            rep.setdefault("image", []).append(
                {"where": "self-test", "code": "NO_QUOTE_PARSED",
                 "detail": "الحالة المفروض تتحقق من اقتباس، والاقتباس متقريش خالص"})
        got = rep["failed"] == 0
        ok = got == expect
        ok_all = ok_all and ok
        print(f"  {'✓' if ok else '✗'} {name}: متوقع {'سليم' if expect else 'فشل'} → طلع "
              f"{'سليم' if got else 'فشل'}  ({why})")
        if not ok:
            print_report(rep)
    print(f"\nنتيجة الاختبار الذاتي: {'كله زي المتوقع' if ok_all else 'فيه حالة مش زي المتوقع'}")
    return ok_all


# ----------------------------------------------------------------- CLI
def main(argv=None):
    ap = argparse.ArgumentParser(description="مقارنة نص القرآن والحديث بالمصدر قبل النشر")
    ap.add_argument("--package", action="append", default=[], help="مسار باقة (يتكرر)")
    ap.add_argument("--self-test", action="store_true", help="حالات سلبية لازم تفشل")
    ap.add_argument("--json", action="store_true", help="خرج JSON")
    args = ap.parse_args(argv)

    if args.self_test:
        return 0 if self_test() else 1

    if not args.package:
        ap.print_help()
        return 2

    reps = [check_package(p) for p in args.package]
    if args.json:
        print(json.dumps(reps, ensure_ascii=False, indent=2, default=str))
    else:
        for r in reps:
            print_report(r)
        tot_checked = sum(r.get("checked", 0) for r in reps)
        tot_failed = sum(r.get("failed", 0) for r in reps)
        print(f"\nالإجمالي: {tot_checked} اقتباس مفحوص، {tot_failed} فشل")
    return 0 if all(r.get("failed", 1) == 0 for r in reps) else 1


if __name__ == "__main__":
    sys.exit(main())
