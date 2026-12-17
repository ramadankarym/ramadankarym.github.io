#!/usr/bin/env python3
"""The brand wordmark at the size a story-highlight icon shows it (90 px),
with a 4x zoom so the small ر can be judged. Writes out/wordmark-90.png.
"""
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import compose as COMP   # noqa: E402
import paint             # noqa: E402
import tokens as T       # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'out')
TEXT = 'رمضان كريم'
SIZES = [90, 120, 200]


def fitted(t, px, zoom=1):
    """The size the wordmark actually lands at when it must fit a square tile."""
    ft = T.font('lalezar', px * zoom)
    while ft.getlength(TEXT) > t * 0.86 and px > 8:
        px *= 0.94
        ft = T.font('lalezar', px * zoom)
    return ft, px


def strip(px, pal, w=1400, h=230):
    img = paint.vgrad((w, h), [(0.0, pal['bg_top']), (0.55, pal['bg_mid']),
                               (1.0, pal['bg_bot'])])
    img = paint.vignette(img, 0.35)
    lay = paint.TypeLayer((w, h))
    lay.text((w / 2, h / 2), TEXT, T.font('lalezar', px), anchor='mm')
    grad = paint.vgrad((w, h), [(0.1, pal['gold_top']), (0.55, pal['gold_mid']),
                                (0.9, pal['gold_bot'])])
    return paint.paint_type(img, lay, fill=grad, glow=(pal['glow'], px * 0.05, 0.18))


def tile(size, px, pal, zoom=1):
    t = size * zoom
    img = paint.vgrad((t, t), [(0.0, pal['bg_top']), (0.5, pal['bg_mid']),
                               (1.0, pal['bg_bot'])])
    img = paint.vignette(img, 0.45)
    lay = paint.TypeLayer((t, t))
    ft, px = fitted(t, px, zoom)
    lines = [TEXT]
    lh = px * zoom * 1.12
    top = t / 2 - (len(lines) - 1) * lh / 2
    for i, line in enumerate(lines):
        lay.text((t / 2, top + i * lh), line, ft, anchor='mm')
    grad = paint.vgrad((t, t), [(0.15, pal['gold_top']), (0.55, pal['gold_mid']),
                                (0.9, pal['gold_bot'])])
    img = paint.paint_type(img, lay, fill=grad, glow=(pal['glow'], px * zoom * 0.05, 0.18))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, t - 1, t - 1], outline=paint.rgba(pal['line'], 90),
                width=max(1, zoom))
    return img


def main():
    pal = T.PALETTES['classic']
    sheet = Image.new('RGB', (1600, 1240), (8, 20, 16))
    d = ImageDraw.Draw(sheet)
    d.text((1520, 40), 'الاسم «رمضان كريم» بخط Lalezar', font=T.font('tajawal', 46),
           fill=T.GOLD, anchor='ra')
    d.text((1520, 104), 'at exactly 90 px (1:1), inside a 180 px highlight icon, and at 4x',
           font=T.font('tajawal', 26), fill=(140, 160, 148), anchor='ra')

    # 1:1 at exactly 90 px
    sheet.paste(strip(90, pal, w=1400, h=230), (100, 160))
    d.text((1500, 410), 'الاسم على ٩٠ بكسل بالظبط · ١:١', font=T.font('tajawal', 26),
           fill=(170, 186, 175), anchor='ra')

    # highlight icon: 180x180, name fitted
    ft, real = fitted(180, 90)
    sheet.paste(tile(180, 90, pal), (100, 500))
    d.text((100, 700), 'أيقونة هايلايت ١٨٠×١٨٠ — الاسم بينزل لـ %d بكسل علشان يدخل' % real,
           font=T.font('tajawal', 24), fill=(170, 186, 175), anchor='la')

    # the same icon at 4x
    sheet.paste(tile(180, 90, pal, zoom=4), (520, 460))
    d.text((880, 1200), 'نفس الأيقونة مكبّرة ٤×', font=T.font('tajawal', 24),
           fill=(170, 186, 175), anchor='ma')

    os.makedirs(OUT, exist_ok=True)
    p = os.path.join(OUT, 'wordmark-90.png')
    sheet.save(p, optimize=True)
    print('wrote', p, sheet.size, 'fitted px', real)


if __name__ == '__main__':
    main()
