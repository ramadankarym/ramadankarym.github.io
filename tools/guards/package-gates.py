#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""بوابات الباقة اليومية: الخمسة بيشتغلوا على أي ملف بيطلع لحمادة، مش على تغييرات الريبو بس.

بيشغّل على مجلد الباقة:
  ١) رندر الكارت — المقاس + سجل المعاينة بالبصمة.
  ٢) النص حرف بحرف — لو فيه card-text.json ومصدره.
  ٣) بوابة التسليم — سجل تحقق لكل ملف بيتسلّم.
  ٤) بوابة الصور — كل صورة مسجّلة في المكتبة بالبصمة.
  ٥) الأسماء — الريبو كله نضيف من أسماء الأشخاص.

الاستخدام:
  python3 tools/guards/package-gates.py --package deliveries/2027-01-01-daily
  python3 tools/guards/package-gates.py --self-test
أكواد الخروج: 0 كله تمام · 1 فيه بوابة حمرا
"""
import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TOOLS = {
    "card-render": ["python3", "tools/guards/card-render.py", "--package"],
    "image-gate": ["python3", "tools/images/gate.py", "--verify"],
}


def run(cmd):
    p = subprocess.run(cmd, cwd=str(ROOT), capture_output=True, text=True, timeout=300)
    return p.returncode, (p.stdout + p.stderr).strip()


MIN_LIBRARY = 20  # سياسة وكيل المحتوى: تحذير تحت ٢٠ صورة، بوابة واقفة بعدها


def library_count():
    import json
    p = ROOT / "tools/images/library.json"
    try:
        return len(json.loads(p.read_text(encoding="utf-8")).get("images", {}))
    except Exception:
        return 0


def run_all(pkg, only_existing=False):
    results = []
    for name, base in TOOLS.items():
        tool = ROOT / base[1]
        if only_existing and not tool.exists():
            continue
        rc, out = run(base + [str(pkg)])
        if name == "image-gate" and rc == 0:
            n = library_count()
            if n < MIN_LIBRARY:
                out = (out + f" · مكتبة الصور {n} صورة (الهدف {MIN_LIBRARY}) — الفحص شغال، دي معلومة").strip(" ·")
        results.append((name, rc, out))
    # النص: كل نص منقول في المانيفست لازم يلاقي نفسه بالحرف في اللي المولّد سجّله
    drawn = Path(pkg) / "drawn_text.json"
    card_text = Path(pkg) / "card-text.json"
    manifest = {}
    if (Path(pkg) / "manifest.json").exists():
        try:
            manifest = json.loads((Path(pkg) / "manifest.json").read_text(encoding="utf-8"))
        except Exception:
            manifest = {}
    if drawn.exists() or card_text.exists():
        lines = []
        for p in (drawn, card_text):
            if not p.exists():
                continue
            try:
                d = json.loads(p.read_text(encoding="utf-8"))
            except Exception:
                results.append(("text-diff", 1, f"{p.name} مش JSON صالح"))
                lines = None
                break
            if isinstance(d, dict):
                for v in d.values():
                    if isinstance(v, list):
                        lines += [str(x) for x in v]
                if "source_file" in d:
                    lines += []
            elif isinstance(d, list):
                lines += [str(x) for x in d]
        if lines is not None:
            quoted = [str(q) for q in (manifest.get("quoted_text") or []) if str(q).strip()]
            joined = " ".join(lines)
            missing = [q for q in quoted if q not in joined]
            if missing:
                results.append(("text-diff", 1, "نص منقول مش موجود بالحرف في اللي اترسم: " + " · ".join(m[:40] for m in missing[:3])))
            else:
                results.append(("text-diff", 0, f"كل النصوص المنقولة ({len(quoted)}) موجودة بالحرف في {len(lines)} سطر مرسوم"))
    else:
        results.append(("text-diff", 1, "مفيش سجل نص مرسوم (drawn_text.json أو card-text.json) — مفيش مقارنة نص"))
    # التسليم: بيتوصّل لما مسار الباقة نفسه يطلع delivery-check.json
    if (Path(pkg) / "delivery-check.json").exists() or any(Path(pkg).glob("*.check.json")):
        deliverable_ext = {".txt", ".png", ".jpg", ".jpeg", ".webp", ".mp4", ".wav"}
        files = [p for p in sorted(Path(pkg).iterdir()) if p.suffix.lower() in deliverable_ext]
        missing = [t.name for t in files
                   if run(["python3", "tools/guards/delivery-evidence.py", "--file", str(t)])[0] != 0]
        results.append(("delivery-evidence", 0 if not missing else 1,
                        "كل الملفات معاها سجل تحقق" if not missing else "ناقص سجل: " + " · ".join(missing)))
    else:
        # قاعدة ١٠٣: «الدليل أو مبصليش». قبل كده كان بيتخطى، فباقة من غير دليل كانت بتعدي.
        results.append(("delivery-evidence", 1,
                        "مفيش سجل تحقق (delivery-check.json أو <file>.check.json) — التسليم بيتوقف"))

    # الأسماء: الريبو كله
    rc, out = run(["python3", "tools/guards/no-names.py"])
    results.append(("no-names", rc, out.splitlines()[-1] if out else ""))
    return results


def self_test():
    ok = True
    def chk(n, c):
        nonlocal ok
        print(("✓ " if c else "✗ ") + n)
        ok = ok and c
    from PIL import Image, ImageDraw
    import hashlib, json
    def sha(p):
        return hashlib.sha256(Path(p).read_bytes()).hexdigest()
    with tempfile.TemporaryDirectory() as td:
        pkg = Path(td) / "pkg"; pkg.mkdir()
        card = pkg / "page_card.png"
        im = Image.new("RGB", (1080, 1350), (10, 27, 23))
        ImageDraw.Draw(im).rectangle([80, 80, 1000, 400], fill=(228, 199, 131)); im.save(card)
        (pkg / "previews.json").write_text(json.dumps({"previews": {sha(card): {"by": "m", "at": "t"}}}), encoding="utf-8")
        cap = pkg / "cap.txt"; cap.write_text("باقي ٣٦ يوم", encoding="utf-8")
        (pkg / "delivery-check.json").write_text(json.dumps({"verifier": "a", "source": "s", "read_at": "t", "result": "ok", "file_sha256": sha(cap)}), encoding="utf-8")
        (pkg / "page_card.png.check.json").write_text(json.dumps({"verifier": "a", "source": "s", "read_at": "t", "result": "ok", "file_sha256": sha(card)}), encoding="utf-8")
        res = dict((n, rc) for n, rc, _ in run_all(pkg, only_existing=True))
        chk("باقة سليمة: رندر الكارت بيعدي", res.get("card-render") == 0)
        chk("باقة سليمة: التسليم بيعدي", res.get("delivery-evidence") == 0)
        (pkg / "delivery-check.json").write_text(json.dumps({"verifier": "a", "source": "s", "read_at": "t", "result": "ok", "file_sha256": "0" * 64}), encoding="utf-8")
        res = dict((n, rc) for n, rc, _ in run_all(pkg, only_existing=True))
        chk("سجل تسليم مش مطابق للملف بيفشل", res.get("delivery-evidence") == 1)
        (pkg / "delivery-check.json").unlink()
        for f in Path(pkg).glob("*.check.json"):
            f.unlink()
        res = dict((n, rc) for n, rc, _ in run_all(pkg, only_existing=True))
        chk("من غير سجل تسليم خالص: البوابة بتوقف", res.get("delivery-evidence") == 1)
        im2 = Image.new("RGB", (540, 675), (10, 27, 23)); im2.save(card)
        res = dict((n, rc) for n, rc, _ in run_all(pkg, only_existing=True))
        chk("مقاس غلط بيفشل البوابة", res.get("card-render") == 1)
        # النص: نص منقول لازم يلاقي نفسه بالحرف في اللي اترسم
        (pkg / "manifest.json").write_text(json.dumps({"quoted_text": ["إِنَّ مَعَ الْعُسْرِ يُسْرًا"]}), encoding="utf-8")
        (pkg / "drawn_text.json").write_text(json.dumps({"card.png": ["إِنَّ مَعَ الْعُسْرِ يُسْرًا"]}), encoding="utf-8")
        res = dict((n, rc) for n, rc, _ in run_all(pkg, only_existing=True))
        chk("نص منقول مطابق للرسم بيعدي", res.get("text-diff") == 0)
        (pkg / "drawn_text.json").write_text(json.dumps({"card.png": ["ان مع العسر يسرا"]}), encoding="utf-8")
        res = dict((n, rc) for n, rc, _ in run_all(pkg, only_existing=True))
        chk("نص مرسوم مش مطابق للمصدر بيفشل", res.get("text-diff") == 1)
        (pkg / "drawn_text.json").unlink()
        res = dict((n, rc) for n, rc, _ in run_all(pkg, only_existing=True))
        chk("من غير سجل نص مرسوم: بيفشل", res.get("text-diff") == 1)
    print("package-gates self-test: " + ("PASS" if ok else "FAIL"))
    return 0 if ok else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--package")
    ap.add_argument("--self-test", action="store_true")
    a = ap.parse_args()
    if a.self_test:
        return self_test()
    if not a.package:
        print("الاستخدام: --package <dir> | --self-test", file=sys.stderr)
        return 2
    results = run_all(a.package)
    red = [n for n, rc, _ in results if rc != 0]
    skipped = [n for n, rc, out in results if rc == 0 and out.startswith(("متخطّى", "تحذير"))]
    for name, rc, out in results:
        if rc != 0:
            mark = "✗"
        elif name in skipped:
            mark = "—"
        else:
            mark = "✓"
        print(f"{mark} {name}" + (f" — {out.splitlines()[0]}" if name in skipped and out else ""))
        if rc != 0:
            for line in out.splitlines()[:8]:
                print("    " + line)
    passed = len(results) - len(red) - len(skipped)
    print(f"بوابات الباقة: {passed} عدّوا · {len(skipped)} متخطّى · {len(red)} فشلوا")
    return 0 if not red else 1


if __name__ == "__main__":
    sys.exit(main())
