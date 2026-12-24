#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""حارس البراند — brand guard for «رمضان كريم».

يفشل (exit 1) لو أي ملف تصميم استخدم لون أو خط مش موجود في brand/tokens.json.

أمثلة:
    python3 brand/check.py                  # يفحص الملفات المحددة في tokens.json
    python3 brand/check.py card/ tool.js    # يفحص مسارات معينة
    python3 brand/check.py --strict card/   # من غير استثناءات الـbaseline
    python3 brand/check.py --write-baseline # يحدّث baseline.json بألوان الموجود حاليًا
    python3 brand/check.py --logos          # يتأكد إن نسخ اللوجو مطابقة للموقع (sha256)

يشتغل في أي مشروع: انسخ brand/ كما هي ووجّهه على مجلد التمبلتس أو الكروت.
من غير أي مكتبات برة — Python 3 القياسي بس.
"""
import argparse
import hashlib
import json
import os
import re
import sys
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
TOKENS_PATH = os.path.join(HERE, "tokens.json")
BASELINE_PATH = os.path.join(HERE, "baseline.json")

DESIGN_EXTS = (".css", ".html", ".js", ".mjs", ".svg")
SKIP_DIRS = {".git", "node_modules", "vendor", "fonts", ".github", "brand", "schedule-images", "schedule-videos", "docs"}

GENERIC_FAMILIES = {
    "sans-serif", "serif", "monospace", "system-ui", "cursive", "fantasy",
    "inherit", "initial", "unset", "revert", "ui-sans-serif", "ui-serif", "ui-monospace",
}

HEX_RE = re.compile(r"#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b")
RGB_RE = re.compile(r"rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})")
FONT_FAMILY_RE = re.compile(r"font-family\s*:\s*([^;}\n]+)", re.I)
FONT_SHORTHAND_RE = re.compile(r"(?<![-\w])font\s*:\s*([^;}\n]+)", re.I)
JS_FONT_RE = re.compile(r"\.font\s*=\s*([\"'`])([^\"'`]*)\1")
SIZE_TOKEN_RE = re.compile(r"\d+(?:\.\d+)?(?:px|pt|em|rem|%|vw|vh)")


def load_json(path, fallback=None):
    try:
        with open(path, encoding="utf-8") as fh:
            return json.load(fh)
    except FileNotFoundError:
        return fallback


def walk_colors(node, out):
    """يجمع كل قيم الألوان من tokens.json (hex أو rgb/rgba) بشكل متداخل."""
    if isinstance(node, dict):
        for value in node.values():
            walk_colors(value, out)
    elif isinstance(node, list):
        for value in node:
            walk_colors(value, out)
    elif isinstance(node, str):
        for match in HEX_RE.findall(node):
            out.add(normalize_hex(match))
        for r, g, b in RGB_RE.findall(node):
            out.add((int(r), int(g), int(b)))


def normalize_hex(value):
    value = value.lower()
    if len(value) == 8:          # #rrggbbaa -> نتجاهل الشفافية
        value = value[:6]
    if len(value) == 3:
        value = "".join(ch * 2 for ch in value)
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def hex_of(rgb):
    return "#%02x%02x%02x" % rgb


def collect_fonts():
    tokens = load_json(TOKENS_PATH, {})
    families, legacy = set(), set()
    fonts = tokens.get("fonts", {})
    for entry in fonts.values():
        if isinstance(entry, dict) and entry.get("family"):
            families.add(entry["family"].strip().lower())
        elif isinstance(entry, str):
            families.add(entry.strip().lower())
    for name in tokens.get("fonts_legacy", []):
        legacy.add(name.strip().lower())
    return families, legacy


WEIGHT_WORDS = {
    "normal", "bold", "bolder", "lighter", "italic", "oblique", "small-caps",
    "px", "pt", "em", "rem", "inherit",
}


def families_in_value(value):
    """يستخرج أسماء الخطوط من قيمة CSS أو من نص ctx.font."""
    value = value.split("!important")[0]
    if "var(" in value:          # قيمة متغيرة — بتتحل من مكان تاني
        return []
    value = re.sub(r"\$\{[^}]*\}", " ", value)   # ${size}px Amiri
    value = re.sub(r"\d+(?:\.\d+)?(?:px|pt|em|rem|%|vw|vh)", " ", value)
    value = value.replace("/", " ").replace("(", " ").replace(")", " ")
    names = []
    for part in value.split(","):
        words = [w for w in part.strip().strip("\"'").split() if w.strip("\"'").lower() not in WEIGHT_WORDS]
        if not words:
            continue
        name = " ".join(w.strip("\"'") for w in words).strip()
        if not name or not re.match(r"^[A-Za-z][A-Za-z0-9 .-]*$", name):
            continue
        names.append(name.lower())
    return names


def iter_files(paths):
    for path in paths:
        if os.path.isfile(path):
            yield path
        elif os.path.isdir(path):
            for root, dirs, files in os.walk(path):
                dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS and not d.startswith("."))
                for name in sorted(files):
                    if name.lower().endswith(DESIGN_EXTS):
                        yield os.path.join(root, name)


def scan(paths, palette, families, legacy, strict, baseline, crescent_asset=None):
    allowed_colors = set(palette)
    allowed_fonts = set(families) | GENERIC_FAMILIES
    if not strict:
        # غير الصارم: القديم المسجّل في baseline مسموح، وأي جديد مرفوض.
        allowed_colors |= baseline.get("colors_set", set())
        allowed_fonts |= {f.lower() for f in baseline.get("fonts", [])}
    # الصارم: tokens.json بس — لا legacy ولا baseline.
    _ = legacy

    color_hits, font_hits, crescent_hits = [], [], []
    seen_colors, seen_fonts = set(), set()

    for path in iter_files(paths):
        try:
            with open(path, encoding="utf-8", errors="ignore") as fh:
                lines = fh.readlines()
        except OSError:
            continue
        for lineno, line in enumerate(lines, 1):
            for raw in HEX_RE.findall(line):
                rgb = normalize_hex(raw)
                seen_colors.add(rgb)
                if rgb not in allowed_colors:
                    color_hits.append((path, lineno, hex_of(rgb)))
            for r, g, b in RGB_RE.findall(line):
                rgb = (int(r), int(g), int(b))
                seen_colors.add(rgb)
                if rgb not in allowed_colors:
                    color_hits.append((path, lineno, "rgb(%d,%d,%d)" % rgb))

            candidates = []
            for match in FONT_FAMILY_RE.findall(line):
                candidates.append(match)
            for match in FONT_SHORTHAND_RE.findall(line):
                # shorthand الـCSS دايمًا فيه مقاس (16px/1.4 …)؛ من غيره ده object literal في JS
                if SIZE_TOKEN_RE.search(match):
                    candidates.append(match)
            for _, value in JS_FONT_RE.findall(line):
                candidates.append(value)
            for value in candidates:
                for family in families_in_value(value):
                    seen_fonts.add(family)
                    if family not in allowed_fonts:
                        font_hits.append((path, lineno, family))

            crescent_refs = re.findall(r"brand/assets/crescent/[^\s'\"<>?`]+", line)
            if any(ref != crescent_asset for ref in crescent_refs):
                crescent_hits.append((path, lineno))

    return color_hits, font_hits, crescent_hits, seen_colors, seen_fonts


def check_logos():
    manifest = load_json(os.path.join(HERE, "assets", "logo", "manifest.json"), {})
    problems = []
    for item in manifest.get("files", []):
        brand_rel = item.get("brand_path")
        source_rel = item.get("source_path")
        if not brand_rel or not source_rel:
            continue
        brand_abs = os.path.normpath(os.path.join(HERE, "..", brand_rel))
        source_abs = os.path.normpath(os.path.join(HERE, "..", source_rel))
        if not os.path.isfile(brand_abs):
            problems.append("%s: النسخة في الكيت مش موجودة" % brand_rel)
            continue
        if not os.path.isfile(source_abs):
            problems.append("%s: الأصل في الموقع مش موجود (%s)" % (brand_rel, source_rel))
            continue
        if sha256(source_abs) != sha256(brand_abs):
            problems.append(
                "%s: مش مطابقة للأصل %s — اللوجو اتغير على الموقع؛ انسخه تاني في نفس الـPR"
                % (brand_rel, source_rel)
            )
    return problems


def sha256(path):
    digest = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main(argv=None):
    parser = argparse.ArgumentParser(description="حارس البراند: ألوان وخطوط من tokens.json بس")
    parser.add_argument("paths", nargs="*", help="ملفات أو مجلدات للفحص (افتراضيًا guard.scope)")
    parser.add_argument("--strict", action="store_true", help="من غير استثناءات baseline")
    parser.add_argument("--write-baseline", action="store_true", help="اكتب baseline.json من الوضع الحالي")
    parser.add_argument("--logos", action="store_true", help="افحص مطابقة نسخ اللوجو للموقع")
    parser.add_argument("--json", action="store_true", help="اطبع النتيجة JSON")
    args = parser.parse_args(argv)

    tokens = load_json(TOKENS_PATH)
    if tokens is None:
        print("brand/check.py: مش لاقي brand/tokens.json", file=sys.stderr)
        return 2

    palette = set()
    walk_colors(tokens.get("colors", {}), palette)
    families, legacy = collect_fonts()

    guard = tokens.get("guard", {})
    paths = args.paths or guard.get("scope", [])
    root = os.path.abspath(os.path.join(HERE, ".."))
    crescent = tokens.get("assets", {}).get("crescent", {})
    crescent_asset = None
    if crescent.get("status") == "selected":
        candidate = crescent.get("file") or ""
        if not re.fullmatch(r"brand/assets/crescent/[A-Za-z0-9_.-]+\.svg", candidate) or not os.path.isfile(os.path.join(root, candidate)):
            print("brand/check.py: أصل الهلال المعتمد مفقود أو مساره غير صحيح", file=sys.stderr)
            return 2
        crescent_asset = candidate
    resolved = []
    for path in paths:
        resolved.append(path if os.path.isabs(path) else os.path.join(root, path))

    baseline = load_json(BASELINE_PATH, {}) or {}
    baseline_colors = {normalize_hex(c.lstrip("#")) for c in baseline.get("colors", []) if c}
    baseline["colors_set"] = baseline_colors

    if args.write_baseline:
        color_hits, font_hits, _, seen_colors, seen_fonts = scan(
            resolved, palette, families, legacy, True, baseline, crescent_asset
        )
        payload = {
            "note": "ألوان وخطوط قديمة موجودة قبل تشغيل الحارس. الحارس بيفشل على أي جديد. الملف بيتكتب بـ--write-baseline.",
            "generated": date.today().isoformat(),
            "colors": sorted(hex_of(c) for c in seen_colors),
            "fonts": sorted(seen_fonts - families - GENERIC_FAMILIES),
        }
        with open(BASELINE_PATH, "w", encoding="utf-8") as fh:
            json.dump(payload, fh, ensure_ascii=False, indent=1)
            fh.write("\n")
        print("brand/check.py: baseline.json اتكتب — %d لون و%d خط" % (len(payload["colors"]), len(payload["fonts"])))
        return 0

    color_hits, font_hits, crescent_hits, _, _ = scan(
        resolved, palette, families, legacy, args.strict, baseline, crescent_asset
    )
    logo_problems = check_logos() if args.logos else []

    ok = not (color_hits or font_hits or crescent_hits or logo_problems)

    if args.json:
        print(json.dumps({
            "ok": ok,
            "colors": [{"file": f, "line": l, "color": c} for f, l, c in color_hits],
            "fonts": [{"file": f, "line": l, "family": c} for f, l, c in font_hits],
            "crescent": [{"file": f, "line": l} for f, l in crescent_hits],
            "logos": logo_problems,
        }, ensure_ascii=False, indent=1))
        return 0 if ok else 1

    if ok:
        print("brand/check.py: تمام — مفيش لون ولا خط برة tokens.json")
        return 0

    print("brand/check.py: فشل الحارس — في حاجات برة الكيت:", file=sys.stderr)
    for file_path, lineno, color in color_hits[:80]:
        print("  لون مش في التوكنز: %s:%d  %s" % (rel(file_path, root), lineno, color), file=sys.stderr)
    if len(color_hits) > 80:
        print("  ... و%d لون كمان" % (len(color_hits) - 80), file=sys.stderr)
    for file_path, lineno, family in font_hits[:40]:
        print("  خط مش في التوكنز: %s:%d  %s" % (rel(file_path, root), lineno, family), file=sys.stderr)
    for file_path, lineno in crescent_hits[:10]:
        print("  مسار الهلال مختلف عن الأصل المعتمد، أو الهلال لسه ما اتختارش: %s:%d" % (rel(file_path, root), lineno), file=sys.stderr)
    for problem in logo_problems:
        print("  لوجو: %s" % problem, file=sys.stderr)
    print("\nالحل: استخدم لون أو خط من brand/tokens.json، أو أضف التوكن الجديد في PR وخلّي حمادة يراجعه.", file=sys.stderr)
    return 1


def rel(path, root):
    try:
        return os.path.relpath(path, root)
    except ValueError:
        return path


if __name__ == "__main__":
    sys.exit(main())
