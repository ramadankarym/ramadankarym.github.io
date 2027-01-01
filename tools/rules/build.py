#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""مولّد صفحة /rules/ — القواعد بالعربي من AGENTS.md.

الصفحة مش بتتكتب بالإيد: بتتولد من `rules/rules.json`، والفحص بيتأكد إن:
  ١) كل قاعدة في rules.json ليها قسم موجود بالاسم في AGENTS.md.
  ٢) كل قسم في AGENTS.md ليه قاعدة واحدة على الأقل في rules.json.
  ٣) الصفحة المولّدة في الريبو مطابقة للي المولّد بيطلعه دلوقتي.

الاستخدام:
  python3 tools/rules/build.py            # يكتب rules/index.html
  python3 tools/rules/build.py --check    # يفحص من غير ما يكتب
  python3 tools/rules/build.py --self-test
أكواد الخروج: 0 تمام · 1 فيه مخالفة
"""
import argparse
import html
import json
import re
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
AGENTS = ROOT / "AGENTS.md"
DATA = ROOT / "rules/rules.json"
OUT = ROOT / "rules/index.html"

HEADING = re.compile(r"^##\s+(.+?)\s*$")


def headings(md):
    """أقسام AGENTS.md المستوى التاني بالاسم."""
    out = []
    for line in md.splitlines():
        m = HEADING.match(line)
        if m:
            out.append(m.group(1).strip())
    return out


def load():
    return json.loads(DATA.read_text(encoding="utf-8"))


def problems(data, md):
    """كل اللي يخلي الصفحة تكدب على AGENTS.md."""
    errs = []
    have = headings(md)
    have_set = set(have)
    groups = data.get("groups", [])
    if not groups:
        errs.append("rules.json مفيهوش مجموعات")
    covered = set()
    for g in groups:
        if not g.get("title"):
            errs.append("مجموعة من غير عنوان")
        for r in g.get("rules", []):
            src = (r.get("source") or "").strip()
            if not src:
                errs.append(f"قاعدة من غير مصدر: {r.get('text','')[:40]}")
            elif src not in have_set:
                errs.append(f"مصدر مش موجود في AGENTS.md: «{src}»")
            else:
                covered.add(src)
            if not (r.get("text") or "").strip():
                errs.append("قاعدة من غير نص")
    missing = [h for h in have if h not in covered]
    if missing:
        errs.append("أقسام في AGENTS.md مش ممثلة في الصفحة: " + " · ".join(missing))
    return errs


def render(data):
    parts = []
    parts.append("""<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>القواعد — رمضان كريم</title>
<meta name="description" content="قواعد مشروع رمضان كريم بالعربي، مجموعة من AGENTS.md.">
<meta name="theme-color" content="#071b17">
<link rel="icon" type="image/png" sizes="192x192" href="../icon-logo-192.png">
<style>
:root{--night:#071b17;--gold:#e4c783;--gold-soft:#f5deb0;--cream:#fff9e9}
*{box-sizing:border-box}
body{margin:0;background:var(--night);color:var(--cream);font-family:Cairo,system-ui,sans-serif;line-height:1.75}
main{max-width:760px;margin:0 auto;padding:24px 18px 64px}
h1{color:var(--gold);font-size:1.7rem;margin:8px 0 4px}
.sub{color:var(--gold-soft);opacity:.85;margin:0 0 28px;font-size:.95rem}
h2{color:var(--gold);font-size:1.15rem;margin:34px 0 10px;padding-bottom:6px;border-bottom:1px solid rgba(228,199,131,.28)}
ul{list-style:none;padding:0;margin:0}
li{padding:10px 12px;margin:0 0 8px;background:rgba(255,255,255,.04);border-radius:10px;border-right:3px solid var(--gold)}
.quote{color:var(--gold);font-weight:700;margin-bottom:2px}
.eye{display:inline-block;font-size:.75rem;color:var(--night);background:var(--gold-soft);border-radius:999px;padding:1px 8px;margin-inline-start:8px;vertical-align:middle}
footer{margin-top:40px;color:var(--gold-soft);opacity:.75;font-size:.85rem}
a{color:var(--gold-soft)}
</style>
</head>
<body>
<main>
<h1>القواعد</h1>
<p class="sub">كل قاعدة هنا مصدرها <a href="../AGENTS.md">AGENTS.md</a> — ولو الملف اتغير والصفحة ما اتغيرتش، الفحص بيفشل قبل الدمج.</p>""")
    for g in data["groups"]:
        parts.append(f'<h2>{html.escape(g["title"])}</h2>\n<ul>')
        for r in g["rules"]:
            eye = ' <span class="eye">لسه بتتنفذ بالعين</span>' if r.get("eye") else ""
            quote = f'<div class="quote">«{html.escape(r["quote"])}»</div>' if r.get("quote") else ""
            parts.append(f'<li>{quote}{html.escape(r["text"])}{eye}</li>')
        parts.append("</ul>")
    parts.append("""<footer>الصفحة دي بتتولد من <code>tools/rules/build.py</code> — ممنوع تتعدل بالإيد.</footer>
</main>
<script src="https://ramadankarym.github.io/share-wa.js?v=1" defer></script>
</body>
</html>
""")
    return "\n".join(parts)


def self_test():
    ok = True
    def chk(name, cond):
        nonlocal ok
        print(("✓ " if cond else "✗ ") + name)
        ok = ok and cond
    md = "## ألف\n- قاعدة\n\n## باء\n- قاعدة تانية\n"
    good = {"groups": [{"title": "ج١", "rules": [{"text": "ق", "source": "ألف"}]},
                       {"title": "ج٢", "rules": [{"text": "ق٢", "source": "باء"}]}]}
    chk("تغطية كاملة بتعدي", problems(good, md) == [])
    miss = {"groups": [{"title": "ج١", "rules": [{"text": "ق", "source": "ألف"}]}]}
    chk("قسم مش ممثل بيتمسك", any("مش ممثلة" in e for e in problems(miss, md)))
    ghost = {"groups": [{"title": "ج", "rules": [{"text": "ق", "source": "جيم"}]}]}
    chk("مصدر مش موجود بيتمسك", any("مش موجود" in e for e in problems(ghost, md)))
    empty = {"groups": [{"title": "ج", "rules": [{"text": "", "source": "ألف"}]}]}
    chk("قاعدة فاضية بتتمسك", any("من غير نص" in e for e in problems(empty, md)))
    out = render(good)
    chk("الصفحة فيها المجموعتين", "ج١" in out and "ج٢" in out)
    chk("الصفحة RTL بالعربي", 'dir="rtl"' in out and 'lang="ar"' in out)
    print("rules-build self-test: " + ("PASS" if ok else "FAIL"))
    return 0 if ok else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--self-test", action="store_true")
    a = ap.parse_args()
    if a.self_test:
        return self_test()
    md = AGENTS.read_text(encoding="utf-8")
    data = load()
    errs = problems(data, md)
    if errs:
        print("✗ الصفحة مش متزامنة مع AGENTS.md:")
        for e in errs:
            print(f"   - {e}")
        return 1
    out = render(data)
    if a.check:
        cur = OUT.read_text(encoding="utf-8") if OUT.exists() else ""
        if cur != out:
            print("✗ rules/index.html مش مطابق للمولّد — شغّل python3 tools/rules/build.py")
            return 1
        print("✓ صفحة القواعد متزامنة مع AGENTS.md")
        return 0
    OUT.write_text(out, encoding="utf-8")
    print(f"✓ اتكتبت {OUT.relative_to(ROOT)} ({len(out)} حرف)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
