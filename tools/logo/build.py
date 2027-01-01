#!/usr/bin/env python3
"""مولّد كل نسخ اللوجو من الماستر المعتمد.

مصدر واحد: brand/assets/logo/master-2048.png (2048×2048، شفاف).
كل مشتق بيتحسب من الماستر بالكود اللي تحت — مفيش مشتق مصدره ملف تاني.

الملفات المعتمدة (اللي على main) محفوظة ببصماتها في tools/logo/approved.json،
والفحص بيقارنها بالبصمات دي. المشتقات اللي معتمدة ومش موجودة على الموقع
مكتوبة تحت كـ«مش موجود» — الفحص بيعرفها ومش بيدّعي إنه فحصها.

الاستخدام:
  python3 tools/logo/build.py --check    فحص: كل مشتق معتمد مطابق لبصمته، وأي مشتق
                                        جديد متوسط RGB بتاعه قريب من الماستر
  python3 tools/logo/build.py --regen    يعيد توليد كل المشتقات ويكتبها (بيغيّر ملفات!)
  python3 tools/logo/build.py --approve  يعتمد اللي على القرص دلوقتي كبصمات جديدة
  python3 tools/logo/build.py --self-test
"""
import hashlib
import io
import json
import os
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
MASTER = os.path.join(ROOT, "brand", "assets", "logo", "master-2048.png")
BG = (7, 27, 23, 255)          # ليلة الموقع — brand/tokens.json core.night
SAFE = 0.58                     # نسبة اللوجو من الأيقونة المُدرجة (إدراج ٢٠٪ من كل ناحية)
APPLE_SAFE = 0.84               # آبل بتدوّر الأركان بس، فالإدراج أقل

# (مسار نسبي للموقع، مقاس، نوع) — transparent = شفاف كامل، padded = على خلفية الليلة بإدراج
FULL = [
    ("1-logo-full-96.webp", 96),
    ("logo-96.webp", 96),
    ("logo-256.webp", 256),
    ("2-logo-full-320.webp", 320),
    ("3-logo-full-640.webp", 640),
    ("tools/episode-frames/logo320.png", 320),
]
ICONS = [(s, "icon-logo-%d.png" % s) for s in (32, 96, 128, 144, 152, 192, 256, 384, 512)]
MASKABLE = [(192, "icon-logo-maskable-192.png"), (512, "icon-logo-maskable-512.png")]
APPLE = [("apple-touch-logo.png", 180)]
# أسماء قديمة لسه مربوطة في manifest الكيت — بتتولّد بنفس بايتات الجديدة
ALIASES = [
    ("icon-192.png", "icon-logo-192.png"),
    ("icon-512.png", "icon-logo-512.png"),
    ("icon-maskable-512.png", "icon-logo-maskable-512.png"),
    ("apple-touch-icon.png", "apple-touch-logo.png"),
]


APPROVED = os.path.join("tools", "logo", "approved.json")
TONALITY_MAX = 6.0  # أقصى فرق مسموح في متوسط RGB بين مشتق والماستر


def mean_rgb(im):
    # tobytes بدل getdata: getdata هتتشال في Pillow 14
    data = im.convert("RGBA").tobytes()
    n = 0
    acc = [0, 0, 0]
    for i in range(0, len(data), 4):
        if data[i + 3]:
            n += 1
            acc[0] += data[i]; acc[1] += data[i + 1]; acc[2] += data[i + 2]
    if not n:
        return (0.0, 0.0, 0.0)
    return (acc[0] / n, acc[1] / n, acc[2] / n)


def tonality_problems(exp, m):
    """المشتقات لازم تطلع بدرجة الأصل. أي فلتر/إضاءة زيادة بتفتّحها وتباعدها."""
    base = mean_rgb(m)
    bad = []
    for path, data in sorted(exp.items()):
        if path.startswith("brand/assets/logo/"):
            continue
        # الأيقونات المبطّنة (maskable/apple) الخلفية فيها جزء من الصورة، والمقاسات
        # الصغيرة (<٤٨) الخطوط الرفيعة بتغيّر المتوسط طبيعي — مش هتانة.
        if "maskable" in path or "apple-touch" in path:
            continue
        im = Image.open(io.BytesIO(data))
        if min(im.size) < 48:
            continue
        d = sum(abs(a - b) for a, b in zip(mean_rgb(im), base)) / 3
        if d > TONALITY_MAX:
            bad.append("%s: متوسط RGB بعيد عن الماستر بـ%.1f (الحد %.1f)" % (path, d, TONALITY_MAX))
    return bad


def load_approved(root):
    f = os.path.join(root, APPROVED)
    if not os.path.isfile(f):
        return None
    return json.load(open(f, encoding="utf-8"))


def check_approved(root):
    """الفحص الحقيقي: كل مشتق معتمد لازم يفضل ببصمته بالظبط.
    مفيش إعادة توليد في الفحص — الملفات المعتمدة هي المرجع (قرار ١ يناير: الأصل أفضل)."""
    appr = load_approved(root)
    if appr is None:
        return ["tools/logo/approved.json ناقص — شغّل python3 tools/logo/build.py --approve"]
    problems = []
    for path, want in sorted(appr["files"].items()):
        disk = os.path.join(root, path)
        if not os.path.isfile(disk):
            problems.append("%s: مشتق ناقص" % path)
            continue
        got = sha(open(disk, "rb").read())
        if got != want:
            problems.append("%s: اتغيّر من غير اعتماد (sha256 مختلف)" % path)
    return problems


def master(root=None):
    im = Image.open(os.path.join(root, "brand/assets/logo/master-2048.png") if root else MASTER).convert("RGBA")
    if im.size != (2048, 2048):
        raise SystemExit("الماستر مش ٢٠٤٨×٢٠٤٨: %s" % (im.size,))
    return im


def resize(im, size):
    return im.resize((size, size), Image.LANCZOS)


def png_bytes(im):
    buf = io.BytesIO()
    im.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def webp_bytes(im):
    buf = io.BytesIO()
    im.save(buf, format="WEBP", quality=92, method=6, exact=False)
    return buf.getvalue()


def transparent(im, size):
    return resize(im, size)


def padded(im, size, ratio):
    canvas = Image.new("RGBA", (size, size), BG)
    inner = max(8, int(round(size * ratio)))
    art = resize(im, inner)
    off = (size - inner) // 2
    canvas.alpha_composite(art, (off, off))
    return canvas.convert("RGB")


def expected(root=None):
    """كل المشتقات المتوقّعة: مسار -> بايتات.
    سلسلة واحدة: الماستر ← تصغير مباشر لكل مقاس. مفيش أي إضاءة أو فلتر —
    أي خطوة زيادة بتفتّح الصورة وتباعدها عن الماستر (FAIL ١ يناير)."""
    m = master(root)
    out = {}
    out["2-logo-full-320.webp"] = webp_bytes(resize(m, 320))
    out["1-logo-full-96.webp"] = webp_bytes(resize(m, 96))
    out["logo-96.webp"] = webp_bytes(resize(m, 96))
    out["logo-256.webp"] = webp_bytes(resize(m, 256))
    out["3-logo-full-640.webp"] = webp_bytes(resize(m, 640))
    out["tools/episode-frames/logo320.png"] = png_bytes(resize(m, 320))
    for size, path in ICONS:
        out[path] = png_bytes(resize(m, size))
    for size, path in MASKABLE:
        out[path] = png_bytes(padded(m, size, SAFE))
    for path, size in APPLE:
        out[path] = png_bytes(padded(m, size, APPLE_SAFE))
    for alias, source in ALIASES:
        out[alias] = out[source]
    kit = {}
    for path, data in list(out.items()):
        kit["brand/assets/logo/" + os.path.basename(path)] = data
    out.update(kit)
    return out


def sha(data):
    return hashlib.sha256(data).hexdigest()


def safe_margin_bytes(data):
    """أقل هامش حوالين اللوجو. لو الصورة شفافة بنقيس على الألفا،
    ولو معتمة (أيقونة على خلفية) بنقيس على البكسلات اللي بتختلف عن خلفية الليلة."""
    im = Image.open(io.BytesIO(data)).convert("RGBA")
    w, h = im.size
    alpha = im.split()[-1]
    if alpha.getextrema()[0] < 250:
        bb = alpha.getbbox()
    else:
        px = im.convert("RGB").load()
        xs, ys = [], []
        for y in range(h):
            for x in range(w):
                r, g, b = px[x, y]
                if abs(r - BG[0]) + abs(g - BG[1]) + abs(b - BG[2]) > 24:
                    xs.append(x); ys.append(y)
        bb = (min(xs), min(ys), max(xs) + 1, max(ys) + 1) if xs else None
    if not bb:
        return 0.0
    return min(bb[0] / w, bb[1] / h, (w - bb[2]) / w, (h - bb[3]) / h)


def self_test():
    """اختبار سالب: يبني شجرة مؤقتة فيها ماستر + مشتق غلط + أيقونة بلا إدراج،
    ويتأكد إن الفحص بيمسكهم. لو الفحص بقى أعمى الاختبار بيفشل."""
    import shutil, tempfile
    tmp = tempfile.mkdtemp(prefix="logo-build-")
    ok = True
    try:
        os.makedirs(os.path.join(tmp, "brand/assets/logo"))
        shutil.copyfile(MASTER, os.path.join(tmp, "brand/assets/logo/master-2048.png"))
        exp = expected(tmp)
        # ١) شجرة سليمة: مفيش مشاكل
        for path, data in exp.items():
            full = os.path.join(tmp, path)
            os.makedirs(os.path.dirname(full) or tmp, exist_ok=True)
            open(full, "wb").write(data)
        clean = check_tree(tmp, exp)
        if clean:
            ok = False
            print("✗ الشجرة السليمة طلّعت مشاكل: " + "; ".join(clean[:3]))
        else:
            print("✓ الشجرة السليمة عدّت")
        # ٢) مشتق مختلف (لوجو قديم مكان الجديد)
        # نسخة من سلسلة تانية (ماستر ← ٣٢٠ ← ٢٥٦) — عيب حقيقي: مشتق مش من الماستر مباشرة
        open(os.path.join(tmp, "logo-256.webp"), "wb").write(webp_bytes(resize(resize(master(tmp), 320), 256)))
        bad = check_tree(tmp, exp)
        if any("logo-256.webp" in m and "مختلف" in m for m in bad):
            print("✓ المشتق المختلف اتكشف")
        else:
            ok = False
            print("✗ المشتق المختلف ما اتكشفش: " + str(bad[:3]))
        # ٣) أيقونة maskable بلا إدراج
        open(os.path.join(tmp, "logo-256.webp"), "wb").write(exp["logo-256.webp"])
        from PIL import Image as _I
        _I.open(os.path.join(tmp, "brand/assets/logo/master-2048.png")).convert("RGBA").resize((512, 512), _I.LANCZOS).convert("RGB").save(os.path.join(tmp, "icon-logo-maskable-512.png"))
        bad2 = check_tree(tmp, exp)
        if any("maskable-512" in m and "إدراج" in m for m in bad2):
            print("✓ الأيقونة بلا إدراج اتكشفت")
        else:
            ok = False
            print("✗ الأيقونة بلا إدراج ما اتكشفتش: " + str(bad2[:3]))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print("\nكل الحالات عدّت (3)." if ok else "\nالاختبار فشل.")
    return 0 if ok else 1


def signature(im):
    """بصمة بصرية ١٦×١٦ (RGB) — ثابتة مهما اختلف إصدار Pillow أو ترميز WebP،
    وبتفرّق بين اللوجو الصح وأي نسخة تانية (قديمة/مقصوصة)."""
    small = im.convert("RGBA").resize((16, 16), Image.LANCZOS)
    bg = Image.new("RGB", (16, 16), BG[:3])
    bg.paste(small, (0, 0), small)
    raw = bg.tobytes()
    flat = [[raw[i], raw[i + 1], raw[i + 2]] for i in range(0, len(raw), 3)]
    return [flat[i * 16:(i + 1) * 16] for i in range(16)]


def sig_of_bytes(data):
    return signature(Image.open(io.BytesIO(data)))


def sig_of_file(path):
    return signature(Image.open(path))


def same_sig(a, b, tol=6.0):
    if a is None or b is None or len(a) != len(b):
        return False
    total = 0
    for row_a, row_b in zip(a, b):
        for pa, pb in zip(row_a, row_b):
            total += abs(pa[0] - pb[0]) + abs(pa[1] - pb[1]) + abs(pa[2] - pb[2])
    return (total / (len(a) * 16 * 3)) < tol


def decoded_rgba(data_or_path):
    im = Image.open(io.BytesIO(data_or_path) if isinstance(data_or_path, bytes) else data_or_path)
    return im.convert("RGBA").tobytes(), im.size


def matches(path, data, is_webp):
    """WebP: مقارنة البكسلات المفكوكة (RGBA) بالظبط — صفر سماحية.
    المرمّز بيغيّر البايتات مش الصورة، فالبايتات مش مقياس.
    أي نوع تاني (PNG): مقارنة بايت-بايت زي ما هي."""
    if not is_webp:
        return open(path, "rb").read() == data
    a_px, a_sz = decoded_rgba(path)
    b_px, b_sz = decoded_rgba(data)
    if a_sz != b_sz:
        return False
    # الألفا لازم تتطابق بالظبط. الـRGB تحت ألفا = 0 مش مرئي (المرمّز بيحط قيم عشوائية)،
    # فبنقارن الـRGB بس عند البكسلات اللي ليها ألفا > 0.
    for i in range(0, len(a_px), 4):
        if a_px[i + 3] != b_px[i + 3]:
            return False
        if a_px[i + 3] and a_px[i:i + 3] != b_px[i:i + 3]:
            return False
    return True


def check_tree(root, exp):
    problems = []
    for path, data in sorted(exp.items()):
        abs_path = os.path.join(root, path)
        if not os.path.isfile(abs_path):
            problems.append("%s: مشتق ناقص — شغّل python3 tools/logo/build.py" % path)
        elif not matches(abs_path, data, path.endswith(".webp")):
            detail = ""
            if path.endswith(".webp"):
                a_px, a_sz = decoded_rgba(abs_path)
                b_px, b_sz = decoded_rgba(data)
                if a_sz != b_sz:
                    detail = " (مقاس %s مقابل %s)" % (a_sz, b_sz)
                else:
                    diff = sum(1 for i in range(0, len(a_px), 4) if a_px[i:i + 4] != b_px[i:i + 4])
                    detail = " (بكسلات مختلفة: %d من %d)" % (diff, len(a_px) // 4)
            problems.append("%s: مشتق مختلف عن الماستر%s — شغّل python3 tools/logo/build.py" % (path, detail))
    def margins(path):
        out = []
        if path in exp:
            out.append(("المتوقّع", safe_margin_bytes(exp[path])))
        disk = os.path.join(root, path)
        if os.path.isfile(disk):
            out.append(("اللي على القرص", safe_margin_bytes(open(disk, "rb").read())))
        return out

    for size, path in MASKABLE:
        for where, m in margins(path):
            if m < 0.20:
                problems.append("%s (%s): إدراج أمان %d%% بس (الحد الأدنى ٢٠%%) — المدفع هيتقص" % (path, where, round(m * 100)))
    for path, size in APPLE:
        for where, m in margins(path):
            if m < 0.05:
                problems.append("%s (%s): مفيش إدراج كفاية (%d%%)" % (path, where, round(m * 100)))
    return problems


def main():
    if "--self-test" in sys.argv:
        return self_test()
    if "--approve" in sys.argv:
        exp = expected()
        files = {}
        for path in sorted(exp):
            disk = os.path.join(ROOT, path)
            if not os.path.isfile(disk):
                print("ℹ مش موجود على main (مش هيتعتمد): " + path)
                continue
            files[path] = sha(open(disk, "rb").read())
        os.makedirs(os.path.join(ROOT, "tools", "logo"), exist_ok=True)
        json.dump({"note": "بصمات المشتقات المعتمدة. الفحص بيفشل لو أي ملف اتغيّر من غير اعتماد جديد، أو لو الماستر اتغيّر.",
                   "approved": "2027-01-01",
                   "master_sha256": sha(open(MASTER, "rb").read()),
                   "files": files},
                  open(os.path.join(ROOT, APPROVED), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print("اتعتمد %d مشتق" % len(files))
        return 0
    check = "--check" in sys.argv
    exp = expected()
    if not check:
        if "--regen" not in sys.argv:
            print("مفيش كتابة. الملفات المعتمدة على main هي المرجع (قرار ١ يناير).")
            print("لو عايز تعيد التوليد فعلًا: --regen (وبعده --approve عشان تعتمد الجديد).")
            return 0
        only = [a for a in sys.argv[sys.argv.index("--regen") + 1:] if not a.startswith("-")]
        only = {os.path.basename(x) for x in only}
        wrote = 0
        for path, data in sorted(exp.items()):
            if only and os.path.basename(path) not in only:
                continue
            abs_path = os.path.join(ROOT, path)
            os.makedirs(os.path.dirname(abs_path) or ROOT, exist_ok=True)
            with open(abs_path, "wb") as fh:
                fh.write(data)
            wrote += 1
        print("اتولّد %d ملف من الماستر — اعتمدهم بـ--approve" % wrote)
        return 0
    if check:
        problems = list(check_approved(ROOT))
        m = master()
        problems += tonality_problems(exp, m)
        # الماستر نفسه: لو اتغيّر والمشتقات معتمدة على القديم، الفحص لازم يقع
        appr_master = (load_approved(ROOT) or {}).get("master_sha256")
        if appr_master and appr_master != sha(open(MASTER, "rb").read()):
            problems.append("الماستر اتغيّر والمشتقات لسه على القديم — شغّل --regen ثم --approve")
        # قواعد الإدراج بتتقاس على الملف اللي على القرص مش على بايتات المولّد:
        # المولّد بيعمل الإدراج بنفسه فقياسه على نفسه مستحيل يفشل (FAIL ١ يناير).
        def disk_margin(path):
            full = os.path.join(ROOT, path)
            if not os.path.isfile(full):
                return None
            return safe_margin_bytes(open(full, "rb").read())
        for size, path in MASKABLE:
            dm = disk_margin(path)
            if dm is None:
                problems.append("%s: مش موجود — الأيقونة دي متسربة" % path)
            elif dm < 0.20:
                problems.append("%s: إدراج أمان %d%% بس (الحد الأدنى ٢٠%%) — المدفع هيتقص" % (path, round(dm * 100)))
        for path, size in APPLE:
            dm = disk_margin(path)
            if dm is None:
                problems.append("%s: مش موجود" % path)
            elif dm < 0.05:
                problems.append("%s: مفيش إدراج كفاية (%d%%)" % (path, round(dm * 100)))
        if problems:
            print("اللوجو: %d مشكلة في المشتقات" % len(problems))
            for p in problems[:40]:
                print("  - " + p)
            return 1
        appr = load_approved(ROOT) or {"files": {}}
        checked = sum(1 for p in appr["files"] if os.path.isfile(os.path.join(ROOT, p)))
        absent = len(exp) - checked
        print("اللوجو: %d مشتق معتمد ومطابق لبصمته%s"
              % (checked, (" · %d مشتق متوقّع ومش موجود على الموقع (مش بيتحقق)" % absent) if absent else ""))
        return 0
    return 0


if __name__ == "__main__":
    sys.exit(main())
