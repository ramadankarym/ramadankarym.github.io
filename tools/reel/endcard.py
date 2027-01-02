# -*- coding: utf-8 -*-
"""كارت نهاية الريل — يبني فريمات الكارت من القالب المقفول (reel/template-lock.md).

الاستخدام:
    python3 tools/reel/endcard.py --from 259 --to 363 --out <dir>
    python3 tools/reel/endcard.py --frame 259 --out <file.png>

المدخلات: reel/assets/bg_end.png · reel/assets/fonts/ · brand/assets/logo/master-2048.png
المخرجات: فريمات ١٠٨٠×١٩٢٠ (PNG) أو فريم واحد.

الفرق عن المولّد القديم (٢ يناير ٢٠٢٧):
  ١) اللوجو على ٢٩٠ بدل ٣٦٠ — كان بيتراكب ٥٠px مع «رمضان كريم» اللي بيبدأ ٧٣٠.
  ٢) الأركان نجوم من bg_end.png نفسه — مفيش لوجوهات أركان (دي كانت من خطوة زيادة
     بتحط لوجو في الأركان؛ الضربة لوحدها هي اللي بتتطبق بعد الكارت).
  ٣) سطر المشاركة: «ابعت الريل للي فكرت فيه» بدل «لحد تفتكره».

فم المدفع للفريم الناتج: (612, 599) — مسجّل في templates/logo-muzzle.json باسم
reel-endcard-1080x1920-v3. بعد الكارت: cannon_signoff.py --at 5/30 --muzzle 612,599.
"""
import argparse
import math
import os
import random
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H = 1080, 1920
GOLD = (232, 196, 106)
WHITE = (255, 255, 255)
LOGO_Y = 290
LOGO_SIZE = 420
SHARE_TEXT = "ابعت الريل للي فكرت فيه"
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ASSETS = os.path.join(ROOT, "reel", "assets")
FONTS = os.path.join(ASSETS, "fonts")
LOGO_PNG = os.path.join(ROOT, "brand", "assets", "logo", "master-2048.png")


def fnt(name, size):
    return ImageFont.truetype(os.path.join(FONTS, name), size)


def text_img(txt, font, fill):
    im = Image.new("RGBA", (W, 300), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((W // 2, 150), txt, font=font, fill=fill + (255,),
                            anchor="mm", direction="rtl", language="ar", align="center")
    bb = im.getbbox()
    return im.crop((max(0, bb[0] - 20), max(0, bb[1] - 20), min(W, bb[2] + 20), min(300, bb[3] + 20)))


GS = 760
_glow = Image.new("L", (GS, GS), 0)
ImageDraw.Draw(_glow).ellipse([190, 190, GS - 190, GS - 190], fill=255)
_glow = _glow.filter(ImageFilter.GaussianBlur(120))
_glow_gold = Image.new("RGB", (GS, GS), GOLD)
_rnd = random.Random(2912)
_parts = [(_rnd.uniform(60, W - 60), _rnd.uniform(0, H), _rnd.uniform(8, 26),
           _rnd.uniform(0.25, 0.7), _rnd.choice([1.5, 2, 2.5, 3])) for _ in range(46)]


def animate(t):
    """نفس حركة هالة وكارت النهاية القديمة — مفيش فريم ساكن."""
    base = Image.open(os.path.join(ASSETS, "bg_end.png")).convert("RGB").copy()
    d = ImageDraw.Draw(base, "RGBA")
    gx = int(W / 2 - GS / 2 + 260 * math.sin(0.33 * t + 4))
    gy = int(760 - GS / 2 + 420 * math.cos(0.21 * t))
    a = int(26 + 14 * math.sin(1.7 * t))
    base.paste(_glow_gold, (gx, gy), _glow.point(lambda v: int(v * a / 255)))
    la = int(22 + 14 * math.sin(2.4 * t))
    base.paste(_glow_gold, (int(W / 2 - GS / 2), int(196 - GS / 2)),
               _glow.point(lambda v: int(v * la / 255)))
    for (px, py, sp, al, rr) in _parts:
        y = (py - sp * t) % H
        x = px + 12 * math.sin(0.6 * t + px)
        d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=GOLD + (int(al * 120),))
    return base.convert("RGBA")


def build(t=0.0):
    base = animate(t)
    logo = Image.open(LOGO_PNG).convert("RGBA").resize((LOGO_SIZE, LOGO_SIZE), Image.LANCZOS)
    base.alpha_composite(logo, ((W - LOGO_SIZE) // 2, LOGO_Y))
    layers = [
        (text_img("رمضان كريم", fnt("Lalezar-Regular.ttf", 140), GOLD), 730),
        (text_img("كل عام وأنتم بخير", fnt("Tajawal-ExtraBold.ttf", 66), WHITE), 965),
        (text_img(SHARE_TEXT, fnt("Tajawal-ExtraBold.ttf", 54), GOLD), 1075),
        (text_img("ramadankarym.github.io", ImageFont.truetype(
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 54), GOLD), 1520),
    ]
    for img, y in layers:
        base.alpha_composite(img, (int((W - img.width) / 2), y))
    return base.convert("RGB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--frame", type=int, help="رقم فريم واحد على التايم لاين")
    ap.add_argument("--from", dest="start", type=int)
    ap.add_argument("--to", dest="end", type=int)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    if a.frame is not None:
        build(a.frame / a.fps).save(a.out)
        print(a.out)
        return
    if a.start is None or a.end is None:
        raise SystemExit("لازم --frame أو --from/--to")
    os.makedirs(a.out, exist_ok=True)
    for f in range(a.start, a.end + 1):
        build(f / a.fps).save(os.path.join(a.out, "%05d.png" % (f - a.start + 1)))
    print(os.path.join(a.out, "frames=%d" % (a.end - a.start + 1)))


if __name__ == "__main__":
    main()
