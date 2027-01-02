#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""فحص التليفون والعنوان والسكن — القاعدة ٧ في AGENTS.md.

القاعدة: «التليفون والعنوان والسكن ممنوعين في أي مكان ودايمًا، من غير أي استثناء.»
وكانت مكتوبة ومش متفرضة: `no-names.py` بيدوّر على **أسماء** بس، مش على رقم
تليفون ولا عنوان.

**الفحص ده تحذيري بالقصد، مش بوابة.** الإيجاب الكاذب على كلام حمادة أسوأ من
مفيش فحص، فأي نتيجة مش مؤكدة بتطلع تحذير والفحص بيكمّل. `--strict` بيحوّل
التحذير لفشل، ومحدش بيستخدمه غير لما يتقرر.

اللي بيتفحص:
  ١) أرقام تليفون مصرية: ٠١xxxxxxxxx · +٢٠ · ٠٠٢٠ · بأي فواصل.
  ٢) عناوين: كلمة سكن (شارع/ش/عمارة/الدور/شقة/بلوك) قريبة من رقم.
  ٣) إحداثيات جغرافية في مدى مصر.
  ٤) اسم مركز/قرية/محافظة **مقرون** بكلمة سكن — المحافظة لوحدها مش تسريب.
  ٥) إيميلات شخصية: المسموح `zekase2020@gmail.com`، وأي إيميل شخصي تاني تحذير.

الاستخدام:
  python3 tools/guards/pii.py                 # تحذيرات، خروج 0
  python3 tools/guards/pii.py --strict        # تحذيرات = خروج 1
  python3 tools/guards/pii.py --self-test
"""
import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SKIP_DIRS = {".git", "node_modules", "__pycache__", "_site", "parked", "vendor"}
TEXT_EXT = {".html", ".json", ".js", ".mjs", ".css", ".md", ".txt", ".xml", ".svg", ".yml", ".yaml", ".py", ".webmanifest"}

# المسموح: إيميل المشروع (قرار حمادة)، وإيميلات البوتات والمنصات.
ALLOWED_EMAILS = {
    "zekase2020@gmail.com",
    "noreply@github.com",
    "actions@github.com",
    "agent@instinct.local",
    "ramadankareem@mail.instinct.com",
    # رقم المشروع (قرار حمادة ٢ يناير ٢٠٢٧) — مش رقم شخصي. الرقم القديم مش هنا بقصد.
    "201153241150",
    "01153241150",
    "+201153241150",
}
ALLOWED_PHONES = {"201153241150", "01153241150", "0115324115"}
ALLOWED_EMAIL_DOMAINS = {
    "users.noreply.github.com",
    "github.com",
    "example.com",
    "example.org",
    "ramadankarym.github.io",
    "schema.org",
    "w3.org",
    "sentry.io",
}

# كلمات السكن — لازم تكون قريبة من رقم أو من اسم مكان
HOME_WORDS = ["شارع", "ش ", "ش.", "عمارة", "عقار", "الدور", "دور ", "شقة", "بلوك", "مدخل", "الطابق", "عزبة"]
# أسماء أماكن مصرية — الاقتران بالسكن هو التسريب، مش الاسم لوحده
PLACES = [
    "دكرنس", "ميت غمر", "ميت غامر", "المنصورة", "طلخا", "أجا", "السنبلاوين", "شربين", "بلقاس",
    "الدقهلية", "الغربية", "الشرقية", "القليوبية", "البحيرة", "كفر الشيخ", "دمياط", "الإسكندرية",
    "الجيزة", "القاهرة", "الفيوم", "بني سويف", "المنيا", "أسيوط", "سوهاج", "قنا", "الأقصر", "أسوان",
]

PHONE = re.compile(r"(?<!\d)(?:\+?20|0020|0)?1[0125]\d{8}(?!\d)")
PHONE_SPACED = re.compile(r"(?<!\d)(?:\+?20|0020|0)?1[0125][\s\-]\d{4}[\s\-]?\d{4}(?!\d)")
ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩"
COORDS = re.compile(r"\b(?:2[2-9]|3[01])\.\d{5,}\s*[,،]\s*(?:2[4-9]|3[0-7])\.\d{5,}\b")
EMAIL = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")
# كلمة سكن متبوعة برقم في نفس السطر — «شارع» لوحدها أو «مش» مش عنوان
ADDRESS = re.compile(
    r"(?:(?<![\u0621-\u064A])(?:شارع|عمارة|عقار|شقة|الطابق|الدور|عزبة)(?![\u0621-\u064A])"
    r"[^\n]{0,12}?\d"
    r"|(?<![\u0621-\u064A])ش\.\s*\d)"
)
SHELTER = ["ساكن", "أسكن", "بيتنا", "منزلنا", "محل سكن", "عنواني"]


def to_western(s):
    return s.translate(str.maketrans(ARABIC_DIGITS, "0123456789"))


def near(line, idx, words, window=40):
    lo, hi = max(0, idx - window), min(len(line), idx + window)
    chunk = line[lo:hi]
    return any(w in chunk for w in words)


def scan_text(text, rel):
    """يرجّع قائمة (نوع، سطر، مقتطف) — مقتطف من غير الرقم نفسه."""
    out = []
    for n, line in enumerate(text.splitlines(), 1):
        flat = to_western(line)
        for rx in (PHONE, PHONE_SPACED):
            for m in rx.finditer(flat):
                if re.sub(r"\D", "", m.group(0)) in ALLOWED_PHONES:
                    continue
                around = flat[max(0, m.start() - 6):m.end() + 6]
                if re.search(r"[0-9a-fA-F]{6}", around.replace(m.group(0), "")):
                    continue  # جوه هاش أو توكن
                out.append(("تليفون", n, flat[max(0, m.start() - 25):m.start()].strip()[-25:] + "…"))
        for m in COORDS.finditer(flat):
            out.append(("إحداثيات", n, flat[max(0, m.start() - 20):m.start()].strip()[-20:]))
        for m in ADDRESS.finditer(flat):
            out.append(("عنوان", n, flat[m.start():m.start() + 40].strip()))
        for p in PLACES:
            i = flat.find(p)
            if i < 0:
                continue
            if near(flat, i, SHELTER, 45):
                out.append(("مكان + سكن", n, flat[max(0, i - 25):i + 35].strip()))
                break
        for m in EMAIL.finditer(line):
            addr = m.group(0).lower()
            if addr in ALLOWED_EMAILS:
                continue
            domain = addr.split("@", 1)[1]
            if domain in ALLOWED_EMAIL_DOMAINS or domain.endswith(".noreply.github.com"):
                continue
            if re.match(r"^(info|support|contact|hello|admin|noreply|no-reply)@", addr):
                continue
            out.append(("إيميل شخصي", n, addr))
    return out


def walk(root):
    for p in sorted(root.rglob("*")):
        if any(part in SKIP_DIRS for part in p.parts):
            continue
        if p.name == "pii.py":
            continue
        if p.is_file() and p.suffix.lower() in TEXT_EXT:
            yield p


def run(root, strict=False):
    findings = []
    for p in walk(root):
        try:
            text = p.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        for kind, line, where in scan_text(text, p.relative_to(root).as_posix()):
            findings.append((p.relative_to(root).as_posix(), kind, line, where))
    if not findings:
        print("✓ مفيش تليفون ولا عنوان ولا سكن ولا إيميل شخصي في أي ملف بيتنشر")
        return 0
    by_kind = {}
    for f in findings:
        by_kind[f[1]] = by_kind.get(f[1], 0) + 1
    print(f"⚠ {len(findings)} احتمال — " + " · ".join(f"{k}: {v}" for k, v in sorted(by_kind.items())))
    for rel, kind, line, where in findings[:40]:
        print(f"   {rel}:{line} [{kind}] …{where}")
    if len(findings) > 40:
        print(f"   … و{len(findings) - 40} كمان")
    if strict:
        print("✗ --strict: أي احتمال = فشل")
        return 1
    print("الفحص تحذيري: مفيش فشل. راجع الاحتمالات دي بالعين — مش كلها تسريب.")
    return 0


def self_test():
    ok = True

    def chk(name, cond):
        nonlocal ok
        print(("✓ " if cond else "✗ ") + name)
        ok = ok and cond

    hits = scan_text("اتصل بي على ٠١٠٦٨٢٧٦٣٨٢ لو محتاج", "t")
    chk("رقم مصري بأرقام عربية بيتكشف", any(h[0] == "تليفون" for h in hits))
    hits = scan_text("phone +201068276382", "t")
    chk("رقم بصيغة +٢٠ بيتكشف", any(h[0] == "تليفون" for h in hits))
    hits = scan_text("ساكن في شارع النيل رقم ١٢، الدور التالت", "t")
    chk("عنوان فيه شارع ورقم بيتكشف", any(h[0] == "عنوان" for h in hits))
    hits = scan_text("ميت غمر · الدقهلية — بيتنا هناك", "t")
    chk("مكان مقرون بسكن بيتكشف", any(h[0] == "مكان + سكن" for h in hits))
    hits = scan_text("مواقيت الصلاة في الدقهلية والمنصورة", "t")
    chk("اسم محافظة لوحده مش تسريب", not hits)
    hits = scan_text("كلمنا على ٠١١٥٣٢٤١١٥٠ أو 201153241150", "t")
    chk("رقم المشروع مسموح (بأرقام عربية ولاتينية)", not hits)
    hits = scan_text("كلمني على 01068276382", "t")
    chk("الرقم القديم لسه ممنوع", any(h[0] == "تليفون" for h in hits))
    hits = scan_text("كلمني على zekase2020@gmail.com", "t")
    chk("إيميل المشروع مسموح", not hits)
    hits = scan_text("راسلني على ahmed.personal@gmail.com", "t")
    chk("إيميل شخصي تاني بيتكشف", any(h[0] == "إيميل شخصي" for h in hits))
    hits = scan_text("إحداثيات: 31.040912, 31.378534", "t")
    chk("إحداثيات في مدى مصر بتتكشف", any(h[0] == "إحداثيات" for h in hits))
    hits = scan_text("العداد 36 يوم · ٢٤ رجب · ١٤٤٨", "t")
    chk("أرقام عادية مش بتتقرا تليفون", not hits)
    hits = scan_text("شارع محمد محمود في القاهرة الفاطمية — تاريخ", "t")
    chk("«شارع» في سياق تاريخي من غير رقم مش تسريب", not any(h[0] == "عنوان" for h in hits))
    print("pii self-test: " + ("PASS" if ok else "FAIL"))
    return 0 if ok else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--strict", action="store_true")
    ap.add_argument("--self-test", action="store_true")
    a = ap.parse_args()
    if a.self_test:
        return self_test()
    return run(ROOT, a.strict)


if __name__ == "__main__":
    sys.exit(main())
