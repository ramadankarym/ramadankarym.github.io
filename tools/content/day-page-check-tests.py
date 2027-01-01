#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""اختبار سالب لفحص صفحات الأيام.

كل حالة هنا بتكسر حاجة واحدة بس وبتتأكد إن الفحص بيسقط عليها.
من غير الاختبار ده، الفحص ممكن يبقى أخضر وهو مش بيفحص حاجة.
"""
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
CHECK = HERE / "day-page-check.py"

GOOD_NOTE = ("نص يوم سليم للاختبار، بنكتب فيه كلام كفاية عشان يعدّي شرط الطول "
             "اللي الفحص بيحطه على النص العربي. والكلام ده مش محتوى حقيقي، "
             "ده نص اختبار بيتكرر عشان نوصل لأرضية الكلمات.")
GOOD_STEPS = ["افتح المصدر واقرا الشرح كله.", "اكتب جملة واحدة فهمتها.",
              "اعمل حاجة صغيرة مرتبطة بالموضوع."]


def day(n, **over):
    d = {"day": n, "axis": 1, "kind": "hadith", "text": "نص الحديث للاختبار",
         "source_url": "https://www.dar-alifta.org/ar/fatwa/details/1/x",
         "source_title": "عنوان", "note_ar": ("نص اليوم %d: " % n) + GOOD_NOTE,
         "steps_ar": [f"خطوة {i} لليوم {n} — اقرا المصدر وطبّق." for i in range(1, 4)]}
    d.update(over)
    return d


def page(note, words_extra=200):
    filler = " ".join(["كلمة"] * words_extra)
    return ("<html><body><nav>قائمة</nav><main><h1>اليوم</h1><p>%s</p>"
            "<p>%s</p></main><footer>تذييل</footer></body></html>" % (note, filler))


def build(root, days, pages=None, count=60):
    (root / "scripts/ramadan-days").mkdir(parents=True)
    items = days if days is not None else [day(i) for i in range(1, count + 1)]
    (root / "scripts/ramadan-days/content.json").write_text(
        json.dumps({"axes": [["محور", "axis"]], "days": items}, ensure_ascii=False),
        encoding="utf-8")
    for item in items:
        n = item["day"]
        d = root / "days" / ("%02d" % n)
        d.mkdir(parents=True, exist_ok=True)
        html = (pages or {}).get(n)
        if html is None:
            html = page(item.get("note_ar") or "")
        (d / "index.html").write_text(html, encoding="utf-8")


def run(root):
    p = subprocess.run([sys.executable, str(CHECK), "--root", str(root)],
                       capture_output=True, text=True)
    return p.returncode, p.stdout + p.stderr


def main():
    cases = []

    def case(name, expect_fail, mutate):
        tmp = Path(tempfile.mkdtemp())
        try:
            items = [day(i) for i in range(1, 61)]
            pages = {}
            mutate(items, pages)
            build(tmp, items, pages)
            rc, out = run(tmp)
            ok = (rc != 0) == expect_fail
            cases.append((name, ok, rc, out.strip().splitlines()[:3]))
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    # 1) الحالة السليمة: لازم تعدّي
    case("سليم 60 يوم", False, lambda items, pages: None)
    # 2) نص اليوم فاضي
    def empty_note(items, pages):
        items[6]["note_ar"] = "  "
        pages[7] = page("")
    case("نص فاضي", True, empty_note)
    # 3) خطوتين بدل تلاتة
    def two_steps(items, pages):
        items[22]["steps_ar"] = items[22]["steps_ar"][:2]
    case("خطوتين", True, two_steps)
    # 4) مصدر مش موثّق
    def bad_source(items, pages):
        items[39]["source_url"] = "https://example.com/x"
    case("مصدر غير معتمد", True, bad_source)
    # 5) صفحة تحت أرضية الكلمات
    def short_page(items, pages):
        pages[59] = page(items[59]["note_ar"], words_extra=0)
    case("صفحة قصيرة", True, short_page)
    # 6) صفحة مش متولّدة خالص
    def missing_page(items, pages):
        pages[10] = ""
    case("صفحة فاضية", True, missing_page)
    # 9) يومين بنفس الخطوات — لازم يترفض
    def same_steps(items, pages):
        items[8]["steps_ar"] = list(items[7]["steps_ar"])
    case("يومين بنفس الخطوات", True, same_steps)
    # 8) نص فيه جملة متكررة (حشو) — لازم يترفض
    def repeated(items, pages):
        items[4]["note_ar"] = items[4]["note_ar"] + " " + items[4]["note_ar"]
        pages[5] = page(items[4]["note_ar"])
    case("نص مكرر (حشو)", True, repeated)
    # 7) يوم ناقص من البيانات
    def missing_day(items, pages):
        items.pop()
    case("يوم ناقص", True, missing_day)
    # 8) صفحة فيها نص يوم تاني (مولّد بيرندر اليوم الغلط)
    def wrong_text(items, pages):
        pages[2] = page(items[3]["note_ar"])
    case("نص يوم غلط", True, wrong_text)

    failed = [c for c in cases if not c[1]]
    for name, ok, rc, head in cases:
        print(("PASS " if ok else "FAIL ") + name + ("  (rc=%d)" % rc))
        if not ok:
            for line in head:
                print("      " + line)
    print("%d/%d" % (len(cases) - len(failed), len(cases)))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
