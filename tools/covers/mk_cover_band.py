# -*- coding: utf-8 -*-
"""أغلفة «رمضان كريم» — المولّد الوحيد للأغلفة (قاعدة في AGENTS.md).

تصميم واحد، أربع مقاسات من نفس الكود:
  · ١٢٨٠×٧٢٠  — غلاف يوتيوب: كادر دهبي مزدوج + باند ٩:١٦ في النص شايل كل المحتوى.
  · ١٠٨٠×١٩٢٠ — غلاف الريل والشورت والتيك توك والستوري: نفس الباند مقصوص ومكبّر.
  · ١٠٨٠×١٣٥٠ — كارت الصفحة وبوستاتها ٤:٥: نفس الكادر ونفس المحتوى على عمود أوسع.
  · ١٠٨٠×١٠٨٠ — المربّع (الجروبات وواتساب): نفس الحكاية، عمود أوسط أعرض.

الاستخدام:
  python3 tools/covers/mk_cover_band.py "<هوك سطر ١>" "<هوك سطر ٢>" "<نص الحديث أو السطر>" "<المصدر>" "<العدّاد>" "<على رمضان ٢٠٢٧>" <اسم الملف بدون امتداد>

بيطلع أربع ملفات: <الاسم>_1280x720.png · <الاسم>_1080x1920.png · <الاسم>_1080x1350.png · <الاسم>_1080x1080.png

المسافات محسوبة على ارتفاع الحبر الفعلي لكل سطر (مش على مقاس الخط)،
فالفراغات بين البلوكات متساوية ومحسوبة، والباقي بيتوزّع بالنِسَب في gap_w.

الخطوط واللوجو من الريبو نفسه، وينفع تغيّرها بمتغيرات البيئة
COVER_TAJ / COVER_NASKH / COVER_LOGO.
"""
import json
import os
import re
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
LINK_COL = (226, 233, 229)
LINK = 'ramadankarym.github.io'

# شكل واحد لكل المقاسات: المقاسات الرقمية هنا بالمقاس الأصلي للباند (٣٦٠×٦٤٠)،
# وأي مقاس تاني بيضربها في معامل s.
STYLE = dict(
    logo=156, hook=37, had=25, src=20, num=54, on=24, link=19,
    content_w=300,
    pad_top=32, pad_bottom=30,
    # أوزان الفراغات بين البلوكات. الباقي من ارتفاع الباند بيتوزّع بالنسب دي،
    # فالسطر الزيادة في الحديث بياخد وزنه وبيقلّل الفراغات كلها بنفس النسبة.
    gap_w=dict(logo_hook=1.15, hook_hook=0.22, hook_had=0.95,
               had_had=0.30, had_src=0.30, src_num=1.40, num_on=0.58, on_link=1.10),
)

if len(sys.argv) < 8:
    raise SystemExit(__doc__)
HOOK1, HOOK2, HADITH, SOURCE, NUM, ON, OUT = sys.argv[1:8]

# ---------------------------------------------------------------------------
# حارس سطر النسبة: مفيش سطر نسبة (حديث/آية) إلا بنص مطابق لنص موثّق.
# القاعدة مكتوبة في AGENTS.md، والحارس ده هو اللي بيفرضها فعلًا: أي نص أو مصدر
# مش موجودين في tools/covers/verified-texts.json = رفض قبل ما يطلع أي ملف.
# حمادة لقط الغلطة دي بنفسه (١ يناير ٢٠٢٧): نص حديث من تأليفنا تحت «صحيح مسلم».
# COVER_VERIFIED_TEXTS بيغيّر مسار الملف للاختبارات بس.
# ---------------------------------------------------------------------------
def _verified_texts():
    path = os.environ.get('COVER_VERIFIED_TEXTS') or str(ROOT / 'tools' / 'covers' / 'verified-texts.json')
    try:
        with open(path, encoding='utf-8') as fh:
            return json.load(fh).get('texts', [])
    except FileNotFoundError:
        sys.exit(f'✗ ملف النصوص الموثّقة مش موجود: {path} — مفيش سطر نسبة من غير نص موثّق.')


def _norm(t):
    return ' '.join((t or '').split())


def check_source_rule(text, source):
    """يرفض أي سطر نسبة مش موثّق. نص بلا مصدر أو مصدر بلا نص = رفض كمان."""
    text, source = _norm(text), _norm(source)
    if not text and not source:
        return
    if not text:
        sys.exit('✗ في سطر مصدر من غير نص نسبة — مفيش سطر مصدر لوحده.')
    if not source:
        sys.exit('✗ في نص نسبة من غير مصدر — كل نص نسبة لازم معاه مصدره.')
    for item in _verified_texts():
        if _norm(item.get('text')) == text and _norm(item.get('source')) == source:
            return
    sys.exit('✗ نص النسبة مش موثّق في tools/covers/verified-texts.json بنفس المصدر — '
             'ممنوع ينزل غلاف بيه (قاعدة AGENTS.md).')


check_source_rule(HADITH, SOURCE)


# العدّاد لازم يبقى الجملة كاملة «باقي ٣٦ يوم» — كلمة «باقي» + رقم + «يوم».
# ١ يناير ٢٠٢٧: عيّنة اتعملت بـ"٣٦" فطلعت من غير «باقي» و«يوم»، وبعدها حارس
# كان بيتأكد من الكلمتين بس، فـ"باقي يوم" و"باقي يومين" كانوا بيعدّوا ويطلّعوا
# أربع أغلفة من غير رقم. الشرط التلاتة مع بعض: الكلمتين **و** رقم.
DIGITS = re.compile(r'[0-9\u0660-\u0669\u06f0-\u06f9]')
if 'باقي' not in NUM or 'يوم' not in NUM or not DIGITS.search(NUM):
    raise SystemExit(
        'العدّاد لازم يبقى الجملة كاملة: "باقي ٣٦ يوم" — «باقي» + رقم + «يوم».\n'
        f'اللي وصلني: {NUM!r}')


def ink(d, text, ft):
    return d.textbbox((0, 0), text, font=ft, direction='rtl', language='ar')


def draw_center(d, text, ft, cx, cy, fill, shadow=True):
    """يرسم النص متوسّطًا على مركز حبره بالظبط (مش على صندوق الخط)."""
    bb = ink(d, text, ft)
    x, y = cx - (bb[0] + bb[2]) / 2, cy - (bb[1] + bb[3]) / 2
    if shadow:
        d.text((x + 2, y + 3), text, font=ft, fill=(0, 0, 0, 130), direction='rtl', language='ar')
    d.text((x, y), text, font=ft, fill=fill, direction='rtl', language='ar')


def fit(d, text, path, size, maxw, floor=10):
    """أصغر مقاس لخط سطر واحد يدخل في العرض المتاح (الهوك والعدّاد واللينك)."""
    while size > floor:
        ft = ImageFont.truetype(path, size)
        if d.textlength(text, font=ft, direction='rtl', language='ar') <= maxw:
            return ft
        size -= 1
    return ImageFont.truetype(path, floor)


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


def column(im, d, cx, top, height, s, key=None):
    """يرصّ عمود المحتوى كله بين top و top+height، ويرجّع آخر y."""
    st = STYLE
    fs = lambda path, size: ImageFont.truetype(path, max(8, round(size * s)))
    maxw = st['content_w'] * s
    f_had, f_src = fs(NASKH, st['had']), fs(NASKH, st['src'])
    # الهوك والعدّاد واللينك سطر واحد: بنصغّر الخط لو السطر أوسع من العمود.
    f_hook = fit(d, HOOK2, TAJ, round(st['hook'] * s), maxw)
    f_hook = fit(d, HOOK1, TAJ, f_hook.size, maxw)
    f_num = fit(d, NUM, TAJ, round(st['num'] * s), maxw)
    f_on = fit(d, ON, TAJ, round(st['on'] * s), maxw)
    f_link = fit(d, LINK, TAJ, round(st['link'] * s), maxw)
    # غلاف من غير نص نسبة سليم (AGENTS.md: فيديو من غير آية أو حديث): بلوك النص
    # وسطر المصدر بيتشالوا خالص، والمساحات بتتوزّع على الباقي — مش سطر فاضي.
    lines = wrap(d, HADITH, f_had, maxw) if HADITH else []
    logo_s = round(st['logo'] * s)

    seq = [('logo', logo_s, None, None)]
    seq.append(('txt', ink(d, HOOK1, f_hook), HOOK1, f_hook, GOLD_TX))
    seq.append(('txt', ink(d, HOOK2, f_hook), HOOK2, f_hook, GOLD_TX))
    for ln in lines:
        seq.append(('txt', ink(d, ln, f_had), ln, f_had, CREAM))
    if SOURCE:
        seq.append(('txt', ink(d, SOURCE, f_src), SOURCE, f_src, GOLD))
    seq.append(('txt', ink(d, NUM, f_num), NUM, f_num, GOLD_TX))
    seq.append(('txt', ink(d, ON, f_on), ON, f_on, GOLD))
    seq.append(('txt', ink(d, LINK, f_link), LINK, f_link, LINK_COL))

    def h_of(b):
        return b[1] if b[0] == 'logo' else b[1][3] - b[1][1]

    heights = [h_of(b) for b in seq]
    gw = st['gap_w']
    weights = [gw['logo_hook'], gw['hook_hook']]
    if lines:
        weights.append(gw['hook_had'])
        weights += [gw['had_had']] * (len(lines) - 1)
        weights.append(gw['had_src'])
        weights.append(gw['src_num'])
    else:
        weights.append(gw['hook_had'])  # مكان بلوك النص: فراغ واحد بنفس الوزن
    weights += [gw['num_on'], gw['on_link']]
    assert len(weights) == len(seq) - 1, (len(weights), len(seq) - 1)

    fixed = sum(heights)
    # لو المحتوى أطول من المساحة (يوم فيه سطرين حديث مثلًا) بنصغّر اللوجو الأول
    # وبعد كده الفراغات، عشان مفيش حاجة تخرج برّه الباند.
    if fixed > height:
        over = fixed - height
        new_logo = max(round(logo_s * 0.62), logo_s - over)
        heights[0] = new_logo
        fixed = sum(heights)
    left = max(0.0, height - fixed)
    gaps = [left * w / sum(weights) for w in weights]

    y = float(top)
    for i, b in enumerate(seq):
        if i > 0:
            y += gaps[i - 1]
        h = heights[i]
        if b[0] == 'logo':
            # اللوجو هو ملفه الأصلي زي ما هو: contain جوّه المربّع (نسبة محفوظة)
            # وبألفا الملف نفسه — **مش** بقناع دايرة.
            # ١ يناير ٢٠٢٧: القناع الدايري كان بيقصّ المدفع والعجل اللي برّه
            # الحلقة الذهبية، وسؤال حمادة كان «ليه اللوجو من غير مدفع ثري دي».
            # ممنوع قص اللوجو وممنوع إعادة رسمه.
            lg = Image.open(LOGO).convert('RGBA')
            lw, lh = lg.size
            k = min(h / lw, h / lh)
            lg = lg.resize((max(1, round(lw * k)), max(1, round(lh * k))), Image.LANCZOS)
            _px = int(cx - lg.width / 2)
            _py = int(y + (h - lg.height) / 2)
            im.paste(lg, (_px, _py), lg)
            if key:
                LOGO_BOX[key] = (_px, _py, lg.width, lg.height)
        else:
            draw_center(d, b[2], b[3], cx, y + h / 2, b[4])
        y += h
    return y


def frame(d, cw, ch):
    """الكادر الدهبي المزدوج + معينات الأركان."""
    d.rounded_rectangle((28, 28, cw - 29, ch - 29), radius=34, outline=GOLD, width=3)
    d.rounded_rectangle((42, 40, cw - 43, ch - 41), radius=24, outline=GOLD, width=2)
    for cx0, cy0 in ((75, 75), (cw - 76, 75), (75, ch - 76), (cw - 76, ch - 76)):
        d.regular_polygon((cx0, cy0, 6), n_sides=4, rotation=45, fill=GOLD)


def wide():
    im = Image.new('RGB', (W, H), BG)
    d = ImageDraw.Draw(im, 'RGBA')
    frame(d, W, H)
    for x in (BX - 70, BX + BW + 70):
        d.line([(x, BY + 128), (x, BY + BH - 128)], fill=GOLD, width=2)
    d.rounded_rectangle((BX, BY, BX + BW - 1, BY + BH - 1), radius=18, fill=BAND_BG,
                        outline=GOLD, width=2)
    column(im, d, BX + BW / 2, BY + STYLE['pad_top'],
           BH - STYLE['pad_top'] - STYLE['pad_bottom'], 1.0, key='1280x720')
    return im


def vertical(im):
    out = im.crop((BX, BY, BX + BW, BY + BH)).resize((1080, 1920), Image.LANCZOS)
    # اللوجو في الواسع جوّه الباند — بنحوّل صندوقه لإحداثيات المقصوص.
    bx, by, bw, bh = LOGO_BOX['1280x720']
    kx, ky = 1080 / BW, 1920 / BH
    LOGO_BOX['1080x1920'] = (round((bx - BX) * kx), round((by - BY) * ky),
                             round(bw * kx), round(bh * ky))
    return out


def post():
    """كارت الصفحة والبوسطات ٤:٥ (١٠٨٠×١٣٥٠): نفس الكادر، وعمود أوسط بين المربّع والواسع.

    ملاحظة: ده تصميم الباند مش تصميم الكارت اليومي — الكارت الحالي (`page_card.png`)
    بيتولد من مساره المستقل ومش بيتغيّر بوجود المقاس ده.
    """
    S = 1350
    s = 1.5
    im = Image.new('RGB', (1080, S), BG)
    d = ImageDraw.Draw(im, 'RGBA')
    frame(d, 1080, S)
    pad = 96
    column(im, d, 1080 / 2, pad, S - 2 * pad, s, key='1080x1350')
    return im


def square():
    """البوست المربّع: نفس الكادر المزدوج، والمحتوى على عمود أوسط أوسع."""
    S = 1080
    s = 1.55
    im = Image.new('RGB', (S, S), BG)
    d = ImageDraw.Draw(im, 'RGBA')
    frame(d, S, S)
    pad = 86
    column(im, d, S / 2, pad, S - 2 * pad, s, key='1080x1080')
    return im


# المقاسات الأربعة في مكان واحد — ده مصدر الحقيقة الوحيد.
# أي مقاس جديد بيتضاف هنا بس، والكتابة تحت بتمشي على القايمة، فمستحيل يتعمل
# ملف مقاس مش موجود فيها، ومستحيل مقاس يطلع لوحده.

# ---------------------------------------------------------------------------
# ضربة المدفع (قاعدة حمادة، ١ يناير ٢٠٢٧: «مش المدفع بيضرب»).
# المدفع في اللوجو ساكن، والفلاش بيتولد هنا في المولّد نفسه — مش صورة جاهزة
# ومش تعديل على ملف اللوجو. بيرسم هالة + أشعة + حلقة صدمة عند فم الماسورة،
# ودخان خفيف بيتصاعد، كله على طبقة منفصلة مدموجة فوق الرندر.
# الفلاش عند فم المدفع على محور الماسورة (٢٠٨°)، فمش بيغطّي «رمضان كريم»
# ولا الهلال ولا الجامع، واللوجو بكامل مدفعه وعجله زي ما هو.
# COVER_MUZZLE_FX=off بيطفي الفلاش — الاختبار السلبي في preflight بيعتمد عليه.
# ---------------------------------------------------------------------------
def muzzle_fx(im, box):
    """يرسم ضربة المدفع عند فم الماسورة. box = صندوق اللوجو (x,y,w,h)."""
    import math
    from PIL import ImageFilter

    # الافتراضي هو الفلاش الخفيف اللي حمادة اختاره (١ يناير ٢٠٢٧: «هاديه» ثم «احسن»).
    # مفيش خيار تاني في الكود: مفيش نسخة أقوى ومفيش بارامتر للشكل.
    # COVER_MUZZLE_FX=off موجود للاختبار السلبي في preflight بس — مش خيار تصميم.
    if (os.environ.get('COVER_MUZZLE_FX') or '').lower() in ('off', '0', 'no'):
        return im
    k = 0.62

    x, y, w, h = box
    L = float(w)
    mx, my = x + w * 0.703, y + h * 0.766
    axis = math.radians(208)

    fx = Image.new('RGBA', im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(fx)

    for i in range(24, 0, -1):
        r = L * 0.215 * i / 24
        a = int((1 - i / 24) ** 1.4 * 205 * k)
        d.ellipse((mx - r, my - r, mx + r, my + r), fill=(255, 198, 108, a))
    for i in range(16, 0, -1):
        r = L * 0.125 * i / 16
        a = int((1 - i / 16) * 255 * k)
        d.ellipse((mx - r, my - r, mx + r, my + r), fill=(255, 228, 162, a))
    for j in range(7):
        ang = axis + math.radians((j - 3) * 13)
        ln = L * (0.16 + 0.09 * ((j % 3) / 2)) * 0.72
        wd = max(3.0, L * 0.023)
        x2, y2 = mx + math.cos(ang) * ln, my + math.sin(ang) * ln
        px, py = -math.sin(ang) * wd, math.cos(ang) * wd
        d.polygon([(mx + px, my + py), (mx - px, my - py), (x2, y2)],
                  fill=(255, 244, 205, int(235 * k)))
    rr = L * 0.145
    d.ellipse((mx - rr, my - rr, mx + rr, my + rr),
              outline=(255, 240, 200, int(150 * k)), width=max(2, int(L * 0.013)))
    cr = L * 0.062 * 0.8
    d.ellipse((mx - cr, my - cr, mx + cr, my + cr), fill=(255, 253, 245, 255))
    d.ellipse((mx - cr * 1.55, my - cr * 1.55, mx + cr * 1.55, my + cr * 1.55),
              fill=(255, 232, 172, int(165 * k)))
    fx = fx.filter(ImageFilter.GaussianBlur(radius=max(1.0, L * 0.006)))

    # دخان خفيف: بقعة عند الفم + خيط قصير بيتصاعد لفوق-يمين، ما يفارقش الحلقة.
    sm = Image.new('RGBA', im.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(sm)
    r = L * 0.075 * k
    sd.ellipse((mx - r, my - r * 0.9, mx + r, my + r * 0.9), fill=(208, 205, 196, int(70 * k)))
    for i, (px, py) in enumerate(((mx + L * 0.02, my - L * 0.03),
                                  (mx + L * 0.09, my - L * 0.13),
                                  (mx + L * 0.16, my - L * 0.25))):
        rr2 = L * (0.055 + 0.018 * i)
        sd.ellipse((px - rr2, py - rr2, px + rr2, py + rr2),
                   fill=(206, 204, 198, max(0, int((64 - i * 14) * k))))
    sm = sm.filter(ImageFilter.GaussianBlur(radius=max(2.4, L * 0.026)))

    out = im.convert('RGBA')
    out.alpha_composite(fx)
    out.alpha_composite(sm)
    return out.convert('RGB')


# إحداثيات فم المدفع جوه صندوق اللوجو — مصدر واحد للرسم وللفحص.
MUZZLE_AT = (0.703, 0.766)


def muzzle_point(box):
    x, y, w, h = box
    return x + w * MUZZLE_AT[0], y + h * MUZZLE_AT[1]


SIZES = (
    ('1280x720', (1280, 720)),
    ('1080x1920', (1080, 1920)),
    ('1080x1350', (1080, 1350)),
    ('1080x1080', (1080, 1080)),
)

# صندوق اللوجو في كل صورة — بيتطبع عشان اختبارات preflight تتأكد إن المدفع
# (اللي برّه الدايرة، تحت-يمين) مرسوم فعلًا وإن اللوجو جوّه الكادر.
LOGO_BOX = {}

im_wide = wide()
_outputs = {
    '1280x720': im_wide,
    '1080x1920': vertical(im_wide),
    '1080x1350': post(),
    '1080x1080': square(),
}
for _name, _size in SIZES:
    _im = _outputs[_name]
    assert _im.size == _size, f'{_name}: المقاس اللي اتولد {_im.size} مش {_size}'
    _im = muzzle_fx(_im, LOGO_BOX[_name])
    _outputs[_name] = _im
    _im.save(OUT + f'_{_name}.png')
    _bx, _by, _bw, _bh = LOGO_BOX[_name]
    print(f'logo {OUT}_{_name}.png {_bx},{_by},{_bw},{_bh}')
_d = ImageDraw.Draw(Image.new('RGB', (10, 10)))
print('ok', OUT, 'hadith lines:', len(wrap(_d, HADITH, ImageFont.truetype(NASKH, STYLE['had']), STYLE['content_w'])))
