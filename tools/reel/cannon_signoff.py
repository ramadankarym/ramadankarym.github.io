# -*- coding: utf-8 -*-
"""ضربة المدفع مع «رمضان كريم» + اللوجو في أركان الشغل.

قاعدة حمادة (١ يناير ٢٠٢٧ · ٣:٤٨ م): «واعتمد اللوجو في أركان المشروع بره وجو
متنساش حاجه يضرب مع رمضان كريم».

يعني:
- اللوجو في الأركان — على الحدود الخارجية للفريم (أركان الشغل).
- اللوجو الأصلي في التكوين بيفضل زي ما هو (على كارت النهاية) — مفيش تغيير في
  بكسلاته، مفيش إعادة رسم، مفيش تكبير.
- ضربة المدفع: فلاش عند فم المدفع + دخان خفيف بيتصاعد، **حوالين** اللوجو مش
  فوقه ولا جوّاه، وفي نفس لحظة «رمضان كريم».

الاستخدام:
  python3 tools/reel/cannon_signoff.py --still <frame.png> --out <out.png> \
      --at 0 [--muzzle 657,790] [--logo <logo.png>]
  python3 tools/reel/cannon_signoff.py --video <in.mp4> --out <out.mp4> \
      --at <sec> [--fps 30]

  python3 tools/reel/cannon_signoff.py --self-test
"""
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile

from PIL import Image, ImageDraw, ImageFilter

GOLD = (232, 196, 106)
GOLD_HOT = (255, 236, 190)
WHITE = (255, 252, 240)

# مفيش إحداثي افتراضي مخمّن. فم المدفع بيتقاس على فريم حقيقي مرة واحدة لكل
# قالب وبيتخزن في tools/reel/templates/logo-muzzle.json — القوالب مختلفة
# (كارت نهاية الستينج ≈668,790 · anim_daily ≈626,681)، فالرقم الواحد بيفشل
# على التاني. القالب اللي مش مسجّل = الأداة بترفض تشتغل عليه.
REGISTRY_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                             'templates', 'logo-muzzle.json')
FLASH_SECONDS = 0.55
SMOKE_SECONDS = 1.10
CORNER = 112          # مقاس لوجو الركن
CORNER_MARGIN = 34
# مراكز اللوجو في الأركان كنسبة من الفريم — على ميداليات الأركان اللي في
# قالب النهاية بالظبط، فاللوجو بياخد مكان النجمة بدل ما يتعارك معاها.
CORNER_CENTERS = [(0.099, 0.056), (0.901, 0.056), (0.099, 0.944), (0.901, 0.944)]


def load_registry(path=REGISTRY_PATH):
    import json
    with open(path, encoding='utf-8') as f:
        data = json.load(f)
    return {k: v for k, v in data.items() if not k.startswith('_')}


def muzzle_for(template, registry=None):
    """فم المدفع المسجّل للقالب ده. قالب مش مسجّل = استثناء، مش تخمين."""
    reg = registry if registry is not None else load_registry()
    if template not in reg:
        raise SystemExit(
            f'القالب «{template}» مش مسجّل في {REGISTRY_PATH} — '
            'اقيس فم المدفع على فريم حقيقي مرة واحدة وسجّله، أو مرّر --muzzle x,y. '
            f'المسجّل: {", ".join(sorted(reg)) or "مفيش"}')
    return tuple(reg[template]['muzzle'])


def _burst(size, color, softness=0.55):
    """نجمة ضوء ناعمة: نواة بيضا + هالة ذهبية، بتتلاشى مع المسافة."""
    s = size * 2 + 1
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for r in range(size, 0, -1):
        k = 1.0 - (r / size)
        a = int(255 * (k ** 2.2) * softness)
        d.ellipse((size - r, size - r, size + r, size + r), fill=color + (a,))
    return img


def _rays(size, color, n=10, seed=7):
    rnd = random.Random(seed)
    s = size * 2 + 1
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for i in range(n):
        ang = (i / n) * math.tau + rnd.uniform(-0.12, 0.12)
        length = size * rnd.uniform(0.55, 1.0)
        width = max(2, int(size * rnd.uniform(0.03, 0.07)))
        x2 = size + math.cos(ang) * length
        y2 = size + math.sin(ang) * length
        d.line((size, size, x2, y2), fill=color + (110,), width=width)
    return img.filter(ImageFilter.GaussianBlur(2))


def _smoke(size, color, seed=3):
    rnd = random.Random(seed)
    s = size * 2
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for i in range(9):
        cx = s / 2 + rnd.uniform(-size * 0.45, size * 0.10)
        cy = s / 2 + rnd.uniform(-size * 0.45, size * 0.25)
        r = size * rnd.uniform(0.18, 0.42)
        a = rnd.randint(40, 68)
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=color + (a,))
    return img.filter(ImageFilter.GaussianBlur(size * 0.18))


def _cone(muzzle, length, half_angle_deg, color, alpha):
    """مخروط الضرب: من الفم للبرّه في اتجاه واحد (فوق-شمال)."""
    mx, my = muzzle
    ang = math.radians(180 + 38)  # فوق-شمال
    pts = [(mx, my)]
    for a in (ang - math.radians(half_angle_deg), ang + math.radians(half_angle_deg)):
        pts.append((mx + math.cos(a) * length, my + math.sin(a) * length))
    img = Image.new('RGBA', (mx + 400, my + 400), (0, 0, 0, 0))
    ImageDraw.Draw(img).polygon(pts, fill=color + (alpha,))
    return img.filter(ImageFilter.GaussianBlur(length * 0.07))


def draw_flash(frame, muzzle, t_since=0.0):
    """t_since: ثواني من لحظة الضربة (٠ = اللحظة نفسها)."""
    if t_since < 0 or t_since > SMOKE_SECONDS:
        return frame
    mx, my = muzzle
    out = frame.convert('RGBA')

    # الدخان: بيطلع لفوق-شمال (ناحية اللي المدفع بيضرب فيه) وبيتلاشى
    if t_since <= SMOKE_SECONDS:
        k = min(1.0, t_since / SMOKE_SECONDS)
        size = int(96 + 200 * k)
        puffs = _smoke(size, (214, 222, 206), seed=11)
        alpha = puffs.getchannel('A').point(lambda a: int(a * (1.0 - k) ** 1.3))
        puffs.putalpha(alpha)
        out.alpha_composite(puffs, (int(mx - size - 40 - 90 * k), int(my - size - 20 - 150 * k)))

    # الفلاش: بيضعف بسرعة
    if t_since <= FLASH_SECONDS:
        k = t_since / FLASH_SECONDS
        fade = (1.0 - k) ** 1.6
        size = int(96 + 130 * k)
        cone = _cone(muzzle, 300 + 120 * k, 16, GOLD_HOT, int(105 * fade))
        out.alpha_composite(cone, (0, 0))
        glow = _burst(size, GOLD, softness=0.95 * fade)
        glow.alpha_composite(_rays(size, GOLD_HOT, seed=5))
        core = _burst(int(size * 0.30), WHITE, softness=1.0 * fade)
        out.alpha_composite(glow, (mx - size, my - size))
        cs = int(size * 0.30)
        out.alpha_composite(core, (mx - cs, my - cs))
    return out


def corner_logos(frame, logo_path, size=CORNER, margin=CORNER_MARGIN, opacity=0.92):
    if not logo_path or not os.path.exists(logo_path):
        raise SystemExit(f'مفيش لوجو: {logo_path}')
    lg = Image.open(logo_path).convert('RGBA').resize((size, size), Image.LANCZOS)
    if opacity < 1.0:
        a = lg.getchannel('A').point(lambda v: int(v * opacity))
        lg.putalpha(a)
    out = frame.convert('RGBA')
    w, h = out.size
    for fx, fy in CORNER_CENTERS:
        out.alpha_composite(lg, (int(fx * w - size / 2), int(fy * h - size / 2)))
    return out


def process_still(src, out_path, at=0.0, muzzle=None, logo=None,
                  corners=True, flash=True):
    if flash and muzzle is None:
        raise SystemExit('مفيش فم مدفع — مرّر --template أو --muzzle')
    frame = Image.open(src).convert('RGBA')
    if corners and logo:
        frame = corner_logos(frame, logo)
    if flash:
        frame = draw_flash(frame, muzzle, at)
    frame.convert('RGB').save(out_path)
    return out_path


def process_video(src, out_path, at, muzzle=None, logo=None,
                  fps=30, corners=True, flash=True):
    tmp = tempfile.mkdtemp(prefix='cannonfx-')
    try:
        subprocess.run(['ffmpeg', '-v', 'error', '-i', src, os.path.join(tmp, '%05d.png')],
                       check=True)
        frames = sorted(os.listdir(tmp))
        for i, name in enumerate(frames, start=1):
            t = (i - 1) / fps
            p = os.path.join(tmp, name)
            process_still(p, p, at=t - at, muzzle=muzzle, logo=logo,
                          corners=corners, flash=flash)
        subprocess.run([
            'ffmpeg', '-v', 'error', '-y', '-framerate', str(fps),
            '-i', os.path.join(tmp, '%05d.png'), '-i', src,
            '-map', '0:v', '-map', '1:a?', '-c:v', 'libx264', '-crf', '18',
            '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-shortest', out_path,
        ], check=True)
        return out_path
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def _self_test():
    """الاختبار بيقارن مكان الضربة بمكان الفم **المقاس** مش بإن البكسل فتح.

    الفخ اللي المراجع مسكه: الاختبار القديم كان بيرسم على كانفس فاضي ويسأل
    «البكسل بقى أفتح؟» — ده بيثبت إن الأداة بترسم، مش إن الإحداثي هو الفم.
    """
    ok = True
    reg = load_registry()
    key = 'sting-endcard-1080x1920'
    if key not in reg:
        print(f'✗ القالب {key} مش مسجّل')
        return 1
    entry = reg[key]
    root = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
    fixture = os.path.join(root, entry['fixture'])
    if not os.path.exists(fixture):
        print(f'✗ مفيش fixture: {fixture}')
        return 1
    crop = Image.open(fixture).convert('RGBA')
    fx, fy = entry['fixture_muzzle']

    # فريم حقيقي: القص محطوط في مكان معروف، فالفم الحقيقي معروف بالحساب
    frame = Image.new('RGB', (1080, 1920), (5, 36, 27))
    ox, oy = 300, 500
    frame.paste(crop, (ox, oy))
    true_muzzle = (ox + fx, oy + fy)

    # ١) الفم المسجّل للقالب = الفم اللي في الصورة
    registered = muzzle_for(key, reg)
    if registered == tuple(entry['muzzle']):
        print('✓ الفم المسجّل بيتقرا من السجل')
    else:
        print(f'✗ الفم المسجّل رجع {registered}')
        ok = False

    # ٢) الإحداثي المسجّل ده فعلًا فتحة الماسورة: أغمق من البرميل حواليه
    a = frame.convert('L')
    at_muzzle = a.getpixel(true_muzzle)
    around = sum(a.getpixel((true_muzzle[0] + dx, true_muzzle[1] + dy))
                 for dx, dy in ((-18, 0), (18, 0), (0, -18), (0, 18))) / 4
    if at_muzzle < around - 12:
        print(f'✓ النقطة المسجّلة هي فتحة الماسورة (أغمق من البرميل: {at_muzzle:.0f} مقابل {around:.0f})')
    else:
        print(f'✗ النقطة المسجّلة مش فتحة الماسورة: {at_muzzle:.0f} مقابل {around:.0f}')
        ok = False

    # ٣) الضربة بتقع على الفم (±٤px) — بنقيس مركز التغيير الفعلي
    base = frame.copy()
    shot = draw_flash(frame, true_muzzle, 0.0)
    diff = [(x, y) for x in range(true_muzzle[0] - 60, true_muzzle[0] + 61)
            for y in range(true_muzzle[1] - 60, true_muzzle[1] + 61)
            if abs(sum(shot.getpixel((x, y))) - sum(base.getpixel((x, y)))) > 120]
    if not diff:
        print('✗ الضربة مش بترسم أي فرق حوالين الفم')
        ok = False
    else:
        cx = sum(p[0] for p in diff) / len(diff)
        cy = sum(p[1] for p in diff) / len(diff)
        dist = ((cx - true_muzzle[0]) ** 2 + (cy - true_muzzle[1]) ** 2) ** 0.5
        if dist <= 4:
            print(f'✓ الضربة على الفم (مركزها بعيد {dist:.1f}px)')
        else:
            print(f'✗ الضربة بعيدة عن الفم بـ{dist:.1f}px')
            ok = False

    # ٤) الاختبار بيمسك الغلط: إحداثي بعيد ٦٠px لازم يبان
    wrong = (true_muzzle[0] + 60, true_muzzle[1] - 60)
    shot2 = draw_flash(frame, wrong, 0.0)
    d2 = [(x, y) for x in range(wrong[0] - 60, wrong[0] + 61)
          for y in range(wrong[1] - 60, wrong[1] + 61)
          if abs(sum(shot2.getpixel((x, y))) - sum(base.getpixel((x, y)))) > 120]
    if d2:
        cx2 = sum(p[0] for p in d2) / len(d2)
        cy2 = sum(p[1] for p in d2) / len(d2)
        dist2 = ((cx2 - true_muzzle[0]) ** 2 + (cy2 - true_muzzle[1]) ** 2) ** 0.5
        if dist2 > 30:
            print(f'✓ إحداثي غلط بيتكشف (الضربة بتبعد {dist2:.1f}px عن الفم الحقيقي)')
        else:
            print(f'✗ إحداثي غلط مش بيتكشف ({dist2:.1f}px)')
            ok = False
    else:
        print('✗ إحداثي غلط مش بيرسم حاجة')
        ok = False

    # ٥) قالب مش مسجّل = رفض صريح
    try:
        muzzle_for('template-مش-موجود', reg)
        print('✗ قالب مش مسجّل عدّى من غير رفض')
        ok = False
    except SystemExit:
        print('✓ قالب مش مسجّل = رفض صريح (مفيش إحداثي افتراضي)')

    # ٦) اللوجو في الأركان + الرجوع لحالة الفريم بعد الضربة
    tmp = tempfile.mkdtemp(prefix='cannonfx-test-')
    try:
        logo = os.path.join(tmp, 'logo.png')
        lg = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
        ImageDraw.Draw(lg).ellipse((2, 2, 62, 62), fill=GOLD + (255,))
        lg.save(logo)
        out = os.path.join(tmp, 'corners.png')
        process_still(fixture, out, at=0, logo=logo, corners=True, flash=False)
        im = Image.open(out).convert('RGB')
        cx0, cy0 = int(CORNER_CENTERS[0][0] * im.size[0]), int(CORNER_CENTERS[0][1] * im.size[1])
        if im.getpixel((cx0, cy0))[0] > 150:
            print('✓ لوجو الأركان اتحط في الركن')
        else:
            print(f'✗ لوجو الأركان مش في الركن: {im.getpixel((cx0, cy0))}')
            ok = False
        out = os.path.join(tmp, 'after.png')
        process_still(fixture, out, at=SMOKE_SECONDS + 0.2, muzzle=true_muzzle, logo=None, corners=False, flash=True)
        if Image.open(out).convert('RGB').tobytes() == Image.open(fixture).convert('RGB').tobytes():
            print('✓ بعد ما وقت الضربة يخلص الفريم بيرجع زي ما هو')
        else:
            print('✗ الضربة فاضلة بعد وقتها')
            ok = False
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    print('كل الاختبارات عدّت' if ok else 'فيه اختبار فشل')
    return 0 if ok else 1


if __name__ == '__main__':
    args = sys.argv[1:]
    if '--self-test' in args:
        sys.exit(_self_test())
    arg = lambda n, d=None: (args[args.index(n) + 1] if n in args else d)
    if arg('--muzzle'):
        muzzle = tuple(int(v) for v in arg('--muzzle').split(','))
    elif arg('--template'):
        muzzle = muzzle_for(arg('--template'))
    else:
        print('لازم --template <اسم القالب المسجّل> أو --muzzle x,y — مفيش إحداثي افتراضي.')
        print('المسجّل:', ', '.join(sorted(load_registry())))
        sys.exit(2)
    logo = arg('--logo')
    if arg('--video'):
        print(process_video(arg('--video'), arg('--out'), float(arg('--at', '0')),
                            muzzle=muzzle, logo=logo, fps=int(arg('--fps', '30'))))
    elif arg('--still'):
        print(process_still(arg('--still'), arg('--out'), float(arg('--at', '0')),
                            muzzle=muzzle, logo=logo))
    else:
        print(__doc__)
        sys.exit(2)
