#!/usr/bin/env python3
"""Three lockups of the brand name: «رمضان» large, «كريم» smaller.

Ratios 60%, 70%, 80%, both words in Lalezar, baseline-aligned (the Arabic
script sits on one baseline; the small word is not floated to the optical
centre of the big one). One sheet, nothing applied to the templates.

    python3 gen/wordmark_ratio.py     # -> out/wordmark-ratio.png
"""
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import paint      # noqa: E402
import tokens as T  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'out')
RATIOS = [(60, '١'), (70, '٢'), (80, '٣')]
BIG = 230
PAL = T.PALETTES['classic']


def lockup(sheet, right_x, base_y, big_px, ratio, pal, gap_em=0.10):
    """Draw «رمضان» + «كريم» on one baseline, right-aligned to right_x."""
    f_big = T.font('lalezar', big_px)
    f_small = T.font('lalezar', big_px * ratio / 100.0)
    w_big = f_big.getlength('رمضان')
    gap = big_px * gap_em
    lay = paint.TypeLayer(sheet.size)
    lay.text((right_x, base_y), 'رمضان', f_big, anchor='rs')
    lay.text((right_x - w_big - gap, base_y), 'كريم', f_small, anchor='rs')
    box = lay.img.getbbox() or (0, 0, 0, 0)
    grad = paint.vgrad(sheet.size, [(0.0, pal['gold_top']), (0.55, pal['gold_mid']),
                                    (1.0, pal['gold_bot'])], dither=1.0)
    return paint.paint_type(sheet, lay, fill=grad,
                            glow=(pal['glow'], max(2, big_px * 0.045), 0.18)), box


def main():
    W, H = 1800, 1380
    sheet = paint.vgrad((W, H), [(0.0, PAL['bg_top']), (0.45, PAL['bg_mid']),
                                 (1.0, PAL['bg_bot'])])
    sheet = paint.vignette(sheet, 0.50)
    sheet = paint.grain(sheet, 5.0, 0.3)
    d = ImageDraw.Draw(sheet)
    d.text((W - 90, 34), 'اسم البراند — «رمضان» كبير و«كريم» أصغر', font=T.font('lalezar', 62),
           fill=T.GOLD, anchor='ra')
    d.text((W - 90, 152), 'both words Lalezar · one baseline · nothing applied yet',
           font=T.font('tajawal', 28), fill=(150, 168, 157), anchor='ra')

    y = 215
    for i, (ratio, num) in enumerate(RATIOS):
        sheet, box = lockup(sheet, W - 150, y + BIG, BIG, ratio, PAL)
        d = ImageDraw.Draw(sheet)          # the lockup returns a new surface
        d.text((95, y + 30), num, font=T.font('cairo_xb', 70), fill=T.GOLD, anchor='la')
        d.text((95, y + 122), '%d%%' % ratio, font=T.font('tajawal', 36),
               fill=(160, 178, 167), anchor='la')
        d.text((W - 150, y + BIG + 96), '«كريم» = %d%% من «رمضان»' % ratio,
               font=T.font('tajawal', 27), fill=(150, 168, 157), anchor='ra')
        y += 385

    os.makedirs(OUT, exist_ok=True)
    p = os.path.join(OUT, 'wordmark-ratio.png')
    sheet.save(p, optimize=True)
    print('wrote', p, sheet.size)


if __name__ == '__main__':
    main()
