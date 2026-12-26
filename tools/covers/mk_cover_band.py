# -*- coding: utf-8 -*-
"""غلاف يوتيوب ١٢٨٠×٧٢٠ — المولّد الوحيد للأغلفة (قاعدة في AGENTS.md).

كادر دهبي مدوّر مزدوج + زوايا · باند عمودي في النص ٩:١٦ بالظبط شايل كل المحتوى.
قص الباند (360×640) وترميه ١٠٨٠×١٩٢٠ = فريم الشورت بالظبط.

الاستخدام:
  python3 tools/covers/mk_cover_band.py "<هوك سطر ١>" "<هوك سطر ٢>" "<نص الحديث أو السطر>" "<المصدر>" "<العدّاد>" "<على رمضان ٢٠٢٧>" <اسم الملف بدون امتداد>

بيطلع ملفين: <اسم الملف>_1280x720.png و<اسم الملف>_1080x1920.png

الخطوط واللوجو من الريبو نفسه، وينفع تغيّرها بمتغيرات البيئة
COVER_TAJ / COVER_NASKH / COVER_LOGO.
"""
import os
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
TAJ = os.environ.get('COVER_TAJ') or str(ROOT / 'fonts' / 'Tajawal' / 'Tajawal-ExtraBold.ttf')
NASKH = os.environ.get('COVER_NASKH') or str(ROOT / 'fonts' / 'NotoNaskhArabic' / 'NotoNaskhArabic-Variable.ttf')
LOGO = os.environ.get('COVER_LOGO') or str(ROOT / 'brand' / 'assets' / 'logo' / '3-logo-full-640.webp')

W, H = 1280, 720
BW, BH = 360, 640
BX, BY = (W - BW) // 2, (H - BH) // 2

BG = (5, 36, 27)
BAND_BG = (6, 48, 38)
GOLD = (228, 199, 131)
GOLD_TX = (246, 211, 127)
CREAM = (255, 249, 233)

if len(sys.argv) < 8:
    raise SystemExit(__doc__)
HOOK1, HOOK2, HADITH, SOURCE, NUM, ON, OUT = sys.argv[1:8]


def rtl(d, text, ft, cx, cy, fill):
    tw = d.textlength(text, font=ft, direction='rtl', language='ar')
    x, y = cx - tw / 2, cy - ft.size * 0.62
    d.text((x + 2, y + 3), text, font=ft, fill=(0, 0, 0, 130), direction='rtl', language='ar')
    d.text((x, y), text, font=ft, fill=fill, direction='rtl', language='ar')


def wrap(d, text, ft, maxw):
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=ft, direction='rtl', language='ar') <= maxw:
            cur = t
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


im = Image.new('RGB', (W, H), BG)
d = ImageDraw.Draw(im, 'RGBA')

d.rounded_rectangle((28, 28, W - 29, H - 29), radius=34, outline=GOLD, width=3)
d.rounded_rectangle((42, 40, W - 43, H - 41), radius=24, outline=GOLD, width=2)
for cx0, cy0 in ((75, 75), (W - 76, 75), (75, H - 76), (W - 76, H - 76)):
    d.regular_polygon((cx0, cy0, 6), n_sides=4, rotation=45, fill=GOLD)
for x in (BX - 70, BX + BW + 70):
    d.line([(x, BY + 128), (x, BY + BH - 128)], fill=GOLD, width=2)

d.rounded_rectangle((BX, BY, BX + BW - 1, BY + BH - 1), radius=18, fill=BAND_BG,
                    outline=GOLD, width=2)

cx = BX + BW / 2

ls = 124
lg = Image.open(LOGO).convert('RGBA').resize((ls, ls), Image.LANCZOS)
m = Image.new('L', (ls, ls), 0)
ImageDraw.Draw(m).ellipse((0, 0, ls - 1, ls - 1), fill=255)
im.paste(lg, (int(cx - ls / 2), int(BY + 46)), m)

rtl(d, HOOK1, ImageFont.truetype(TAJ, 42), cx, BY + 214, GOLD_TX)
rtl(d, HOOK2, ImageFont.truetype(TAJ, 42), cx, BY + 262, GOLD_TX)

d.line([(cx - 112, BY + 292), (cx + 112, BY + 292)], fill=GOLD, width=2)
d.ellipse((cx - 3, BY + 289, cx + 3, BY + 295), fill=GOLD)

fh = ImageFont.truetype(NASKH, 26)
lines = wrap(d, HADITH, fh, BW - 56)
y = BY + 322
for ln in lines:
    rtl(d, ln, fh, cx, y, CREAM)
    y += 33

rtl(d, SOURCE, ImageFont.truetype(NASKH, 22), cx, y + 12, GOLD)

rtl(d, NUM, ImageFont.truetype(TAJ, 54), cx, BY + 500, GOLD_TX)
rtl(d, ON, ImageFont.truetype(TAJ, 26), cx, BY + 548, GOLD)

rtl(d, 'ramadankarym.github.io', ImageFont.truetype(TAJ, 21), cx, BY + 594, (226, 233, 229))

im.save(OUT + '_1280x720.png')
im.crop((BX, BY, BX + BW, BY + BH)).resize((1080, 1920), Image.LANCZOS).save(OUT + '_1080x1920.png')
print('ok', OUT, 'hadith lines:', len(lines))
