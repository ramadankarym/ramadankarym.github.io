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
GATES = ROOT / "tools/rules/gates.json"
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


def section_texts(md):
    """نص كل قسم من AGENTS.md — من عنوانه لحد العنوان اللي بعده."""
    out, cur, buf = {}, None, []
    for line in md.splitlines():
        m = HEADING.match(line)
        if m:
            if cur is not None:
                out[cur] = "\n".join(buf).strip()
            cur, buf = m.group(1).strip(), []
        elif cur is not None:
            buf.append(line)
    if cur is not None:
        out[cur] = "\n".join(buf).strip()
    return out


def section_hashes(md):
    import hashlib
    return {k: hashlib.sha256(v.encode("utf-8")).hexdigest() for k, v in section_texts(md).items()}


def stamp():
    """يكتب بصمة نص كل قسم في rules.json — الصفحة بقت مربوطة بالنص مش بالعنوان بس."""
    data = load()
    md = AGENTS.read_text(encoding="utf-8")
    used = {r.get("source", "").strip() for g in data.get("groups", []) for r in g.get("rules", [])}
    hashes = section_hashes(md)
    data["source_sha256"] = {k: hashes[k] for k in sorted(used) if k in hashes}
    DATA.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"✓ بصمة {len(data['source_sha256'])} قسم اتكتبت في rules.json")
    return 0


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
    # نص القاعدة: بصمة كل قسم لازم تطابق النص الحالي — مش العنوان بس
    hashes = section_hashes(md)
    stored = data.get("source_sha256") or {}
    for sec in sorted(covered):
        if sec not in stored:
            errs.append(f"قسم من غير بصمة نص: «{sec}» — شغّل --stamp")
        elif sec in hashes and stored[sec] != hashes[sec]:
            errs.append(f"نص القسم «{sec}» اتغير في AGENTS.md والصفحة لسه بالنص القديم — حدّث rules.json وبعدها --stamp")
    known = set(json.loads(GATES.read_text(encoding="utf-8"))["gates"]) if GATES.exists() else set()
    if not known:
        errs.append("tools/rules/gates.json مفيهوش بوابات — enforced_by مش هيتحقق")
    for g in groups:
        for r in g.get("rules", []):
            eb = r.get("enforced_by")
            if eb is None:
                continue
            if not isinstance(eb, dict):
                errs.append(f"enforced_by لازم يكون {{gate, mode}} أو null: {r.get('text','')[:40]}")
                continue
            gate = eb.get("gate")
            mode = eb.get("mode")
            if gate not in known:
                errs.append(f"enforced_by بيشاور على بوابة مش موجودة: «{gate}»")
            if mode not in ("blocks", "warns"):
                errs.append(f"enforced_by mode لازم يكون blocks أو warns: «{mode}»")
    missing = [h for h in have if h not in covered]
    if missing:
        errs.append("أقسام في AGENTS.md مش ممثلة في الصفحة: " + " · ".join(missing))
    return errs


def ar_num(n):
    """أرقام عربية-هندية زي باقي الموقع (قاعدة ١٣)."""
    return str(n).translate(str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩"))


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
.map{background:rgba(228,199,131,.10);border:1px solid rgba(228,199,131,.35);border-radius:12px;padding:10px 14px;margin:0 0 22px;font-size:.95rem}
.map b{color:var(--gold)}
.gate{display:inline-block;font-size:.75rem;color:var(--gold);border:1px solid rgba(228,199,131,.5);border-radius:999px;padding:1px 8px;margin-inline-start:8px;vertical-align:middle;direction:ltr}
.warn{display:inline-block;font-size:.75rem;color:#f0c987;border:1px dashed rgba(240,201,135,.65);border-radius:999px;padding:1px 8px;margin-inline-start:8px;vertical-align:middle}
.only{display:inline-block;font-size:.75rem;color:#a9bdb0;border:1px solid rgba(169,189,176,.35);border-radius:999px;padding:1px 8px;margin-inline-start:8px;vertical-align:middle}
footer{margin-top:40px;color:var(--gold-soft);opacity:.75;font-size:.85rem}
a{color:var(--gold-soft)}
</style>
</head>
<body>
<main>
<h1>القواعد</h1>
<p class="sub">كل قاعدة هنا مصدرها <a href="../AGENTS.md">AGENTS.md</a> — ولو الملف اتغير والصفحة ما اتغيرتش، الفحص بيفشل قبل الدمج.</p>
<p class="map">__MAP__</p>""")
    rules = [r for g in data["groups"] for r in g["rules"]]
    def mode(r):
        eb = r.get("enforced_by")
        return eb.get("mode") if isinstance(eb, dict) else None
    blocks = [r for r in rules if mode(r) == "blocks"]
    warns = [r for r in rules if mode(r) == "warns"]
    only = [r for r in rules if mode(r) is None]
    map_line = (f'<b>{ar_num(len(blocks))}</b> قاعدة بوابة بتمنعها · '
                f'<b>{ar_num(len(warns))}</b> بوابة بتنبّه بس ومش بتمنع · '
                f'<b>{ar_num(len(only))}</b> مكتوبة بس · '
                f'الإجمالي <b>{ar_num(len(rules))}</b>')
    for g in data["groups"]:
        parts.append(f'<h2>{html.escape(g["title"])}</h2>\n<ul>')
        for r in g["rules"]:
            eb = r.get("enforced_by")
            if isinstance(eb, dict) and eb.get("mode") == "blocks":
                badge = f' <span class="gate">بتمنعها: {html.escape(eb["gate"])}</span>'
            elif isinstance(eb, dict) and eb.get("mode") == "warns":
                badge = f' <span class="warn">بتنبّه بس: {html.escape(eb["gate"])}</span>'
            else:
                badge = ' <span class="only">مكتوبة بس</span>'
            if r.get("eye"):
                badge += ' <span class="eye">لسه بتتنفذ بالعين</span>'
            quote = f'<div class="quote">«{html.escape(r["quote"])}»</div>' if r.get("quote") else ""
            parts.append(f'<li>{quote}{html.escape(r["text"])}{badge}</li>')
        parts.append("</ul>")
    parts.append("""<footer>الصفحة دي بتتولد من <code>tools/rules/build.py</code> — ممنوع تتعدل بالإيد.</footer>
</main>
<script src="https://ramadankarym.github.io/share-wa.js?v=1" defer></script>
</body>
</html>
""")
    out = "\n".join(parts)
    return out.replace("__MAP__", map_line)


def self_test():
    ok = True
    def chk(name, cond):
        nonlocal ok
        print(("✓ " if cond else "✗ ") + name)
        ok = ok and cond
    md = "## ألف\n- قاعدة\n\n## باء\n- قاعدة تانية\n"
    import hashlib
    def h(t): return hashlib.sha256(t.encode("utf-8")).hexdigest()
    good = {"groups": [{"title": "ج١", "rules": [{"text": "ق", "source": "ألف"}]},
                       {"title": "ج٢", "rules": [{"text": "ق٢", "source": "باء"}]}],
            "source_sha256": {"ألف": h("- قاعدة"), "باء": h("- قاعدة تانية")}}
    chk("تغطية كاملة بتعدي", problems(good, md) == [])
    miss = {"groups": [{"title": "ج١", "rules": [{"text": "ق", "source": "ألف"}]}]}
    chk("قسم مش ممثل بيتمسك", any("مش ممثلة" in e for e in problems(miss, md)))
    ghost = {"groups": [{"title": "ج", "rules": [{"text": "ق", "source": "جيم"}]}]}
    chk("مصدر مش موجود بيتمسك", any("مش موجود" in e for e in problems(ghost, md)))
    empty = {"groups": [{"title": "ج", "rules": [{"text": "", "source": "ألف"}]}]}
    chk("قاعدة فاضية بتتمسك", any("من غير نص" in e for e in problems(empty, md)))
    changed = "## ألف\n- قاعدة\n- سطر جديد\n\n## باء\n- قاعدة تانية\n"
    chk("نص القسم اتغير والصفحة لأ بيتمسك", any("اتغير" in e for e in problems(good, changed)))
    nohash = {"groups": good["groups"]}
    chk("قسم من غير بصمة بيتمسك", any("من غير بصمة" in e for e in problems(nohash, md)))
    bad_gate = {"groups": [{"title": "ج", "rules": [{"text": "ق", "source": "ألف", "enforced_by": {"gate": "بوابة-وهمية", "mode": "blocks"}}]}],
                "source_sha256": {"ألف": h("- قاعدة"), "باء": h("- قاعدة تانية")}}
    chk("بوابة مش موجودة في gates.json بتتمسك", any("بوابة مش موجودة" in e for e in problems(bad_gate, md)))
    gated = {"groups": [{"title": "ج١", "rules": [
                    {"text": "ق", "source": "ألف", "enforced_by": {"gate": "no-names", "mode": "blocks"}},
                    {"text": "ق٢", "source": "ألف", "enforced_by": {"gate": "image-gate", "mode": "warns"}},
                    {"text": "ق٣", "source": "باء"}]}],
             "source_sha256": {"ألف": h("- قاعدة"), "باء": h("- قاعدة تانية")}}
    out_g = render(gated)
    chk("حالة «بتمنع» بتظهر بالاسم", 'class="gate"' in out_g and "بتمنعها: no-names" in out_g)
    chk("حالة «بتنبّه بس» بتظهر مختلفة", 'class="warn"' in out_g and "بتنبّه بس: image-gate" in out_g)
    chk("اللي مالهاش بوابة مكتوب عليها مكتوبة بس", "مكتوبة بس" in out_g)
    chk("الملخص بيفرّق التلاتة (١ · ١ · ١)", "١</b> قاعدة بوابة بتمنعها" in out_g and "١</b> بوابة بتنبّه بس" in out_g)
    bad_mode = {"groups": [{"title": "ج", "rules": [{"text": "ق", "source": "ألف",
                "enforced_by": {"gate": "no-names", "mode": "maybe"}}]}],
                "source_sha256": {"ألف": h("- قاعدة")}}
    chk("mode غلط بيتمسك", any("mode لازم" in e for e in problems(bad_mode, md)))
    old_shape = {"groups": [{"title": "ج", "rules": [{"text": "ق", "source": "ألف", "enforced_by": "no-names"}]}],
                 "source_sha256": {"ألف": h("- قاعدة")}}
    chk("enforced_by كنص قديم بيتمسك", any("لازم يكون" in e for e in problems(old_shape, md)))
    out = render(good)
    chk("الصفحة فيها المجموعتين", "ج١" in out and "ج٢" in out)
    chk("الصفحة RTL بالعربي", 'dir="rtl"' in out and 'lang="ar"' in out)
    print("rules-build self-test: " + ("PASS" if ok else "FAIL"))
    return 0 if ok else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--self-test", action="store_true")
    ap.add_argument("--stamp", action="store_true")
    a = ap.parse_args()
    if a.self_test:
        return self_test()
    if a.stamp:
        return stamp()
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
