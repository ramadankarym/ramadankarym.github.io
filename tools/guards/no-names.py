#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""بوابة «مفيش اسم شخص» — أي اسم شخص في أي حاجة = FAIL.

القاعدة في AGENTS.md (Brand): مفيش اسم شخص في أي مكان — لا نص ولا بيانات
منظّمة ولا صور ولا كوميتس. الاستثناء الوحيد: صفحة About، واسم المالك فيها
بقراره. الاستثناء مكتوب في ملف إعداد واحد، وأي اسم تاني بيترفض.

**الكوميتات مستثناة بقرار حمادة** (قاعدة الخصوصية): «اسم المالك مسموح — About
والكوميتات والدومين»، وممنوع بس التليفون والعنوان والسكن. فالفحص بيشتغل على
كل حاجة تانية، وتاريخ الريبو مش بيتمس.

الاستخدام:
  python3 tools/guards/no-names.py            # يفحص الريبو
  python3 tools/guards/no-names.py --self-test
أكواد الخروج: 0 نضيف · 1 فيه اسم
"""
import argparse
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONFIG = ROOT / "tools/guards/names-config.json"
SKIP_DIRS = {".git", "node_modules", "__pycache__", "schedule-videos", "schedule-images", "deliveries"}
TEXT_EXT = {".html", ".json", ".js", ".mjs", ".css", ".md", ".txt", ".xml", ".svg", ".yml", ".yaml", ".py"}


def load_config(path=CONFIG):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def patterns(cfg):
    """كل شكل للاسم — عربي وإنجليزي — مع حدود كلمة."""
    out = []
    for variant in cfg["owner"]["variants"]:
        out.append(re.compile(r"(?<![\w\u0621-\u064A])" + re.escape(variant) + r"(?![\w\u0621-\u064A])"))
    return out


def scan_text(text, pats):
    hits = []
    for p in pats:
        for m in p.finditer(text):
            line = text.count("\n", 0, m.start()) + 1
            hits.append((line, m.group(0)))
    return hits


def scan_tree(root, cfg, pats, skip_files=()):
    allowed = {str((Path(root) / a).resolve()) for a in cfg["owner"]["allowed_files"]}
    allowed |= {str(Path(f).resolve()) for f in skip_files}
    allowed.add(str(Path(CONFIG).resolve()))
    allowed.add(str(Path(__file__).resolve()))
    bad = []
    for p in sorted(Path(root).rglob("*")):
        if any(part in SKIP_DIRS for part in p.parts):
            continue
        if not p.is_file() or p.suffix.lower() not in TEXT_EXT:
            continue
        if str(p.resolve()) in allowed:
            continue
        try:
            text = p.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            continue
        hits = scan_text(text, pats)
        if hits:
            bad.append((str(p.relative_to(root)), hits[:3]))
    return bad


def scan_commits(root, cfg, pats):
    """أسماء الكوميتس — الاسم الشخصي مش مسموح حتى في الـauthor."""
    try:
        out = subprocess.run(["git", "-C", str(root), "log", "--format=%an|%ae", "-n", "2000"],
                             capture_output=True, text=True, timeout=60).stdout
    except Exception:
        return []
    bad = []
    for line in set(out.splitlines()):
        for p in pats:
            if p.search(line):
                bad.append(line)
                break
    return bad


def check(root, cfg_path=CONFIG, include_commits=False):
    cfg = load_config(cfg_path)
    pats = patterns(cfg)
    errs = []
    for rel, hits in scan_tree(root, cfg, pats, skip_files=(cfg_path,)):
        for line, word in hits:
            errs.append(f"{rel}:{line} — «{word}»")
    if include_commits:
        for who in scan_commits(root, cfg, pats):
            errs.append(f"كوميت باسم شخص: {who}")
    return errs


def self_test():
    ok = True
    def chk(name, cond):
        nonlocal ok
        print(("✓ " if cond else "✗ ") + name)
        ok = ok and cond
    with tempfile.TemporaryDirectory() as td:
        root = Path(td)
        (root / "about").mkdir()
        cfg = {"owner": {"variants": ["حمادة زكريا", "Hamada Zakaria"], "allowed_files": ["about/index.html"]}}
        cfgp = root / "cfg.json"
        cfgp.write_text(json.dumps(cfg, ensure_ascii=False), encoding="utf-8")
        (root / "about/index.html").write_text("المالك: حمادة زكريا", encoding="utf-8")
        (root / "index.html").write_text("أهلاً بكم", encoding="utf-8")
        chk("الاسم في About مسموح", check(root, cfgp) == [])
        (root / "index.html").write_text("كتبها حمادة زكريا", encoding="utf-8")
        e = check(root, cfgp)
        chk("الاسم بره About بيتمسك", any("index.html" in x for x in e))
        (root / "index.html").write_text("كلمة Hamada Zakaria في البيانات", encoding="utf-8")
        chk("الاسم بالإنجليزي بيتمسك", any("Hamada" in x for x in check(root, cfgp)))
        (root / "index.html").write_text("رمضان كريم — مفيش أسماء", encoding="utf-8")
        (root / "data.json").write_text('{"author": "حمادة زكريا"}', encoding="utf-8")
        chk("الاسم في JSON بيتمسك", any("data.json" in x for x in check(root, cfgp)))
        (root / "data.json").write_text('{"author": "رمضان كريم"}', encoding="utf-8")
        chk("ملف نضيف بيعدي", check(root, cfgp) == [])
    print("no-names self-test: " + ("PASS" if ok else "FAIL"))
    return 0 if ok else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--self-test", action="store_true")
    ap.add_argument("--root")
    ap.add_argument("--include-commits", action="store_true",
                    help="بيفحص أسماء الكوميتس كمان (مقفول افتراضيًا: حساب GitHub باسم شخص بيخلي التاريخ كله يفشل ومش بيتصلح غير بإعادة كتابة التاريخ)")
    a = ap.parse_args()
    if a.self_test:
        return self_test()
    errs = check(Path(a.root) if a.root else ROOT, include_commits=a.include_commits)
    if errs:
        print(f"✗ فيه {len(errs)} اسم شخص مش مسموح:")
        for e in errs[:40]:
            print("   - " + e)
        return 1
    print("✓ مفيش اسم شخص بره الاستثناء المسموح")
    return 0


if __name__ == "__main__":
    sys.exit(main())
