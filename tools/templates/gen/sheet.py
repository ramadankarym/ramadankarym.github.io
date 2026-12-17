#!/usr/bin/env python3
"""Contact sheets: one per design family, all eight sizes plus the variants.

    python3 gen/sheet.py            # every family -> out/sheets/
    python3 gen/sheet.py --family night
"""
import argparse
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import canvases as C     # noqa: E402
import families as F     # noqa: E402
import tokens as T       # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
TPL = os.path.dirname(HERE)
OUT = os.path.join(TPL, 'out')
SHEETS = os.path.join(OUT, 'sheets')

BG = (8, 20, 16)
PANEL = (13, 30, 24)
INK = (238, 232, 214)
GOLD = (228, 199, 131)
MUTE = (140, 160, 148)

W = 2400
M = 90
GAP = 44


def font(key, size):
    return T.font(key, size)


def label(d, xy, text, size=30, fill=INK, anchor='ma', key='tajawal'):
    d.text(xy, text, font=font(key, size), fill=fill, anchor=anchor)


def paste_fit(canvas, img, x, y, max_w, max_h):
    s = min(max_w / img.width, max_h / img.height)
    w, h = int(img.width * s), int(img.height * s)
    im = img.resize((w, h), Image.LANCZOS)
    canvas.paste(im, (int(x + (max_w - w) / 2), int(y)))
    return w, h


def row_height(items, cell_w, max_h):
    hs = []
    for im in items:
        s = min(cell_w / im.width, max_h / im.height)
        hs.append(im.height * s)
    return max(hs)


def build(family, outdir=OUT, seed=0):
    paths = {}
    for v in family.variants:
        for c in C.CANVASES:
            p = os.path.join(outdir, '%s-%s-%s.png' % (family.key, v['id'], c['key']))
            if os.path.exists(p):
                paths[(v['id'], c['key'])] = p
    if not paths:
        raise SystemExit('nothing rendered for %s yet' % family.key)

    main_v = family.variants[0]['id']
    rows = [
        (['post', 'square', 'story'], 620),
        (['og', 'cover_desktop', 'thumb'], 380),
        (['cover_mobile', 'banner'], 340),
    ]
    var_row = [v['id'] for v in family.variants if (v['id'], 'post') in paths]

    usable = W - 2 * M
    imgs = {k: Image.open(p).convert('RGB') for k, p in paths.items()}

    # measure
    h_total = 250 + 60
    for keys, mh in rows:
        cw = (usable - GAP * (len(keys) - 1)) / len(keys)
        h_total += row_height([imgs[(main_v, k)] for k in keys], cw, mh) + 92
    if var_row:
        cw = (usable - GAP * (len(var_row) - 1)) / len(var_row)
        h_total += 60 + row_height([imgs[(k, 'post')] for k in var_row], cw, 430) + 92
    h_total += M

    sheet = Image.new('RGB', (W, int(h_total)), BG)
    d = ImageDraw.Draw(sheet)

    # header
    d.text((W - M, 40), family.name_ar, font=font('cairo_xb', 88), fill=GOLD, anchor='ra')
    d.text((W - M - 330, 78), family.name_en, font=font('tajawal', 42), fill=INK, anchor='ra')
    d.text((W - M, 190), family.blurb, font=font('tajawal', 34), fill=MUTE, anchor='ra')
    v0 = family.variants[0]
    axes = '٤ نماذج: ' + ' · '.join('%s %s' % (v['id'], v['label']) for v in family.variants)
    d.text((M, 96), axes, font=font('tajawal', 32), fill=MUTE, anchor='la')
    d.text((M, 150), 'لوحة %s · تصميم واحد بست عائلات مقاسات' % family.name_en,
           font=font('tajawal', 28), fill=(110, 130, 118), anchor='la')
    d.line([(M, 246), (W - M, 246)], fill=(50, 74, 62), width=2)

    y = 246 + 54
    # section 1
    label(d, (W - M, y), 'تصميم واحد · ثمانية مقاسات', 46, INK, 'ra')
    d.text((M, y + 8), 'one design, eight canvases', font=font('tajawal', 32), fill=MUTE, anchor='la')
    y += 66

    for keys, mh in rows:
        cw = (usable - GAP * (len(keys) - 1)) / len(keys)
        rh = row_height([imgs[(main_v, k)] for k in keys], cw, mh)
        x = M
        for k in keys:
            im = imgs[(main_v, k)]
            w, h = paste_fit(sheet, im, x, y, cw, mh)
            d.rectangle([x + (cw - w) / 2 - 1, y - 1, x + (cw - w) / 2 + w, y + h],
                        outline=(58, 84, 70), width=1)
            c = C.BY_KEY[k]
            label(d, (x + cw / 2, y + rh + 16), c['label'], 32, INK, 'ma')
            label(d, (x + cw / 2, y + rh + 56), '%d × %d — %s' % (c['w'], c['h'], c['where']),
                  24, MUTE, 'ma')
            x += cw + GAP
        y += rh + 92

    # section 2
    if var_row:
        y += 30
        label(d, (W - M, y), 'أربعة نماذج من نفس العائلة', 44, INK, 'ra')
        d.text((M, y + 10), 'four samples, same family, same size', font=font('tajawal', 30),
               fill=MUTE, anchor='la')
        y += 74
        cw = (usable - GAP * (len(var_row) - 1)) / len(var_row)
        rh = row_height([imgs[(k, 'post')] for k in var_row], cw, 430)
        x = M
        for vid in var_row:
            v = next(v for v in family.variants if v['id'] == vid)
            w, h = paste_fit(sheet, imgs[(vid, 'post')], x, y, cw, 430)
            d.rectangle([x + (cw - w) / 2 - 1, y - 1, x + (cw - w) / 2 + w, y + h],
                        outline=(58, 84, 70), width=1)
            label(d, (x + cw / 2, y + rh + 16), '%s — %s' % (vid, v['label']), 32, GOLD, 'ma')
            label(d, (x + cw / 2, y + rh + 56), v['note'], 24, MUTE, 'ma')
            x += cw + GAP

    os.makedirs(SHEETS, exist_ok=True)
    out = os.path.join(SHEETS, 'sheet-%s.png' % family.key)
    sheet.save(out, optimize=True)
    print('wrote', out, sheet.size)
    return out


def overview(families, outdir=OUT):
    usable = W - 2 * M
    cw = (usable - GAP * (len(families) - 1)) / len(families)
    imgs = [Image.open(os.path.join(outdir, '%s-A-post.png' % f.key)).convert('RGB')
            for f in families]
    rh = row_height(imgs, cw, 700)
    sheet = Image.new('RGB', (W, int(320 + rh + 130)), BG)
    d = ImageDraw.Draw(sheet)
    d.text((W - M, 34), 'مولّد تصاميم «رمضان كريم» — خمس عائلات', font=font('cairo_xb', 74),
           fill=GOLD, anchor='ra')
    d.text((W - M, 176), 'five design families · one design system · produced by Instinct',
           font=font('tajawal', 38), fill=MUTE, anchor='ra')
    d.line([(M, 268), (W - M, 268)], fill=(50, 74, 62), width=2)
    x = M
    for f, im in zip(families, imgs):
        w, h = paste_fit(sheet, im, x, 320, cw, 700)
        d.rectangle([x + (cw - w) / 2 - 1, 319, x + (cw - w) / 2 + w, 320 + h],
                    outline=(58, 84, 70), width=1)
        label(d, (x + cw / 2, 320 + rh + 28), f.name_ar, 44, GOLD, 'ma')
        label(d, (x + cw / 2, 320 + rh + 82), f.name_en, 30, MUTE, 'ma')
        x += cw + GAP
    os.makedirs(SHEETS, exist_ok=True)
    out = os.path.join(SHEETS, 'sheet-all-families.png')
    sheet.save(out, optimize=True)
    print('wrote', out, sheet.size)
    return out


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--family', default=None)
    a = ap.parse_args()
    fams = [F.BY_KEY[a.family]] if a.family else F.FAMILIES
    for fam in fams:
        build(fam)
    if not a.family:
        overview(F.FAMILIES)
