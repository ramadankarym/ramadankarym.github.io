#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""بوابة «الكارت بمقاسه الكامل واتشاف قبل الإرسال».

بتفحص حاجتين، مش الإحداثيات:
  ١) البكسل: المقاس بالظبط هو المطلوب، ومفيش حرف كادر مقطوع أو مغطّى.
  ٢) سجل المعاينة: لازم سجل معاينة لبصمة الملف زي ما هو على القرص — أي تعديل
     بعد المعاينة بيسقّط السجل.

الاستخدام:
  python3 tools/guards/card-render.py --package <dir>
  python3 tools/guards/card-render.py --self-test
"""
import argparse, hashlib, json, sys, tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

CAIRO = timezone(timedelta(hours=2))  # EET — القاهرة

SIZES = {"card": (1080, 1350), "story": (1080, 1920), "square": (1080, 1080), "yt": (1280, 720)}
PREVIEWS = "previews.json"


def sha256(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for c in iter(lambda: f.read(1 << 20), b""):
            h.update(c)
    return h.hexdigest()


import re as _re
SIZE_IN_NAME = _re.compile(r"_(\d{3,4})x(\d{3,4})\b")


def kind_of(name):
    """المقاس من الاسم لو مكتوب، وبعدها من الكلمة — مش من كلمة واحدة بس."""
    m = SIZE_IN_NAME.search(name.lower())
    if m:
        dims = (int(m.group(1)), int(m.group(2)))
        for k, v in SIZES.items():
            if v == dims:
                return k
        return "unknown"
    n = name.lower()
    if "story" in n: return "story"
    if "square" in n: return "square"
    if "yt_cover" in n: return "yt"
    if "card" in n: return "card"
    return None


def check_image(p, kind):
    from PIL import Image
    if kind == "unknown":
        return [f"{p.name}: المقاس المكتوب في الاسم مش من المقاسات الأربعة"]
    want = SIZES[kind]
    im = Image.open(p)
    errs = []
    if im.size != want:
        errs.append(f"{p.name}: المقاس {im.size[0]}×{im.size[1]} مش {want[0]}×{want[1]}")
    g = im.convert("L"); w, h = g.size
    edges = {
        "الأعلى": [g.getpixel((x, 0)) for x in range(0, w, max(1, w // 40))],
        "الأسفل": [g.getpixel((x, h - 1)) for x in range(0, w, max(1, w // 40))],
        "الأيسر": [g.getpixel((0, y)) for y in range(0, h, max(1, h // 40))],
        "الأيمن": [g.getpixel((w - 1, y)) for y in range(0, h, max(1, h // 40))],
    }
    for side, vals in edges.items():
        if len(set(vals)) == 1 and vals[0] in (0, 255):
            errs.append(f"{p.name}: حرف الكادر {side} فاضي/مليان تمامًا — قص أو تراكب")
    return errs


def check_package(pkg, pixel_only=False):
    pkg = Path(pkg)
    if not pkg.exists():
        return [f"مفيش مجلد {pkg}"]
    errs, records = [], {}
    rec = pkg / PREVIEWS
    if rec.exists():
        try:
            records = json.loads(rec.read_text(encoding="utf-8")).get("previews", {})
        except Exception:
            errs.append(f"{PREVIEWS} مش JSON صالح")
    images = [p for p in sorted(pkg.iterdir()) if p.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp")]
    if not images:
        return [f"مفيش صور في {pkg}"]
    for p in images:
        kind = kind_of(p.name)
        if not kind:
            continue
        errs += check_image(p, kind)
        if pixel_only:
            continue
        h = sha256(p)
        if h not in records:
            errs.append(f"{p.name}: مفيش سجل معاينة للنسخة دي (بصمة {h[:12]})")
    return errs


def self_test():
    ok = True
    def chk(n, c):
        nonlocal ok
        print(("✓ " if c else "✗ ") + n)
        ok = ok and c
    from PIL import Image, ImageDraw
    with tempfile.TemporaryDirectory() as td:
        pkg = Path(td) / "pkg"; pkg.mkdir()
        card = pkg / "page_card.png"
        im = Image.new("RGB", (1080, 1350), (10, 27, 23))
        d = ImageDraw.Draw(im); d.rectangle([80, 80, 1000, 400], fill=(228, 199, 131)); im.save(card)
        chk("من غير سجل معاينة بيترفض", any("سجل معاينة" in e for e in check_package(pkg)))
        (pkg / PREVIEWS).write_text(json.dumps({"previews": {sha256(card): {"by": "مراجع", "at": "2027-01-01"}}}, ensure_ascii=False), encoding="utf-8")
        chk("بسجل معاينة مطابق بيعدي", check_package(pkg) == [])
        d.rectangle([0, 0, 60, 60], fill=(255, 255, 255)); im.save(card)
        chk("تعديل بعد المعاينة بيسقّط السجل", any("سجل معاينة" in e for e in check_package(pkg)))
        small = pkg / "page_card_small.png"
        Image.new("RGB", (540, 675), (10, 27, 23)).save(small)
        chk("مقاس نص بيترفض", any("المقاس" in e for e in check_package(pkg)))
        small.unlink()
        im2 = Image.new("RGB", (1080, 1350), (10, 27, 23))
        ImageDraw.Draw(im2).rectangle([0, 0, 1080, 40], fill=(0, 0, 0)); im2.save(card)
        (pkg / PREVIEWS).write_text(json.dumps({"previews": {sha256(card): {"by": "m", "at": "2027-01-01"}}}, ensure_ascii=False), encoding="utf-8")
        chk("المقاس من الاسم بيتقري صح", kind_of("yt_cover_0101_1080x1920.png") == "story")
        chk("مقاس مش من الأربعة بيتكشف", kind_of("cover_999x111.png") == "unknown")
        chk("حرف الكادر المقطوع بيتمسك", any("حرف الكادر" in e for e in check_package(pkg)))
    print("card-render self-test: " + ("PASS" if ok else "FAIL"))
    return 0 if ok else 1


def record_preview(img, by, note=""):
    """تسجيل إن حد شاف الكارت بعينه — ده الدليل الوحيد المقبول لقاعدة ٣٩."""
    p = Path(img)
    if not p.exists():
        return f"مفيش صورة {p}"
    rec = p.parent / PREVIEWS
    data = {"previews": {}}
    if rec.exists():
        try:
            data = json.loads(rec.read_text(encoding="utf-8"))
            data.setdefault("previews", {})
        except Exception:
            data = {"previews": {}}
    data["previews"][sha256(p)] = {"file": p.name, "by": by,
                                  "at": datetime.now(CAIRO).isoformat(timespec="seconds"),
                                  "note": note}
    rec.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--package"); ap.add_argument("--self-test", action="store_true")
    ap.add_argument("--pixel-only", action="store_true",
                    help="فحص البكسل بس (مقاس + كادر) من غير سجل معاينة — للحالات اليدوية بس")
    ap.add_argument("--record-preview", action="store_true",
                    help="تسجيل معاينة: --file <صورة> --by <مين شافها>")
    ap.add_argument("--file"); ap.add_argument("--by"); ap.add_argument("--note", default="")
    a = ap.parse_args()
    if a.self_test:
        return self_test()
    if a.record_preview:
        if not a.file or not a.by:
            print("--record-preview محتاج --file و--by", file=sys.stderr); return 2
        err = record_preview(a.file, a.by, a.note)
        if err:
            print(err, file=sys.stderr); return 1
        print(f"✓ اتسجلت المعاينة: {Path(a.file).name} · {a.by}")
        return 0
    if not a.package:
        print("الاستخدام: --package <dir> | --record-preview --file <img> --by <id> | --self-test", file=sys.stderr); return 2
    errs = check_package(a.package, pixel_only=a.pixel_only)
    if errs:
        print(f"✗ {len(errs)} مشكلة في {a.package}:")
        for e in errs: print("   - " + e)
        return 1
    print(f"✓ كل الكروت بمقاسها الكامل ومعاينتها مسجّلة ({a.package})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
