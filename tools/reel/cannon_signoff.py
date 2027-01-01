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

# فم المدفع على كارت النهاية ١٠٨٠×١٩٢٠ (اتقاس بالعين على فريم الريل:
# برميل المدفع في اللوجو بيفتح ناحية الشمال-فوق).
DEFAULT_MUZZLE = (612, 742)  # فم المدفع + شوية في اتجاه الضرب (فوق-شمال، في السما فوق الجامع)
FLASH_SECONDS = 0.55
SMOKE_SECONDS = 1.10
CORNER = 112          # مقاس لوجو الركن
CORNER_MARGIN = 34
# مراكز اللوجو في الأركان كنسبة من الفريم — على ميداليات الأركان اللي في
# قالب النهاية بالظبط، فاللوجو بياخد مكان النجمة بدل ما يتعارك معاها.
CORNER_CENTERS = [(0.099, 0.056), (0.901, 0.056), (0.099, 0.944), (0.901, 0.944)]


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


def process_still(src, out_path, at=0.0, muzzle=DEFAULT_MUZZLE, logo=None,
                  corners=True, flash=True):
    frame = Image.open(src).convert('RGBA')
    if corners and logo:
        frame = corner_logos(frame, logo)
    if flash:
        frame = draw_flash(frame, muzzle, at)
    frame.convert('RGB').save(out_path)
    return out_path


def process_video(src, out_path, at, muzzle=DEFAULT_MUZZLE, logo=None,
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
    ok = True
    tmp = tempfile.mkdtemp(prefix='cannonfx-test-')
    try:
        base = Image.new('RGB', (1080, 1920), (5, 36, 27))
        src = os.path.join(tmp, 'frame.png')
        base.save(src)
        logo = os.path.join(tmp, 'logo.png')
        lg = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
        ImageDraw.Draw(lg).ellipse((2, 2, 62, 62), fill=GOLD + (255,))
        lg.save(logo)

        out = os.path.join(tmp, 'plain.png')
        process_still(src, out, at=0, muzzle=DEFAULT_MUZZLE, logo=None,
                      corners=False, flash=False)
        a = Image.open(src).convert('RGB')
        b = Image.open(out).convert('RGB')
        if a.tobytes() != b.tobytes():
            print('✗ من غير لوجو ولا ضربة: الفريم لازم يفضل زي ما هو')
            ok = False
        else:
            print('✓ من غير لوجو ولا ضربة: الفريم زي ما هو')

        out = os.path.join(tmp, 'corners.png')
        process_still(src, out, at=0, logo=logo, corners=True, flash=False)
        im = Image.open(out).convert('RGB')
        cx, cy = int(CORNER_CENTERS[0][0] * im.size[0]), int(CORNER_CENTERS[0][1] * im.size[1])
        px = im.getpixel((cx, cy))
        if px[0] > 150:
            print('✓ لوجو الأركان اتحط في الركن (بكسل دهبي)')
        else:
            print(f'✗ لوجو الأركان مش في الركن: {px}')
            ok = False

        out = os.path.join(tmp, 'flash.png')
        process_still(src, out, at=0, logo=None, corners=False, flash=True)
        im = Image.open(out).convert('RGB')
        mx, my = DEFAULT_MUZZLE
        near = im.getpixel((mx, my))
        far = im.getpixel((60, 1800))
        if sum(near) > sum(far) + 90:
            print('✓ الضربة بتنوّر عند فم المدفع')
        else:
            print(f'✗ الضربة مش ظاهرة عند الفم: {near} مقابل {far}')
            ok = False

        out = os.path.join(tmp, 'after.png')
        process_still(src, out, at=SMOKE_SECONDS + 0.2, logo=None, corners=False, flash=True)
        im = Image.open(out).convert('RGB')
        if im.getpixel((mx, my)) == (5, 36, 27):
            print('✓ بعد ما الضربة تخلص الفريم بيرجع زي ما هو')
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
    muzzle = DEFAULT_MUZZLE
    if arg('--muzzle'):
        muzzle = tuple(int(v) for v in arg('--muzzle').split(','))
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
