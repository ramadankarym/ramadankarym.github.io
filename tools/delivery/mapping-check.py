#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""فحص MAPPING.txt — البصمات اللي فيها لازم تطابق الملفات فعلًا.

السبب: MAPPING.txt معفى من فحص «الملفات غير المعلنة» في gate.py، ومفيش أي
حاجة كانت بتتأكد إن البصمة المكتوبة هي بصمة الملف. يعني سطر غلط = فحص بيكدب.
لُقى في باقة ١ يناير: ٦ سطور بصماتهم مش مطابقة (الكابشنات الخمسة + reel.mp4).

الاستخدام:
  python3 tools/delivery/mapping-check.py --check-all
  python3 tools/delivery/mapping-check.py --check deliveries/2027-01-01-daily
  python3 tools/delivery/mapping-check.py --fix   deliveries/2027-01-01-daily
  python3 tools/delivery/mapping-check.py --self-test
أكواد الخروج: 0 سليم · 1 فيه مخالفة · 2 استخدام غلط
"""
import argparse
import hashlib
import re
import sys
import tempfile
from pathlib import Path

# سطر بصمة: اسم الملف ثم ٦٤ حرف hex
LINE = re.compile(r'^(\s*)(\S+)(\s+)([0-9a-f]{64})(.*)$')


def sha256(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def scan(pkg):
    """يرجّع (سطور, [(رقم السطر, الاسم, المكتوب, الحقيقي)])"""
    pkg = Path(pkg)
    mapping = pkg / "MAPPING.txt"
    if not mapping.exists():
        return [], [], f"مفيش MAPPING.txt في {pkg}"
    lines = mapping.read_text(encoding="utf-8").splitlines()
    bad, seen = [], 0
    for i, line in enumerate(lines):
        m = LINE.match(line)
        if not m:
            continue
        seen += 1
        name, written = m.group(2), m.group(4)
        f = pkg / name
        if not f.exists():
            bad.append((i, name, written, "الملف مش موجود"))
            continue
        real = sha256(f)
        if real != written:
            bad.append((i, name, written, real))
    if seen == 0:
        return lines, [], "MAPPING.txt مفيهوش أي سطر بصمة"
    return lines, bad, None


def cmd_check(pkg):
    _lines, bad, err = scan(pkg)
    if err:
        print(f"✗ {err}")
        return 1
    if bad:
        print(f"✗ {len(bad)} سطر بصمتهم مش مطابقة للملفات في {pkg}:")
        for i, name, written, real in bad:
            print(f"   سطر {i+1}: {name}")
            print(f"      مكتوب: {written}")
            print(f"      حقيقي: {real}")
        print("   الإصلاح: python3 tools/delivery/mapping-check.py --fix " + str(pkg))
        return 1
    print(f"✓ بصمات MAPPING.txt مطابقة للملفات ({pkg})")
    return 0


def cmd_fix(pkg):
    pkg = Path(pkg)
    lines, bad, err = scan(pkg)
    if err:
        print(f"✗ {err}")
        return 1
    if not bad:
        print("مفيش حاجة تتصلح — البصمات مطابقة أصلًا")
        return 0
    by_line = {i: real for i, _n, _w, real in bad if real != "الملف مش موجود"}
    missing = [n for _i, n, _w, real in bad if real == "الملف مش موجود"]
    out = []
    for i, line in enumerate(lines):
        if i in by_line:
            m = LINE.match(line)
            line = m.group(1) + m.group(2) + m.group(3) + by_line[i] + m.group(5)
        out.append(line)
    (pkg / "MAPPING.txt").write_text("\n".join(out) + "\n", encoding="utf-8")
    print(f"✓ اتصلح {len(by_line)} سطر")
    for n in missing:
        print(f"   ! {n}: الملف مش موجود — السطر اتساب زي ما هو")
    return 0 if not missing else 1


# الفحص ساري من تاريخ إدخاله (نمط INTRODUCED في gate.py). الباقات اللي اتنشرت
# قبله خلصت — سجلها بيسجل اللي حصل، ومفيش تعديل على deliveries/ قديمة، ولا حتى
# تصحيح بصمة. (قرار Main ٢ يناير ٢٠٢٧.)
MAPPING_CHECK_FROM = "2027-01-02"


def cmd_check_all(root="deliveries"):
    """بيمشي على الباقات اللي من تاريخ إدخال الفحص وبعده."""
    dirs = sorted(p for p in Path(root).glob("*/") if (p / "MAPPING.txt").exists())
    if not dirs:
        print(f"✗ مفيش أي باقة فيها MAPPING.txt تحت {root}/")
        return 1
    in_scope, skipped = [], []
    for d in dirs:
        m = re.search(r"(\d{4}-\d{2}-\d{2})", d.name)
        day = m.group(1) if m else None
        (in_scope if (day is None or day >= MAPPING_CHECK_FROM) else skipped).append(d)
    bad = 0
    for d in in_scope:
        rc = cmd_check(d)
        bad += 1 if rc else 0
    if skipped:
        print(f"• {len(skipped)} باقة قبل {MAPPING_CHECK_FROM} — مش منطبق عليها (اتنشرت خلصت)")
    print(f"mapping-check: {len(in_scope) - bad}/{len(in_scope)} باقة بصماتها مطابقة")
    return 0 if bad == 0 else 1


def self_test():
    ok = True
    def chk(name, cond):
        nonlocal ok
        print(("✓ " if cond else "✗ ") + name)
        ok = ok and cond
    with tempfile.TemporaryDirectory() as td:
        pkg = Path(td) / "pkg"
        pkg.mkdir()
        (pkg / "a.txt").write_text("hello", encoding="utf-8")
        (pkg / "b.mp4").write_bytes(b"\x00\x01\x02")
        good = sha256(pkg / "a.txt")
        (pkg / "MAPPING.txt").write_text(f"a.txt  {good}\n", encoding="utf-8")
        chk("بصمة صح بتعدي", cmd_check(pkg) == 0)
        (pkg / "MAPPING.txt").write_text("a.txt  " + "0" * 64 + "\n", encoding="utf-8")
        chk("بصمة غلط بتتمسك", cmd_check(pkg) == 1)
        chk("--fix بيصلحها", cmd_fix(pkg) == 0)
        chk("وبعد الإصلاح بتعدي", cmd_check(pkg) == 0)
        (pkg / "MAPPING.txt").write_text("a.txt  " + good + "\nghost.txt  " + "1" * 64 + "\n", encoding="utf-8")
        chk("ملف مش موجود بيتكشف", cmd_check(pkg) == 1)
        (pkg / "MAPPING.txt").write_text("مفيش بصمات هنا\n", encoding="utf-8")
        chk("ملف من غير بصمات بيتكشف", cmd_check(pkg) == 1)
        (Path(td) / "empty").mkdir()
        chk("مجلد من غير MAPPING بيتكشف", cmd_check(Path(td) / "empty") == 1)
    print("mapping-check self-test: " + ("PASS" if ok else "FAIL"))
    return 0 if ok else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check")
    ap.add_argument("--check-all", action="store_true")
    ap.add_argument("--fix")
    ap.add_argument("--self-test", action="store_true")
    a = ap.parse_args()
    if a.self_test:
        return self_test()
    if a.check_all:
        return cmd_check_all()
    if a.check:
        return cmd_check(a.check)
    if a.fix:
        return cmd_fix(a.fix)
    print("الاستخدام: --check <dir> | --fix <dir> | --self-test", file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main())
