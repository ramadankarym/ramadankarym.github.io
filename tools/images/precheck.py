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
    python3 tools/images/precheck.py --rescan <مجلد الصور>  # إعادة حكم المكتبة بقاعدة النهاردة
    python3 tools/images/precheck.py --rescan <مجلد> --write # ونكتب الحكم الجديد في المكتبة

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
    ap.add_argument("spec", nargs="?", default=None)
    ap.add_argument("--images", default=None,
                    help="مجلد الصور المولّدة (لو موجود، بتتفحص بالرؤية)")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--rescan", default=None, metavar="DIR",
                    help="مجلد الصور: يعيد حكم props لكل صورة في المكتبة بقاعدة النهاردة")
    ap.add_argument("--write", action="store_true",
                    help="مع --rescan: يكتب الحكم الجديد في library.json")
    a = ap.parse_args()

    if a.rescan:
        return rescan(a.rescan, write=a.write, as_json=a.json)
    if not a.spec:
        ap.error("لازم spec، أو --rescan <مجلد الصور>")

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


def rescan(dirpath, write=False, as_json=False):
    """إعادة حكم props لكل صورة في المكتبة اللي ملفها موجود في المجلد.

    المكتبة محفوظة بأحكام قديمة (قبل قاعدة «قزازة أو صب = block»). الصور نفسها
    مش في الريبو، فالمسح مبيحصلش غير لما الصور تبقى متاحة — ساعتها الدالة دي
    بتعيد الحكم بقاعدة النهاردة وبتقول الفرق. **مفيش كتابة غير بـ--write**،
    والحكم القديم بيفضل زي ما هو لحد ما الصورة تتفحص فعلًا.
    """
    import vision as visionmod

    lib_path = ROOT / "tools/images/library.json"
    lib = json.loads(lib_path.read_text(encoding="utf-8"))
    images = lib.get("images") or {}
    base = Path(dirpath)
    v = visionmod.provider_from_env()
    if getattr(v, "status", "unavailable") != "ready":
        msg = ("مفيش مزوّد رؤية شغّال (%s) — مش هعيد حكم بالكلام"
               % (getattr(v, "name", None) or getattr(v, "_error", "غير متاح")))
        print(msg, file=sys.stderr)
        return 2

    checked, missing, changed = 0, 0, []
    for h, entry in images.items():
        f = (entry or {}).get("file")
        p = base / f if f else None
        if not p or not p.exists():
            missing += 1
            continue
        res = propscheck.check_image(p, (entry or {}).get("drinks") or [], v)
        if res.get("status") != "ready":
            missing += 1
            continue
        new = "block" if res["problems"] else ("warn" if res["warnings"] else "clean")
        old = ((entry or {}).get("props") or {}).get("verdict")
        checked += 1
        if new != old:
            changed.append({"file": f, "old": old, "new": new,
                            "problems": res["problems"], "warnings": res["warnings"]})
            if write:
                entry["props"] = {"verdict": new, "problems": res["problems"],
                                  "warnings": res["warnings"], "provider": res.get("provider"),
                                  "detections": [{"label": t["label"], "score": t["score"]}
                                                 for t in (res.get("tags") or [])[:12]]}
    if write and changed:
        lib_path.write_text(json.dumps(lib, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    out = {"checked": checked, "missing": missing, "changed": changed, "wrote": bool(write and changed)}
    if as_json:
        print(json.dumps(out, ensure_ascii=False, indent=1))
    else:
        for c in changed:
            print(f"• {c['file']}: {c['old']} → {c['new']}")
            for x in (c["problems"] or []) + (c["warnings"] or []):
                print(f"    {x}")
        print(f"اتفحص {checked} · مش موجود {missing} · اتغيّر {len(changed)}"
              + (" (اتكتبوا)" if out["wrote"] else ""))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
