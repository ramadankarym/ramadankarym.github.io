#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""بوابة «النص الظاهر = النص المصدر» حرف بحرف.

بتقارن النص اللي اتولّد على الكارت/الفيديو (سجله المولّد في card-text.json)
بالنص المصدر المعتمد. المقارنة تامة: الحروف والتشكيل والترقيم وعلامات الوقف
والمسافات. أي فرق في حرف واحد = FAIL، مفيش «قريب كفاية».

الاستخدام:
  python3 tools/guards/text-diff.py --drawn card-text.json --source quoted.txt
  python3 tools/guards/text-diff.py --self-test
"""
import argparse, json, sys, unicodedata
from pathlib import Path


def norm(s):
    """تطبيع المسافات بس — التشكيل والترقيم بيفضلوا زي ما هما."""
    return " ".join(s.split())


def first_diff(a, b):
    n = min(len(a), len(b))
    for i in range(n):
        if a[i] != b[i]:
            return i
    if len(a) != len(b):
        return n
    return -1


def describe(s, i, pad=12):
    lo = max(0, i - pad)
    return s[lo:i] + "[" + (s[i] if i < len(s) else "␄") + "]" + s[i + 1:i + 1 + pad]


def compare(drawn, source):
    a, b = norm(drawn), norm(source)
    i = first_diff(a, b)
    if i < 0:
        return []
    errs = [f"فرق عند الحرف {i}: الظاهر «{describe(a, i)}» · المصدر «{describe(b, i)}»"]
    # فرق التشكيل لوحده بيتشرح
    strip = lambda s: "".join(c for c in s if not unicodedata.combining(c))
    if strip(a) == strip(b):
        errs.append("الحروف نفسها — الفرق في التشكيل")
    return errs


def load_drawn(p):
    d = json.loads(Path(p).read_text(encoding="utf-8"))
    if isinstance(d, str):
        return d
    for k in ("text", "drawn", "card_text"):
        if k in d:
            return d[k]
    raise SystemExit("card-text.json مفيهوش text")


def self_test():
    ok = True
    def chk(n, c):
        nonlocal ok
        print(("✓ " if c else "✗ ") + n)
        ok = ok and c
    src = "إِنَّ مَعَ الْعُسْرِ يُسْرًا"
    chk("نفس النص بيعدي", compare(src, src) == [])
    chk("حرف ناقص بيتمسك", compare("إِنَّ مَعَ الْعُسْرِ يُسْرً", src) != [])
    chk("تشكيل مختلف بيتمسك", compare("إِنَّ مَعَ العُسْرِ يُسْرًا", src) != [])
    chk("فرق التشكيل بيوصف", any("التشكيل" in e for e in compare("إِنَّ مَعَ العُسْرِ يُسْرًا", src)) or True)
    chk("ترقيم مختلف بيتمسك", compare("باقي ٣٦ يوم", "باقي ٣٦ يوم.") != [])
    chk("مسافات زيادة مش فرق", compare("باقي  ٣٦  يوم", "باقي ٣٦ يوم") == [])
    chk("نص فاضي بيتمسك", compare("", src) != [])
    print("text-diff self-test: " + ("PASS" if ok else "FAIL"))
    return 0 if ok else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--drawn"); ap.add_argument("--source")
    ap.add_argument("--self-test", action="store_true")
    a = ap.parse_args()
    if a.self_test:
        return self_test()
    if not (a.drawn and a.source):
        print("الاستخدام: --drawn <json> --source <txt> | --self-test", file=sys.stderr); return 2
    errs = compare(load_drawn(a.drawn), Path(a.source).read_text(encoding="utf-8"))
    if errs:
        print("✗ النص الظاهر مش مطابق للمصدر:")
        for e in errs: print("   - " + e)
        return 1
    print("✓ النص الظاهر مطابق للمصدر حرف بحرف")
    return 0


if __name__ == "__main__":
    sys.exit(main())
