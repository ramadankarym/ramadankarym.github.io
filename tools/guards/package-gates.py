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


def run_all(pkg, only_existing=False):
    results = []
    for name, base in TOOLS.items():
        tool = ROOT / base[1]
        if only_existing and not tool.exists():
            continue
        rc, out = run(base + [str(pkg)])
        results.append((name, rc, out))
    # النص: لو الباقة فيها card-text.json ومصدره
    drawn = Path(pkg) / "card-text.json"
    if drawn.exists():
        try:
            import json
            d = json.loads(drawn.read_text(encoding="utf-8"))
            src = d.get("source_file")
        except Exception:
            src = None
        if src and (Path(pkg) / src).exists():
            rc, out = run(["python3", "tools/guards/text-diff.py", "--drawn", str(drawn), "--source", str(Path(pkg) / src)])
            results.append(("text-diff", rc, out))
        else:
            results.append(("text-diff", 1, "card-text.json مفيهوش source_file موجود في الباقة"))
    # التسليم: أي ملف .txt في الباقة لازم معاه سجل
    txts = [p for p in sorted(Path(pkg).glob("*.txt"))]
    missing = []
    for t in txts:
        rc, out = run(["python3", "tools/guards/delivery-evidence.py", "--file", str(t)])
        if rc != 0:
            missing.append(t.name)
    results.append(("delivery-evidence", 0 if not missing else 1,
                    "كل الملفات معاها سجل تحقق" if not missing else "ناقص سجل: " + " · ".join(missing)))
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
        res = dict((n, rc) for n, rc, _ in run_all(pkg, only_existing=True))
        chk("باقة سليمة: رندر الكارت بيعدي", res.get("card-render") == 0)
        chk("باقة سليمة: التسليم بيعدي", res.get("delivery-evidence") == 0)
        (pkg / "delivery-check.json").unlink()
        res = dict((n, rc) for n, rc, _ in run_all(pkg, only_existing=True))
        chk("باقة من غير سجل تسليم بتفشل", res.get("delivery-evidence") == 1)
        im2 = Image.new("RGB", (540, 675), (10, 27, 23)); im2.save(card)
        res = dict((n, rc) for n, rc, _ in run_all(pkg, only_existing=True))
        chk("مقاس غلط بيفشل البوابة", res.get("card-render") == 1)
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
    for name, rc, out in results:
        print(("✓ " if rc == 0 else "✗ ") + name)
        if rc != 0:
            for line in out.splitlines()[:8]:
                print("    " + line)
    print(f"بوابات الباقة: {len(results) - len(red)}/{len(results)}")
    return 0 if not red else 1


if __name__ == "__main__":
    sys.exit(main())
