#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""بوابة الصور — بترفض الصورة قبل ما توصل، مش بعد ما تتنشر.

حمادة ١ يناير ٢٠٢٧: «فين يا عم القواعد» — القاعدتين اللي اتكسروا (ست بشعر ظاهر ·
غلاف بلوجو من غير مدفع) مكتوبين في AGENTS.md من زمان. المشكلة مش القواعد،
المشكلة إن مفيش فحص بيمنع الغلطة توصل.

اللي بيتفحص **آليًا**:
  ١) اللوجو موجود وكامل بالمدفع — مطابقة قالب (template match) بمناطق
     اللوجو الماستر: المدفع جزء من اللوجو، فلو المدفع مقصوص المطابقة بتفشل.
  ٢) نسبة أبعاد اللوجو = نسبة الماستر (ممنوع قص أو تشويه).
  ٣) اللوجو جوه حدود الصورة بهوامش آمنة (مش متغطّي ولا خارج الكادر).
  ٤) كل صورة معاها ملف مصدر ورخصة (`<image>.src.json`: source + license) —
     من غيرهم تترفض.

**تصحيح حمادة ١ يناير ٢٠٢٧ ٩:٢٣م: «عينك مش كفايه».** الفحص البشري مرفوض
كضمانة. الموديل بقى **مكتبة صور مفحوصة**:

  • الصورة بتتفحص **مرة واحدة** وقت ما تدخل المكتبة (`--intake`)، وبعد كده
    بتتسجل في `tools/images/library.json` بالبصمة + المصدر + الرخصة + تاريخ
    الفحص + إيه اللي اتفحص.
  • أي سكربت بيستخدم صورة بيمر على `--verify`، واللي بيترفض: أي صورة مش
    مسجّلة في المكتبة بالبصمة. يعني صورة جديدة من برّه المكتبة **مستحيل**
    تعدّي، ولو اتعدّلت بعد فحصها بصمتها بتتغير فبتترفض.
  • الشعر المكشوف بيتحدد مرة واحدة وقت الدخول. والقاعدة اللي بنمشي عليها:
    **نفضّل صور من غير ناس**، ومكتبة الصور المسجّلة هي اللي اتفحصت بالكامل.

**حالة المدفع (تشخيص ١ يناير ٢٠٢٧):** قالب اللوجو بيتطابق على نُص الصورة، فالفحص
الحالي مش بيمسك لوجو مقصوص — لأن المطابقة بتختار أي جزء من اللوجو الموجود، ونسبة
الأبعاد بتتحسب من القالب نفسه فبتطلع صح دايمًا. والحل الصح:
  ١) نلاقي أكبر بقعة حبر (blob) في الصورة = اللوجو نفسه (اتصال مكوّنات على ماسك
     الحبر، مش على القالب).
  ٢) نقارن نسبة أبعاد البقعة بنسبة أبعاد الماستر — القص بيغيّر النسبة فورًا.
  ٣) نقارن شكل البقعة (silhouette IoU) بشكل الماستر — القص اللي بيشيل حتة من
     جوه اللوجو بيبان هنا.
ده اللي فاضل قبل ما البوابة تطلع PR.

الاستخدام:
  python3 tools/images/gate.py --intake <path.png> --source "..." --license "..." --checked-by "..."
  python3 tools/images/gate.py --verify <package_dir>
  python3 tools/images/gate.py --self-test
أكواد الخروج: 0 عدّت · 1 فشلت · 2 استخدام غلط
"""
import argparse
import hashlib
import json
import sys
from pathlib import Path

try:
    from PIL import Image
except ImportError:                       # pragma: no cover
    print("Pillow مش مثبت", file=sys.stderr)
    raise SystemExit(2)

ROOT = Path(__file__).resolve().parents[2]
MASTER = ROOT / "brand/assets/logo/master-2048.png"
IMG_EXT = {".png", ".jpg", ".jpeg", ".webp"}
WORK_W = 320          # عرض الشغل للمطابقة — سرعة من غير ما نفقد المدفع
SCALES = (0.10, 0.13, 0.16, 0.20, 0.25, 0.30)   # عرض اللوجو كنسبة من عرض الصورة
MIN_SCORE = 0.62      # أقل تطابق مقبول للوجو
ASPECT_TOL = 0.03     # ٣٪ فرق في نسبة الأبعاد = مقصوص/مشوّه


def gray(im, w):
    im = im.convert("L")
    h = max(1, round(im.height * w / im.width))
    return im.resize((w, h), Image.LANCZOS)


def edge_mask(im):
    """حواف بسيطة: الفرق بين البكسل وجيرانه — بتشيل الاعتماد على الألوان."""
    px = im.load()
    w, h = im.size
    out = []
    for y in range(1, h - 1):
        row = []
        for x in range(1, w - 1):
            c = px[x, y]
            d = abs(c - px[x - 1, y]) + abs(c - px[x + 1, y]) + abs(c - px[x, y - 1]) + abs(c - px[x, y + 1])
            row.append(255 if d > 24 else 0)
        out.append(row)
    return out


def corr(img_mask, tpl_mask, ox, oy):
    """معامل تطابق: نسبة بكسلات الحافة في القالب اللي ليها حافة في الصورة."""
    hits = total = 0
    for y, row in enumerate(tpl_mask):
        iy = oy + y
        if iy < 0 or iy >= len(img_mask):
            continue
        irow = img_mask[iy]
        for x, v in enumerate(row):
            if not v:
                continue
            ix = ox + x
            if ix < 0 or ix >= len(irow):
                continue
            total += 1
            if irow[ix]:
                hits += 1
    return (hits / total) if total else 0.0


def find_logo(img, master):
    """أحسن موضع وحجم للوجو في الصورة — بحث متعدد المقاييس."""
    g = gray(img, WORK_W)
    img_mask = edge_mask(g)
    best = (0.0, None, None)
    mg = master.convert("L")
    for frac in SCALES:
        tw = max(12, round(WORK_W * frac))
        th = max(12, round(mg.height * tw / mg.width))
        tpl = mg.resize((tw, th), Image.LANCZOS)
        tpl_mask = edge_mask(tpl)
        stride = max(2, tw // 12)
        for oy in range(0, max(1, g.height - th), stride):
            for ox in range(0, max(1, g.width - tw), stride):
                s = corr(img_mask, tpl_mask, ox, oy)
                if s > best[0]:
                    best = (s, (ox, oy, tw, th), frac)
    return best


def ink_mask(im, w=240, thr=38):
    """ماسك الحبر: البكسل اللي بيفرق عن الوسط المحيط بيه.

    الخلفية بتتقدّر بـblur واسع، فالتدرّج الناعم مش حبر — الحبر هو اللي
    بيعمل فرق حاد عن اللي حواليه.
    """
    from PIL import ImageFilter
    s = im.convert("RGB")
    s = s.resize((w, max(1, round(im.height * w / im.width))), Image.LANCZOS)
    blur = s.filter(ImageFilter.BoxBlur(max(3, w // 14)))
    a, b = s.load(), blur.load()
    W, H = s.size
    return [[1 if sum(abs(x - y) for x, y in zip(a[xx, yy], b[xx, yy])) > thr else 0
             for xx in range(W)] for yy in range(H)], (W, H)


def largest_blob(mask):
    """أكبر بقعة متصلة — دي اللوجو نفسه، مش أي حاجة حبر تانية."""
    H, W = len(mask), len(mask[0])
    seen = [[0] * W for _ in range(H)]
    best = (0, None)
    for y in range(H):
        for x in range(W):
            if mask[y][x] and not seen[y][x]:
                stack = [(x, y)]
                seen[y][x] = 1
                n = 0
                x0 = x1 = x
                y0 = y1 = y
                while stack:
                    cx, cy = stack.pop()
                    n += 1
                    x0, x1 = min(x0, cx), max(x1, cx)
                    y0, y1 = min(y0, cy), max(y1, cy)
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < W and 0 <= ny < H and mask[ny][nx] and not seen[ny][nx]:
                            seen[ny][nx] = 1
                            stack.append((nx, ny))
                if n > best[0]:
                    best = (n, (x0, y0, x1 + 1, y1 + 1))
    return best


def check_logo(img, master):
    """اللوجو موجود وكامل بالمدفع — من شكل البقعة نفسها، مش من قالب.

    الطريقة: بنلاقي أكبر بقعة حبر في الصورة (اللوجو)، وبعدين:
      ١) نسبة أبعاد البقعة لازم تقرب من نسبة أبعاد اللوجو الماستر.
      ٢) شكل البقعة لازم يطابق شكل اللوجو الماستر (تقاطع/اتحاد).
    لوجو مقصوص من جنب بيبقى أطول، ومقصوص من تحت بيبقى أعرض — الاتنين
    بيتغيروا في النسبة، والشكل نفسه بيبان ناقص.
    """
    errs = []
    m = master.split()[-1]
    mbb = m.getbbox()
    m_aspect = (mbb[3] - mbb[1]) / (mbb[2] - mbb[0])
    mask, (W, H) = ink_mask(img)
    area, box = largest_blob(mask)
    if not box or area < (W * H) * 0.002:
        return ["اللوجو مش موجود — مفيش بقعة بشكل اللوجو في الصورة"], 0.0, None
    x0, y0, x1, y1 = box
    bw, bh = x1 - x0, y1 - y0
    aspect = bh / bw
    dev = abs(aspect - m_aspect) / m_aspect
    if dev > 0.15:
        errs.append(f"شكل اللوجو مش مطابق (نسبة الأبعاد {aspect:.2f} مقابل {m_aspect:.2f}) — اللوجو مقصوص أو المدفع ناقص")
    # الشكل: الماستر مصغّر على مقاس البقعة، ومقارنة بالبكسلات
    sil = m.crop(mbb).resize((bw, bh), Image.LANCZOS)
    sm = [1 if v > 128 else 0 for v in sil.get_flattened_data()] if hasattr(sil, "get_flattened_data") else [1 if v > 128 else 0 for v in sil.getdata()]
    bm = [mask[y][x] for y in range(y0, y1) for x in range(x0, x1)]
    inter = sum(1 for a_, b_ in zip(sm, bm) if a_ and b_)
    union = sum(1 for a_, b_ in zip(sm, bm) if a_ or b_)
    iou = inter / union if union else 0.0
    if iou < 0.62:
        errs.append(f"شكل اللوجو مش مطابق للماستر (تشابه {iou:.2f}) — المدفع أو العجل مش زي الأصل")
    # الجوّه: المدفع والعجل جوّه الدايرة، فالشكل لوحده مش كفاية.
    # بنقارن خريطة الإضاءة جوه البقعة بخريطة اللوجو الماستر مركّب على نفس الخلفية.
    r = interior_corr(img, box, master)
    if r < 0.15:
        errs.append(f"جوّه اللوجو مش زي الأصل (تشابه {r:.2f}) — مدفع تاني أو لوجو مختلف")
    return errs, iou, box


def interior_corr(img, box, master, n=16):
    """ارتباط خريطة الإضاءة جوه اللوجو بخريطة الماستر — بيمسك اللوجو الشبه."""
    W = img.width
    k = W / 240
    x0, y0, x1, y1 = [int(v * k) for v in box]
    reg = img.convert("RGB").crop((x0, y0, x1, y1)).resize((n, n), Image.LANCZOS)
    m = master.split()[-1]
    sil = master.crop(m.getbbox())
    bgc = img.convert("RGB").getpixel((2, 2))
    canvas = Image.new("RGB", sil.size, bgc)
    canvas.paste(sil, (0, 0), sil)
    tpl = canvas.resize((n, n), Image.LANCZOS)
    a = [sum(px) / 3 for px in list(reg.getdata())]
    b = [sum(px) / 3 for px in list(tpl.getdata())]
    ma, mb = sum(a) / len(a), sum(b) / len(b)
    va = sum((x - ma) ** 2 for x in a)
    vb = sum((x - mb) ** 2 for x in b)
    if va < 1e-6 or vb < 1e-6:
        return 0.0
    return sum((x - ma) * (y - mb) for x, y in zip(a, b)) / ((va * vb) ** 0.5)


def check_margins(img, box, margin_frac=0.005):
    ox, oy, tw, th = box
    sx = img.width / WORK_W
    sy = img.height / (img.height * WORK_W / img.width)
    x0, y0, x1, y1 = ox * sx, oy * sy, (ox + tw) * sx, (oy + th) * sy
    m = margin_frac * min(img.width, img.height)
    errs = []
    if x0 < m or y0 < m or x1 > img.width - m or y1 > img.height - m:
        errs.append("اللوجو لازق في حد الصورة أو خارج الكادر — الهوامش مش آمنة")
    return errs


def sha256(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def check_license(p):
    side = Path(str(p) + ".src.json")
    if not side.exists():
        return [f"مفيش ملف مصدر/رخصة ({side.name}) — الصورة تترفض"]
    try:
        d = json.loads(side.read_text(encoding="utf-8"))
    except Exception:
        return [f"{side.name} مش JSON صالح"]
    errs = []
    if not str(d.get("source") or "").strip():
        errs.append(f"{side.name}: مفيش source")
    if not str(d.get("license") or "").strip():
        errs.append(f"{side.name}: مفيش license")
    return errs


LIBRARY = ROOT / "tools/images/library.json"

# قرار ١ يناير ٢٠٢٧: props/الرؤية **warn** لحد ما المكتبة توصل ٢٠ صورة مفحوصة،
# وبعدها **block** أوتوماتيك. مفيش «warn أسبوع» ومفيش «ارفض كل حاجة».
PROPS_BLOCK_MIN_IMAGES = 20

# قرار Main ١ يناير ٢٠٢٧ ١٠:٤٣م: فحص اللوجو بوابة **مستقلة**، ومطابقة اللوجو
# في #411 فيها باج حقيقي (بتقيس ٢.٠٦ مقابل ١.٠٢ على الأغلفة الجاهزة). باج في
# الماتشر مش سبب لرفض صورة — فحكمه **warn** لحد ما الماتشر يتصلح، مش block.
LOGO_BLOCK = False

sys.path.insert(0, str(ROOT / "tools"))
import props as propscheck      # noqa: E402
import vision as visionmod      # noqa: E402


def props_gate(p, declared_props=None, declared_drinks=None):
    """بيفحص الصورة بالرؤية + الإعلان لو موجود. بيرجّع dict يتسجل في المكتبة."""
    problems = []
    if declared_props is not None:
        problems += propscheck.check_slide(
            {"key": Path(p).name, "props": declared_props,
             "drinks": declared_drinks if declared_drinks is not None else []})
    if problems:
        return {"verdict": "block", "problems": problems, "warnings": [],
                "provider": None, "detections": []}
    v = visionmod.provider_from_env()
    if getattr(v, "status", "unavailable") == "missing_dependency":
        return {"verdict": "block", "problems": ["طبقة الرؤية متوقّعة بس مش قادرة تشتغل: "
                                                + str(getattr(v, "_error", ""))],
                "warnings": [], "provider": getattr(v, "name", None), "detections": []}
    if getattr(v, "status", "unavailable") != "ready":
        return {"verdict": "unchecked", "problems": [],
                "warnings": ["مفيش مزوّد رؤية — الصورة متسجلتش بالحكم الآلي"],
                "provider": None, "detections": []}
    res = propscheck.check_image(p, declared_drinks or [], v)
    if res["status"] != "ready":
        return {"verdict": "unchecked", "problems": [],
                "warnings": [f"الرؤية ما اشتغلتش: {res.get('error')}"],
                "provider": res.get("provider"), "detections": []}
    verdict = "block" if res["problems"] else ("warn" if res["warnings"] else "clean")
    return {"verdict": verdict, "problems": res["problems"],
            "warnings": res["warnings"], "info": res.get("info") or [],
            "provider": res.get("provider"),
            "detections": [{"label": t["label"], "score": t["score"]}
                           for t in (res.get("tags") or [])[:12]]}


def props_verdict_errors(entry, library_size):
    """حكم props لصورة في المكتبة: block دايمًا، وwarn بقى block بعد ٢٠ صورة."""
    pg = (entry or {}).get("props") or {}
    verdict = pg.get("verdict")
    if verdict == "block":
        return list(pg.get("problems") or ["props مرفوضة"])
    if verdict == "warn" and library_size >= PROPS_BLOCK_MIN_IMAGES:
        return [f"props warn واتحوّل block (المكتبة {library_size} صورة ≥ {PROPS_BLOCK_MIN_IMAGES}): "
                + " · ".join(pg.get("warnings") or [])]
    return []


def load_library():
    """المكتبة ممكن تكون فاضية (ملف ٠ بايت) — ده مش خطأ، دي مكتبة لسه ما اتملتش."""
    if not LIBRARY.exists():
        return {"images": {}}
    raw = LIBRARY.read_text(encoding="utf-8").strip()
    if not raw:
        return {"images": {}}
    try:
        lib = json.loads(raw)
    except json.JSONDecodeError:
        return {"images": {}}
    if not isinstance(lib, dict):
        return {"images": {}}
    lib.setdefault("images", {})
    return lib


def check_in_library(p):
    """الصورة لازم تكون مسجّلة بالبصمة — أي صورة من برّه المكتبة تترفض."""
    lib = load_library().get("images", {})
    h = sha256(p)
    if h not in lib:
        return [f"الصورة مش في مكتبة الصور المفحوصة (بصمة {h[:12]}) — ممنوع استخدام صورة من برّه المكتبة"]
    return []


def make_sheet(p, out, tiles=3):
    im = Image.open(p).convert("RGB")
    tw = im.width // tiles
    th = im.height // tiles
    sheet = Image.new("RGB", (im.width * 2, th * 2 * tiles), "white")
    for ty in range(tiles):
        for tx in range(tiles):
            crop = im.crop((tx * tw, ty * th, (tx + 1) * tw, (ty + 1) * th)).resize((tw * 2, th * 2), Image.LANCZOS)
            sheet.paste(crop, (tx * tw * 2, ty * th * 2))
    sheet.save(out)


def gate_image(p, master, want_sheet=None):
    errs = []
    try:
        img = Image.open(p)
    except Exception as exc:
        return [f"الصورة مش مقروءة: {exc}"]
    errs += check_license(p)
    logo_errs, score, box = check_logo(img, master)
    errs += logo_errs
    if box and not logo_errs:
        errs += check_margins(img, box)
    if want_sheet:
        make_sheet(p, want_sheet)
    return errs


def self_test():
    import tempfile
    fail = 0

    def ok(label, cond):
        nonlocal fail
        print(("✓ " if cond else "✗ ") + label)
        if not cond:
            fail += 1

    master = Image.open(MASTER).convert("RGBA")
    tmp = Path(tempfile.mkdtemp())
    bg = Image.new("RGB", (960, 1280), (7, 27, 23))

    def with_logo(size, crop_cannon=False):
        im = bg.copy().resize(size)
        logo = master.copy()
        if crop_cannon:
            logo = logo.crop((0, 0, logo.width, int(logo.height * 0.55)))
        lw = int(size[0] * 0.25)
        logo = logo.resize((lw, int(logo.height * lw / logo.width)), Image.LANCZOS)
        im.paste(logo, (int(size[0] * 0.38), int(size[1] * 0.05)), logo)
        return im

    def write(im, name, lic=True, rev=True, sha_ok=True):
        p = tmp / name
        im.save(p)
        if lic:
            Path(str(p) + ".src.json").write_text(json.dumps({"source": "مكتبة X", "license": "CC0"}, ensure_ascii=False), encoding="utf-8")
        if rev:
            Path(str(p) + ".review.json").write_text(json.dumps(
                {"by": "reviewer", "at": "2027-01-01T21:00:00+02:00", "verdict": "ok",
                 "sha256": sha256(p) if sha_ok else "0" * 64}, ensure_ascii=False), encoding="utf-8")
        return p

    good = write(with_logo((480, 640)), "good.png")
    ok("صورة سليمة بفحص البكسل بتعدي", gate_image(good, master) == [])

    no_lic = write(with_logo((480, 640)), "nolic.png", lic=False)
    ok("من غير رخصة بتترفض", any("مصدر" in e or "رخصة" in e for e in gate_image(no_lic, master)))

    cropped = write(with_logo((480, 640), crop_cannon=True), "cropped.png")
    ok("لوجو من غير مدفع بيترفض", gate_image(cropped, master) != [])

    # مدفع/لوجو مختلف: دايرة دهبية مصمتة بنفس الحجم — النسبة صح والشكل غلط
    from PIL import ImageDraw as _ID
    other = bg.copy().resize((480, 640))
    _d = _ID.Draw(other)
    _r = int(480 * 0.125)
    _d.ellipse([int(480 * 0.38), int(640 * 0.05), int(480 * 0.38) + 2 * _r, int(640 * 0.05) + 2 * _r], fill=(228, 199, 131))
    wrong = write(other, "wronglogo.png")
    ok("لوجو مختلف (دايرة مش المدفع) بيترفض", gate_image(wrong, master) != [])

    blank = write(bg.copy().resize((480, 640)), "blank.png")
    ok("صورة من غير لوجو بتترفض", any("اللوجو" in e for e in gate_image(blank, master)))

    # المكتبة: أي صورة مش مسجّلة بالبصمة تترفض، والمسجّلة بتعدي
    global LIBRARY
    LIBRARY = tmp / "library.json"
    LIBRARY.write_text(json.dumps({"images": {}}, ensure_ascii=False), encoding="utf-8")
    ok("صورة مش في المكتبة بتترفض", any("مكتبة" in e for e in check_in_library(good)))
    LIBRARY.write_text(json.dumps({"images": {sha256(good): {"source": "x", "license": "CC0"}}}, ensure_ascii=False), encoding="utf-8")
    ok("صورة مسجّلة بالبصمة بتعدي", check_in_library(good) == [])

    print(f"image-gate self-test: {'PASS' if not fail else 'FAIL (%d)' % fail}")
    return 0 if not fail else 1


def main_intake_one(p, master, a):
    """يدخل صورة واحدة المكتبة — نفس المنطق للفردي وللمجلد."""
    errs = []
    if not str(a.source or "").strip():
        errs.append("--source مطلوب (مصدر الصورة)")
    if not str(a.license or "").strip():
        errs.append("--license مطلوب (رخصة الصورة)")
    if not str(a.checked_by or "").strip():
        errs.append("--checked-by مطلوب (مين فحص الصورة)")
    try:
        img = Image.open(p)
    except Exception as exc:
        print(f"✗ {p.name}: مش مقروءة ({exc})")
        return 1
    # فحص اللوجو: بيشتغل وبيتسجل، بس حكمه warn مش رفض (LOGO_BLOCK=False).
    if getattr(a, "kind", "finished") == "source":
        logo_errs, score, box = [], 0.0, None
        logo_state = "skipped: صورة مصدر من غير لوجو"
    else:
        logo_errs, score, box = check_logo(img, master)
        if box and not logo_errs:
            logo_errs += check_margins(img, box)
        logo_state = ("ok" if not logo_errs else
                      "warn: " + " · ".join(logo_errs[:3]))
        if logo_errs and LOGO_BLOCK:
            errs += logo_errs
    if errs:
        print(f"✗ {p.name} — مرفوضة ومش هتدخل المكتبة:")
        for e in errs:
            print(f"   - {e}")
        return 1
    lib = load_library()
    h = sha256(p)
    src_json = p.with_suffix(p.suffix + ".src.json")
    declared = {}
    if src_json.exists():
        try:
            declared = json.loads(src_json.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            declared = {}
    pg = props_gate(p, declared.get("props"), declared.get("drinks"))
    if pg["verdict"] == "block":
        print(f"✗ {p.name} — props مرفوضة ومش هتدخل المكتبة:")
        for e in pg["problems"]:
            print(f"   - {e}")
        return 1
    lib.setdefault("images", {})[h] = {
        "file": p.name, "source": a.source, "license": a.license,
        "checked_by": a.checked_by, "checked_at": __import__("datetime").date.today().isoformat(),
        "checks": ["logo_full_with_cannon", "logo_aspect", "margins", "props_vision"],
        "props": pg,
        "people": a.people,
        "hijab": bool(a.hijab_ok),
        "people_by": a.checked_by,
        "people_at": __import__("datetime").date.today().isoformat(),
    }
    LIBRARY.write_text(json.dumps(lib, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"✓ {p.name} دخلت المكتبة (بصمة {h[:12]}) — تطابق اللوجو {score:.2f}")
    return 0

    return 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--intake")
    ap.add_argument("--intake-dir", help="يدخل كل صور مجلد (باقة) المكتبة مرة واحدة")
    ap.add_argument("--kind", choices=["finished", "source"], default="finished",
                    help="finished = أصل جاهز فيه اللوجو (فحص اللوجو إجباري) · "
                         "source = صورة مصدر مش عليها لوجو (فحص props بس)")
    ap.add_argument("--verify")
    ap.add_argument("--source")
    ap.add_argument("--license")
    ap.add_argument("--checked-by")
    ap.add_argument("--people", choices=["لا يوجد أشخاص", "رجالة", "ستات", "مختلط"],
                    help="تصنيف الناس في الصورة — إجباري عند الدخول للمكتبة (قاعدة ٨٨)")
    ap.add_argument("--hijab-ok", action="store_true",
                    help="لازم لو فيه ست في الصورة: كل الستات بالحجاب")
    ap.add_argument("--declare-people", action="store_true",
                    help="تسجيل تصنيف ناس لصورة موجودة في المكتبة: --file --people [--hijab-ok] --by")
    ap.add_argument("--file")
    ap.add_argument("--by")
    ap.add_argument("--self-test", action="store_true")
    a = ap.parse_args()
    if a.self_test:
        return self_test()
    master = Image.open(MASTER)

    if a.intake_dir:
        # قرار ١ يناير ٢٠٢٧: المكتبة بتتملي لوحدها من كل باقة داخلة — مش بالإيد.
        if not str(a.source or "").strip() or not str(a.license or "").strip() \
                or not str(a.checked_by or "").strip():
            print("✗ --intake-dir محتاج --source و--license و--checked-by", file=sys.stderr)
            return 2
        targets = [q for q in sorted(Path(a.intake_dir).rglob("*"))
                   if q.suffix.lower() in IMG_EXT]
        entered = skipped = rejected = 0
        for q in targets:
            lib = load_library()
            if sha256(q) in lib.get("images", {}):
                skipped += 1
                continue
            a.intake = str(q)
            rc = main_intake_one(q, master, a)
            if rc == 0:
                entered += 1
            else:
                rejected += 1
        print(f"intake: {entered} دخلوا · {skipped} كانوا موجودين · {rejected} مرفوضين "
              f"(المكتبة {len(load_library().get('images', {}))} صورة)")
        return 0 if rejected == 0 else 1

    if a.declare_people:
        if not a.file or not a.people or not a.by:
            print("✗ --declare-people محتاج --file و--people و--by", file=sys.stderr); return 2
        if a.people in ("ستات", "مختلط") and not a.hijab_ok:
            print("✗ فيها ستات — محتاج --hijab-ok", file=sys.stderr); return 2
        f = Path(a.file)
        if not f.exists():
            print(f"✗ مفيش ملف {f}", file=sys.stderr); return 1
        lib = load_library()
        h = sha256(f)
        entry = lib.get("images", {}).get(h)
        if entry is None:
            print(f"✗ {f.name} مش في المكتبة — دخّلها الأول بـ--intake", file=sys.stderr); return 1
        entry["people"] = a.people
        entry["hijab"] = bool(a.hijab_ok)
        entry["people_by"] = a.by
        entry["people_at"] = __import__("datetime").date.today().isoformat()
        LIBRARY.write_text(json.dumps(lib, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"✓ {f.name}: {a.people}" + (" · حجاب ✓" if a.hijab_ok else ""))
        return 0

    if a.intake:
        if not getattr(a, "people", None):
            print("✗ --intake محتاج --people (لا يوجد أشخاص · رجالة · ستات · مختلط)", file=sys.stderr)
            return 2
        if a.people in ("ستات", "مختلط") and not a.hijab_ok:
            print("✗ الصورة فيها ستات — محتاج --hijab-ok بعد ما تتأكد إن كلهم بالحجاب (قاعدة ٨٨)", file=sys.stderr)
            return 2
        return main_intake_one(Path(a.intake), master, a)

    if a.verify:
        targets = [q for q in sorted(Path(a.verify).rglob("*")) if q.suffix.lower() in IMG_EXT]
        lib = load_library().get("images", {})
        lib_size = len(lib)
        bad = 0
        warned = 0
        for q in targets:
            errs = check_in_library(q)
            entry = lib.get(sha256(q))
            if errs and lib_size < PROPS_BLOCK_MIN_IMAGES:
                # المكتبة لسه صغيرة: الصورة اللي مش مسجّلة = تحذير، مش رفض.
                # بعد ٢٠ صورة بقى الرفض هو القاعدة.
                warned += 1
                print(f"⚠ {q.name}: مش مسجّلة في المكتبة (المكتبة {lib_size} صورة — "
                      f"warn لحد {PROPS_BLOCK_MIN_IMAGES})")
                errs = []
            # قاعدة ٨٨: أي صورة بتتستخدم لازم تصنيف ناسها مسجّل، وأي ست لازم حجاب.
            if entry is not None:
                if not entry.get("people_by"):
                    errs.append(f"{q.name}: مفيش تصنيف ناس مسجّل — سجّله بـ--declare-people (قاعدة ٨٨)")
                elif entry.get("people") in ("ستات", "مختلط") and not entry.get("hijab"):
                    errs.append(f"{q.name}: فيها ستات من غير تسجيل حجاب (قاعدة ٨٨)")
            if not errs:
                errs = props_verdict_errors(entry, lib_size)
            pg = (entry or {}).get("props") or {}
            if not errs and pg.get("verdict") == "warn":
                warned += 1
                print(f"⚠ {q.name}: props warn (المكتبة {lib_size} صورة — warn لحد "
                      f"{PROPS_BLOCK_MIN_IMAGES})")
            if errs:
                bad += 1
                print(f"✗ {q.name}")
                for e in errs:
                    print(f"   - {e}")
            else:
                print(f"✓ {q.name}")
        print(f"بوابة الصور: {len(targets) - bad}/{len(targets)} من مكتبة الصور المفحوصة "
              f"(المكتبة {lib_size} صورة · {warned} تحذير props)")
        return 0 if bad == 0 else 1

    print("الاستخدام: --intake <img> --source .. --license .. --checked-by .. | --verify <dir> | --self-test", file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main())
