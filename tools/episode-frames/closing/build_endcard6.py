"""End card v6: «رمضان كريم» set in El Messiri (single line, gold gradient and
glow), the URL centred, the production credit lower and separate, everything
else as approved.

Runs from a clean checkout: every path resolves relative to this file. Fonts
come from ../fonts (override with EP1_FONTS), the logo from ../logo320.png, and
output goes to ./out (override with EP1_OUT). Needs Pillow only.
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)

import manuscript as MS  # noqa: E402  (shared helpers, unchanged)
import build2 as B       # noqa: E402

FONTS = os.environ.get('EP1_FONTS', os.path.join(ROOT, 'fonts'))
OUT = os.environ.get('EP1_OUT', os.path.join(HERE, 'out'))
os.makedirs(OUT, exist_ok=True)

W, H = MS.W, MS.H
F_UI = B.F_UI
F_UI_R = B.F_UI_R
F_HEAD = os.path.join(FONTS, 'ElMessiri', 'ElMessiri-Variable.ttf')
LOGO = os.path.join(ROOT, 'logo320.png')
AXIS = 700
TEXT = 'رمضان كريم'
TARGET_W = 700
CY = 860


def head_font(size):
    ft = ImageFont.truetype(F_HEAD, size)
    try:
        ft.set_variation_by_axes([AXIS])
    except Exception as e:
        print('variation failed', e)
    return ft


def build(cy, target, tag):
    img = MS.ground(W, H)
    img = MS.dust(img, 120, 11, 80)
    img = Image.alpha_composite(img, MS.tint_gold(MS.ornament_layer(W, H), (0, 700)))

    lg = Image.open(LOGO).convert('RGBA')
    lw = 150
    img.alpha_composite(lg.resize((lw, lw), Image.LANCZOS), ((W - lw) // 2, 250))

    lo, hi = 40, 400
    while hi - lo > 2:
        mid = (lo + hi) // 2
        bb = head_font(mid).getbbox(TEXT, direction='rtl')
        if bb[2] - bb[0] <= target:
            lo = mid
        else:
            hi = mid
    ft = head_font(lo)
    mask = Image.new('L', (W, H), 0)
    ImageDraw.Draw(mask).text((W // 2, cy), TEXT, font=ft, fill=255, anchor='mm', direction='rtl')
    bb = mask.getbbox()
    print(tag, 'size', lo, 'bbox', bb, 'w', bb[2] - bb[0], 'h', bb[3] - bb[1])

    glow = mask.filter(ImageFilter.GaussianBlur(70)).point(lambda v: int(v * 0.5))
    g = Image.new('RGBA', (W, H), (255, 214, 140, 255))
    g.putalpha(glow)
    img = Image.alpha_composite(img, g)
    grad = MS.gold_fill((W, H), (bb[1], bb[3])).convert('RGBA')
    grad.putalpha(mask)
    img = Image.alpha_composite(img, grad)

    B.draw_text(img, (W // 2, 1058), 'كل عام وأنتم بخير', B.f(F_UI, 62), (246, 226, 176, 255), blur=4)
    img = MS.flourish(img, 540, 1268, 44)
    B.draw_text(img, (W // 2, 1636), 'ramadankarym.github.io', B.f(F_UI, 38),
                (222, 204, 156, 245), anchor='mm', blur=3)
    B.draw_text(img, (W // 2, 1706), 'إنتاج رمضان كريم', B.f(F_UI_R, 30),
                (198, 180, 138, 232), anchor='mm', blur=3)
    out = os.path.join(OUT, 'endcard-%s.png' % tag)
    img.convert('RGB').save(out)
    img.convert('RGB').resize((540, 960), Image.LANCZOS).save(os.path.join(OUT, 'ec-%s-preview.jpg' % tag), quality=93)
    print('saved', out)


if __name__ == '__main__':
    build(CY, TARGET_W, 'v6')
