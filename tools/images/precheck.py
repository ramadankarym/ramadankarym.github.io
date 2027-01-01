#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""الفحص اللي بيشتغل قبل التوليد — على الـspec، مش بعد ما الصورة تتعمل.

ده المدخل الوحيد اللي بيتنادى من خط البناء، عشان ما يبقاش الفحص حبر على ورق
في README وسكربت مش موجود في الريبو.

بيشغّل تلات طبقات:
  ١) props + drinks المعلنة (tools/props.py)
  ٢) وقت اليوم لكل سطر (tools/timeofday.py)
  ٣) الرؤية (YOLO/Azure) لو الصور موجودة — warn لحد ما المكتبة تكبر

الاستخدام:
    python3 tools/images/precheck.py spec.json --images deliveries/<date>-daily
    python3 tools/images/precheck.py spec.json            # من غير صور = إعلان بس

أكواد الخروج: 0 عدّى · 1 فيه مخالفة · 2 استخدام غلط
"""
import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))

import props as propscheck      # noqa: E402
import timeofday as tod         # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("spec")
    ap.add_argument("--images", default=None,
                    help="مجلد الصور المولّدة (لو موجود، بتتفحص بالرؤية)")
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args()

    data = json.loads(Path(a.spec).read_text(encoding="utf-8"))
    items = data.get("slides") if isinstance(data, dict) else data
    problems, warnings = [], []

    # ١+٣) الإعلان + الرؤية
    res = propscheck.check_all(items, images_dir=a.images)
    problems += res["problems"]
    warnings += res.get("warnings") or []

    # ٢) وقت اليوم — قايمة مقفولة، والصور لازم تكون موجودة لو اتحدد مجلد
    for it in items or []:
        if not isinstance(it, dict):
            continue
        key = it.get("key") or it.get("out") or "?"
        t = (it.get("time_of_day") or "").strip()
        if not t:
            problems.append(f"{key}: مفيش time_of_day")
            continue
        if t.lower() not in tod.ALLOWED_TIMES:
            problems.append(f"{key}: وقت غير معروف «{t}» — القايمة: "
                            + " · ".join(tod.ALLOWED_TIMES))
            continue
        if a.images:
            rel = it.get("out") or (key + ".png")
            fpath = Path(a.images) / rel
            if not fpath.exists():
                problems.append(f"{key}: الصورة مش موجودة للفحص ({rel})")
                continue
            r = tod.check(fpath, t)
            if r["verdict"] == "fail":
                problems.append(f"{key}: {r['reason']}")

    if a.json:
        print(json.dumps({"ok": not problems, "problems": problems,
                          "warnings": warnings}, ensure_ascii=False, indent=1))
    else:
        for p in problems:
            print("✗", p)
        for w in warnings:
            print("⚠", w)
        print("عدّى" if not problems else f"{len(problems)} مخالفة — مفيش توليد قبل ما تتصلح")
    return 0 if not problems else 1


if __name__ == "__main__":
    raise SystemExit(main())
