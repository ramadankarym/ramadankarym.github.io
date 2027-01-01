#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""بيمسح أي أثر للتوكن من رد خارجي، وبيتحقق إنه اتشال فعلًا.

الاستخدام: python3 tools/fb/scrub.py <file>   (التوكن في FB_TOKEN)
خروج 1 لو التوكن لسه موجود بعد التنظيف.
"""
import os
import sys
from pathlib import Path


def scrub(path, token):
    p = Path(path)
    if not p.exists():
        return 0
    text = p.read_text(encoding="utf-8", errors="ignore")
    if token and token in text:
        p.write_text(text.replace(token, "***"), encoding="utf-8")
    if token and token in p.read_text(encoding="utf-8", errors="ignore"):
        print("::error::التوكن لسه ظاهر في الرد بعد التنظيف — الوقوف")
        return 1
    return 0


def self_test():
    ok = True
    def chk(n, c):
        nonlocal ok
        print(("✓ " if c else "✗ ") + n)
        ok = ok and c
    import tempfile
    with tempfile.TemporaryDirectory() as td:
        f = Path(td) / "r.json"
        f.write_text('{"x": "tok|with&special"}', encoding="utf-8")
        chk("توكن فيه | و& بيتشال", scrub(f, "tok|with&special") == 0 and "tok|with&special" not in f.read_text(encoding="utf-8"))
        f.write_text("مفيش توكن", encoding="utf-8")
        chk("ملف نضيف بيعدي", scrub(f, "abc") == 0)
        f.write_text('{"x":"abc"}', encoding="utf-8")
        chk("توكن عادي بيتشال", scrub(f, "abc") == 0 and "abc" not in f.read_text(encoding="utf-8"))
        chk("ملف مش موجود مش خطأ", scrub(Path(td) / "none.json", "abc") == 0)
    print("scrub self-test: " + ("PASS" if ok else "FAIL"))
    return 0 if ok else 1


if __name__ == "__main__":
    if "--self-test" in sys.argv:
        sys.exit(self_test())
    if len(sys.argv) < 2:
        print("الاستخدام: scrub.py <file> | --self-test", file=sys.stderr)
        sys.exit(2)
    sys.exit(scrub(sys.argv[1], os.environ.get("FB_TOKEN", "")))
