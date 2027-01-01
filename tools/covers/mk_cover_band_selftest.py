# -*- coding: utf-8 -*-
"""اختبارات حارس العدّاد في مولّد الأغلفة.

الحارس اتولد من غلطة حقيقية (١ يناير ٢٠٢٧): عيّنة اتعملت بـ"٣٦" لوحدها فطلعت
من غير «باقي» و«يوم». وأول نسخة من الحارس كانت بتتأكد من الكلمتين بس، فـ
«باقي يوم» و«باقي يومين» كانوا بيعدّوا ويطلّعوا أربع أغلفة من غير أي رقم.
الاختبار ده بيثبّت الحالتين: الكلمتين **و** رقم، وبيتشغّل في preflight.

    python3 tools/covers/mk_cover_band_selftest.py
"""
import os
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
GEN = HERE / "mk_cover_band.py"
# من غير سطر نسبة: ملف النصوص الموثّقة فاضي، فأي نص نسبة بيترفض (شوف قسم حارس النسبة تحت).
GOOD = ["قبل المغرب", "الحارة كلها بتقوم", "", ""]
ON = "على رمضان ٢٠٢٧"

# أي عدّاد من دول لازم يترفض: ناقص «باقي» أو ناقص «يوم» أو ناقص الرقم نفسه.
BAD = ["٣٦", "باقي ٣٦", "٣٦ يوم", "باقي يوم", "باقي يومين", ""]
# ودول عدّادين سليمين شكلهم مختلف — لازم يعدّوا.
OK = ["باقي ٣٦ يوم", "باقي ٣٦ يومًا", "باقي ٣٦ يوم على رمضان"]

fail = 0


def run(num, out):
    return subprocess.run(
        [sys.executable, str(GEN), *GOOD, num, ON, str(out)],
        capture_output=True, text=True)


with tempfile.TemporaryDirectory(prefix="cover_selftest_") as tmp:
    for i, num in enumerate(BAD):
        r = run(num, Path(tmp) / f"bad{i}")
        made = list(Path(tmp).glob(f"bad{i}*.png"))
        if r.returncode == 0:
            print(f"✗ عدّاد مرفوض عدّى: {num!r}")
            fail = 1
        elif made:
            print(f"✗ عدّاد مرفوض طلّع ملفات: {num!r} -> {[p.name for p in made]}")
            fail = 1
        else:
            print(f"✓ مرفوض: {num!r}")

    for i, num in enumerate(OK):
        r = run(num, Path(tmp) / f"ok{i}")
        made = sorted(p.name for p in Path(tmp).glob(f"ok{i}*.png"))
        want = sorted(f"ok{i}_{s}.png" for s in
                      ("1280x720", "1080x1920", "1080x1350", "1080x1080"))
        if r.returncode != 0:
            print(f"✗ عدّاد سليم اترفض: {num!r} — {r.stderr.strip()[:120]}")
            fail = 1
        elif made != want:
            print(f"✗ عدّاد سليم ما طلّعش الأربع مقاسات: {num!r} -> {made}")
            fail = 1
        else:
            print(f"✓ عدّاد سليم وطلّع الأربع مقاسات: {num!r}")

# ---- المقاسات واللوجو والإطار: كل ده بالبكسل مش بالاسم ----
import re as _re
from PIL import Image as _Image

EXPECT = {"1280x720": (1280, 720), "1080x1920": (1080, 1920),
          "1080x1350": (1080, 1350), "1080x1080": (1080, 1080)}


def _bg(im):
    return im.getpixel((3, 3))


def _ink_near(im, box, corner):
    """فيه حبر (مختلف عن الخلفية) في ركن من صندوق اللوجو؟ المدفع في تحت-يمين."""
    x, y, w, h = box
    cw, ch = max(2, w // 4), max(2, h // 4)
    left, top = (x, y) if 'l' in corner else (x + w - cw, y)
    if 'b' in corner:
        top = y + h - ch
    bg = _bg(im)
    for px in range(left, left + cw, 2):
        for py in range(top, top + ch, 2):
            if 0 <= px < im.width and 0 <= py < im.height:
                p = im.getpixel((px, py))
                if sum(abs(a - b) for a, b in zip(p[:3], bg[:3])) > 40:
                    return True
    return False


with tempfile.TemporaryDirectory(prefix="cover_geom_") as gtmp:
    base = Path(gtmp) / "g"
    r = subprocess.run([sys.executable, str(GEN), *GOOD[:2], GOOD[2], "",
                        "باقي ٣٦ يوم", ON, str(base)],
                       capture_output=True, text=True)
    if r.returncode != 0:
        print(f"✗ الرندر فشل: {r.stderr.strip()[:160]}")
        fail = 1
    else:
        boxes = {}
        for line in r.stdout.splitlines():
            m = _re.match(r"logo (\S+) (\d+),(\d+),(\d+),(\d+)$", line.strip())
            if m:
                boxes[Path(m.group(1)).name] = tuple(int(m.group(i)) for i in (2, 3, 4, 5))
        for name, want in EXPECT.items():
            f = Path(f"{base}_{name}.png")
            if not f.exists():
                print(f"✗ المقاس مش موجود: {name}")
                fail = 1
                continue
            im = _Image.open(f).convert("RGB")
            if im.size != want:
                print(f"✗ مقاس غلط: {name} -> {im.size} (المطلوب {want})")
                fail = 1
                continue
            box = boxes.get(f.name)
            if not box:
                print(f"✗ مفيش صندوق لوجو في مخرجات {name}")
                fail = 1
                continue
            x, y, w, h = box
            if x < 0 or y < 0 or x + w > im.width or y + h > im.height:
                print(f"✗ اللوجو طالع برّه الكادر في {name}: {box} على {im.size}")
                fail = 1
            elif not _ink_near(im, box, "rb"):
                print(f"✗ ركن اللوجو تحت-يمين فاضي في {name} — المدفع مش مرسوم")
                fail = 1
            else:
                print(f"✓ {name}: المقاس صح واللوجو كامل والمدفع مرسوم")
            # مفيش حبر على حدود الصورة — يعني مفيش عنصر طالع برّه الإطار.
            # استثناء مقصود: ١٠٨٠×١٩٢٠ هو الباند نفسه مقصوص ومكبّر، فحدود
            # الباند الدهبية بتبقى على حدّ الصورة بالتصميم — مش عنصر طالع برّه.
            if name == "1080x1920":
                continue
            bg = _bg(im)
            edge_hit = False
            for px in range(im.width):
                for py in (0, 1, im.height - 2, im.height - 1):
                    p = im.getpixel((px, py))
                    if sum(abs(a - b) for a, b in zip(p[:3], bg[:3])) > 40:
                        edge_hit = True
            for py in range(im.height):
                for px in (0, 1, im.width - 2, im.width - 1):
                    p = im.getpixel((px, py))
                    if sum(abs(a - b) for a, b in zip(p[:3], bg[:3])) > 40:
                        edge_hit = True
            if edge_hit:
                print(f"✗ فيه حبر على حدود الصورة في {name} — عنصر طالع برّه الإطار")
                fail = 1


# ---- ضربة المدفع: الفلاش لازم يبان عند فم الماسورة، والفحص لازم يمسك غيابه ----
# القاعدة (حمادة، ١ يناير ٢٠٢٧): «مش المدفع بيضرب». الفلاش بيتولد في المولّد،
# والفحص بيقيس اللمعان عند فم الماسورة جوّه دايرة ٠.١٠×عرض اللوجو.
# الفرق مقيس: بالفلاش الخفيف متوسط اللمعان ~١٣٣، وبدونه ~٨٤ (المدفع الدهبي نفسه
# فيه بريق فاتح، فالمقاس على المتوسط مش على أقصى بكسل). الحد ١١٠ في النص،
# فبينه وبين الحالتين مسافة متساوية تقريبًا.
FLASH_MIN_MEAN = 110.0
MUZZLE = (0.703, 0.766)


def _flash_mean(im, box):
    x, y, w, h = box
    L = float(w)
    mx, my = x + w * MUZZLE[0], y + h * MUZZLE[1]
    r = 0.10 * L
    tot = n = 0
    for py in range(int(my - r), int(my + r) + 1):
        for px in range(int(mx - r), int(mx + r) + 1):
            if not (0 <= px < im.width and 0 <= py < im.height):
                continue
            if (px - mx) ** 2 + (py - my) ** 2 > r * r:
                continue
            cr, cg, cb = im.getpixel((px, py))[:3]
            tot += 0.2126 * cr + 0.7152 * cg + 0.0722 * cb
            n += 1
    return (tot / n) if n else 0.0


with tempfile.TemporaryDirectory(prefix="cover_flash_") as ftmp:
    # "default" = الرندر العادي من غير أي متغير، "off" = الاختبار السلبي.
    for mode, want_pass in (("default", True), ("off", False)):
        base = Path(ftmp) / mode
        env = dict(os.environ)
        env.pop("COVER_MUZZLE_FX", None)
        if mode == "off":
            env["COVER_MUZZLE_FX"] = "off"
        r = subprocess.run([sys.executable, str(GEN), *GOOD[:2], GOOD[2], "",
                            "باقي ٣٦ يوم", ON, str(base)],
                           capture_output=True, text=True, env=env)
        if r.returncode != 0:
            print(f"✗ رندر وضع {mode} فشل: {r.stderr.strip()[:160]}")
            fail = 1
            continue
        boxes = {}
        for line in r.stdout.splitlines():
            m = _re.match(r"logo (\S+) (\d+),(\d+),(\d+),(\d+)$", line.strip())
            if m:
                boxes[Path(m.group(1)).name] = tuple(int(m.group(i)) for i in (2, 3, 4, 5))
        for name in EXPECT:
            f = Path(f"{base}_{name}.png")
            box = boxes.get(f.name)
            if not f.exists() or not box:
                print(f"✗ {mode}/{name}: ملف أو صندوق لوجو ناقص")
                fail = 1
                continue
            mean = _flash_mean(_Image.open(f).convert("RGB"), box)
            got = mean >= FLASH_MIN_MEAN
            if got != want_pass:
                if want_pass:
                    print(f"✗ {name}: مفيش ضربة مدفع في الرندر (لمعان الفم {mean:.1f} < {FLASH_MIN_MEAN})")
                else:
                    print(f"✗ {name}: الفحص مش بيمسك غياب الضربة (لمعان {mean:.1f} وده بيعدّي)")
                fail = 1
            else:
                tag = "الضربة موجودة" if want_pass else "الفحص بيمسك غياب الضربة"
                print(f"✓ {mode}/{name}: {tag} (لمعان الفم {mean:.1f})")


# ---- حارس سطر النسبة: نص أو مصدر مش موثّق = رفض، والنص الموثّق = عدّى ----
# العيب اللي المراجع لقطه (١ يناير ٢٠٢٧): القاعدة كانت مكتوبة في AGENTS.md
# والملف مش موجود ومفيش كود بيقراه. القسم ده بيثبت إنها مفروضة فعلًا.
import json as _json

with tempfile.TemporaryDirectory(prefix="cover_src_") as stmp:
    corpus = Path(stmp) / "verified.json"
    corpus.write_text(_json.dumps({"texts": [
        {"text": "نص تجريبي للفحص", "source": "مصدر تجريبي"}
    ]}, ensure_ascii=False), encoding='utf-8')

    def run_src(text, source, out, use_corpus=True):
        env = dict(os.environ)
        env.pop("COVER_VERIFIED_TEXTS", None)
        if use_corpus:
            env["COVER_VERIFIED_TEXTS"] = str(corpus)
        return subprocess.run([sys.executable, str(GEN), GOOD[0], GOOD[1], text, source,
                               "باقي ٣٦ يوم", ON, str(out)],
                              capture_output=True, text=True, env=env)

    cases = [
        # (نص، مصدر، المفروض يعدّي؟، الوصف)
        ("نص تجريبي للفحص", "مصدر تجريبي", True, "نص موثّق بنفس المصدر"),
        ("نص تجريبي للفحص", "مصدر تاني", False, "نفس النص بمصدر مختلف"),
        ("نص مش موثّق خالص", "مصدر تجريبي", False, "نص مش في الملف"),
        ("نص تجريبي للفحص", "", False, "نص نسبة من غير مصدر"),
        ("", "مصدر تجريبي", False, "سطر مصدر من غير نص"),
    ]
    for i, (text, source, ok, label) in enumerate(cases):
        out = Path(stmp) / f"src{i}"
        r = run_src(text, source, out)
        made = list(Path(stmp).glob(f"src{i}*.png"))
        if ok and (r.returncode != 0 or not made):
            print(f"✗ المفروض يعدّي وما عدّاش: {label} — {r.stderr.strip()[:120]}")
            fail = 1
        elif not ok and (r.returncode == 0 or made):
            print(f"✗ المفروض يترفض وعدّى: {label}")
            fail = 1
        else:
            print(f"✓ {'عدّى' if ok else 'مرفوض'}: {label}")

    # وملف النصوص نفسه: لو اتشال، المولّد لازم يقف مش يعدّي.
    r = subprocess.run([sys.executable, str(GEN), GOOD[0], GOOD[1], "نص تجريبي للفحص",
                        "مصدر تجريبي", "باقي ٣٦ يوم", ON, str(Path(stmp) / "nocorpus")],
                       capture_output=True, text=True,
                       env={**os.environ, "COVER_VERIFIED_TEXTS": str(Path(stmp) / "missing.json")})
    if r.returncode == 0:
        print("✗ ملف النصوص الموثّقة مش موجود والمولّد عدّى")
        fail = 1
    else:
        print("✓ ملف النصوص الموثّقة مش موجود = رفض")

if fail:
    print("mk_cover_band self-test: FAIL")
    raise SystemExit(1)
print("mk_cover_band self-test: PASS")
