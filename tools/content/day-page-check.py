#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""فحص صفحات الأيام الستين.

العيب اللي الفحص ده بيمسكه: صفحات أيام اتولّدت بنص ناقص أو من غير خطوات
أو من غير مصدر، وعدّت الفحص القديم لأن الفحص القديم مكانش بيبص على المحتوى
أصلًا. والشرط الحقيقي مش عدد الكلمات لوحده — الكلمات مجرد أرضية تمنع
الصفحة الفاضية؛ اللي بيثبت إن الصفحة ليها محتوى هو: نص عربي مكتوب،
وتلات خطوات، ومصدر موثّق، والصفحة المتولّدة مطابقة للبيانات.

الاستخدام:
    python3 tools/content/day-page-check.py [--root DIR]

بيقرا الملفات المتولّدة والمحفوظة في الريبو (مش بيرندر حاجة)،
فلو المولّد طلّع صفحة ناقصة الفحص بيسقط.
"""
import argparse
import json
import re
import sys
from pathlib import Path

MIN_WORDS = 200          # أرضية منع الصفحات الفاضية
MIN_NOTE_CHARS = 80      # نص اليوم لازم يكون نص فعلي مش سطر
MIN_STEP_CHARS = 15
SHINGLE = 6               # أي ٦ كلمات بتتكرر جوه نفس النص = حشو
ALLOWED_HOSTS = ("dar-alifta.org",)


def visible_words(html):
    m = re.search(r"<main\b.*?</main>", html, re.S | re.I)
    body = m.group(0) if m else html
    body = re.sub(r"<(script|style)\b.*?</\1>", " ", body, flags=re.S | re.I)
    body = re.sub(r"<[^>]+>", " ", body)
    body = re.sub(r"&[a-zA-Z]+;|&#\d+;", " ", body)
    return [w for w in body.split() if re.search(r"[\u0600-\u06FF]", w)]


def check(root):
    root = Path(root)
    data_path = root / "scripts/ramadan-days/content.json"
    days_dir = root / "days"
    errors = []

    if not data_path.exists():
        return ["مفيش ملف البيانات: %s" % data_path]
    try:
        data = json.loads(data_path.read_text(encoding="utf-8"))
    except Exception as exc:                                  # noqa: BLE001
        return ["ملف البيانات مش JSON صالح: %s" % exc]

    days = data.get("days") or []
    if len(days) != 60:
        errors.append("عدد الأيام %d مش 60" % len(days))

    seen = set()
    for item in days:
        day = item.get("day")
        if not isinstance(day, int) or not 1 <= day <= 60:
            errors.append("يوم برقم غلط: %r" % (day,))
            continue
        if day in seen:
            errors.append("اليوم %d مكرر" % day)
        seen.add(day)
        tag = "اليوم %02d" % day

        note = (item.get("note_ar") or "").strip()
        if len(note) < MIN_NOTE_CHARS:
            errors.append("%s: نص عربي ناقص (%d حرف)" % (tag, len(note)))

        words = note.split()
        repeats = set()
        for i in range(len(words) - SHINGLE + 1):
            sh = " ".join(words[i:i + SHINGLE])
            if note.count(sh) > 1:
                repeats.add(sh)
        if repeats:
            errors.append("%s: جملة متكررة في النص (حشو): %s"
                          % (tag, next(iter(sorted(repeats)))))

        steps = item.get("steps_ar") or []
        if not isinstance(steps, list) or len(steps) != 3:
            errors.append("%s: عدد الخطوات %s مش 3" % (tag, len(steps) if isinstance(steps, list) else "؟"))
        else:
            for i, step in enumerate(steps, 1):
                if len((step or "").strip()) < MIN_STEP_CHARS:
                    errors.append("%s: الخطوة %d فاضية أو قصيرة" % (tag, i))

        url = (item.get("source_url") or "").strip()
        if not url.startswith("https://"):
            errors.append("%s: مصدر مش https" % tag)
        elif not any(host in url for host in ALLOWED_HOSTS):
            errors.append("%s: مصدر من نطاق غير معتمد" % tag)

        if item.get("kind") == "ayah":
            if not isinstance(item.get("surah"), int) or not isinstance(item.get("verse"), int):
                errors.append("%s: آية من غير سورة/رقم آية" % tag)
        elif item.get("kind") == "hadith":
            if not (item.get("text") or "").strip():
                errors.append("%s: حديث من غير نص" % tag)
        else:
            errors.append("%s: نوع غير معروف %r" % (tag, item.get("kind")))

        page = days_dir / ("%02d" % day) / "index.html"
        if not page.exists():
            errors.append("%s: الصفحة مش متولّدة (%s)" % (tag, page))
            continue
        html = page.read_text(encoding="utf-8")
        wc = len(visible_words(html))
        if wc < MIN_WORDS:
            errors.append("%s: %d كلمة، والحد الأدنى %d" % (tag, wc, MIN_WORDS))
        # الصفحة المتولّدة لازم تحمل نص اليوم نفسه، مش نص يوم تاني
        if note[:25] not in html:
            errors.append("%s: الصفحة مش فيها نص اليوم من البيانات" % tag)

    # خطوات اليوم لازم تخص اليوم: ممنوع يومين بنفس التلات خطوات
    by_steps = {}
    for item in days:
        key = tuple(item.get("steps_ar") or [])
        if len(key) == 3:
            by_steps.setdefault(key, []).append(item.get("day"))
    for key, ds in by_steps.items():
        if len(ds) > 1:
            errors.append("أيام بنفس الخطوات: %s" % ", ".join(map(str, sorted(ds))))

    missing = sorted(set(range(1, 61)) - seen)
    if missing:
        errors.append("أيام ناقصة من البيانات: %s" % ", ".join(map(str, missing)))
    return errors


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=str(Path(__file__).resolve().parents[2]))
    args = ap.parse_args()
    errors = check(args.root)
    if errors:
        print("فحص صفحات الأيام: %d مشكلة" % len(errors))
        for e in errors:
            print("  - " + e)
        return 1
    print("فحص صفحات الأيام: 60 يوم سليمين (نص + 3 خطوات + مصدر + صفحة متولّدة)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
