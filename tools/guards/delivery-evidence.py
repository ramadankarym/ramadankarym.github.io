#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""بوابة التسليم: مفيش حاجة تطلع لحمادة من غير دليل تحقق من وكيل تاني.

السجل المطلوب جنب الملف: `delivery-check.json`
  { "verifier": "agent-...", "source": "اللينك أو الملف اللي اتقرأ منه",
    "read_at": "2027-01-01T21:00:00+02:00", "result": "ok",
    "file_sha256": "<بصمة الملف اللي بيتسلّم>" }

ناقص أي حقل، أو البصمة مش مطابقة للملف، أو النتيجة مش ok = التسليم بيتوقف.

الاستخدام:
  python3 tools/guards/delivery-evidence.py --file <path> [--check delivery-check.json]
  python3 tools/guards/delivery-evidence.py --self-test
"""
import argparse, hashlib, json, sys, tempfile
from pathlib import Path

REQUIRED = ("verifier", "source", "read_at", "result", "file_sha256")


def sha256(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for c in iter(lambda: f.read(1 << 20), b""):
            h.update(c)
    return h.hexdigest()


def check(file_path, rec_path=None):
    f = Path(file_path)
    if not f.exists():
        return [f"مفيش ملف {f}"]
    if not rec_path:
        own = f.parent / (f.name + ".check.json")
        rec_path = own if own.exists() else f.parent / "delivery-check.json"
    rec_path = Path(rec_path)
    if not rec_path.exists():
        return [f"مفيش سجل تحقق ({rec_path.name}) — التسليم بيتوقف"]
    try:
        rec = json.loads(rec_path.read_text(encoding="utf-8"))
    except Exception:
        return [f"{rec_path.name} مش JSON صالح"]
    errs = [f"السجل ناقص: {k}" for k in REQUIRED if not str(rec.get(k) or "").strip()]
    if errs:
        return errs
    if rec["result"] != "ok":
        errs.append(f"نتيجة التحقق {rec['result']!r} مش 'ok'")
    if rec["file_sha256"] != sha256(f):
        errs.append("بصمة الملف مش مطابقة للسجل — الملف اتغير بعد التحقق")
    return errs


def self_test():
    ok = True
    def chk(n, c):
        nonlocal ok
        print(("✓ " if c else "✗ ") + n)
        ok = ok and c
    with tempfile.TemporaryDirectory() as td:
        f = Path(td) / "caption.txt"; f.write_text("باقي ٣٦ يوم", encoding="utf-8")
        chk("من غير سجل بيتوقف", any("مفيش سجل" in e for e in check(f)))
        rec = Path(td) / "delivery-check.json"
        rec.write_text(json.dumps({"verifier": "agent-x", "source": "https://x", "read_at": "2027-01-01T21:00:00+02:00", "result": "ok", "file_sha256": sha256(f)}), encoding="utf-8")
        chk("سجل كامل ومطابق بيعدي", check(f) == [])
        rec.write_text(json.dumps({"verifier": "", "source": "https://x", "read_at": "t", "result": "ok", "file_sha256": sha256(f)}), encoding="utf-8")
        chk("حقل ناقص بيتوقف", check(f) != [])
        rec.write_text(json.dumps({"verifier": "a", "source": "s", "read_at": "t", "result": "fail", "file_sha256": sha256(f)}), encoding="utf-8")
        chk("نتيجة مش ok بتوقف", check(f) != [])
        rec.write_text(json.dumps({"verifier": "a", "source": "s", "read_at": "t", "result": "ok", "file_sha256": "0"*64}), encoding="utf-8")
        chk("بصمة غلط بتوقف", any("بصمة" in e for e in check(f)))
        before = sha256(f)
        rec.write_text(json.dumps({"verifier": "a", "source": "s", "read_at": "t", "result": "ok", "file_sha256": before}), encoding="utf-8")
        f.write_text("اتغير", encoding="utf-8")
        chk("ملف اتغير بعد التحقق بيتوقف", any("اتغير" in e for e in check(f)))
    print("delivery-evidence self-test: " + ("PASS" if ok else "FAIL"))
    return 0 if ok else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--file"); ap.add_argument("--check")
    ap.add_argument("--self-test", action="store_true")
    a = ap.parse_args()
    if a.self_test:
        return self_test()
    if not a.file:
        print("الاستخدام: --file <path> | --self-test", file=sys.stderr); return 2
    errs = check(a.file, a.check)
    if errs:
        print("✗ التسليم موقوف:")
        for e in errs: print("   - " + e)
        return 1
    print("✓ التسليم معاه دليل تحقق من وكيل تاني")
    return 0


if __name__ == "__main__":
    sys.exit(main())
