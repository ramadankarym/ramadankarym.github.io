import os
HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.environ.get('EP1_FONTS', os.path.join(HERE, 'fonts'))
OUT = os.environ.get('EP1_OUT', os.path.join(HERE, 'out'))
os.makedirs(OUT, exist_ok=True)


def font_path(*p):
    return os.path.join(FONTS, *p)


LOGO = os.path.join(HERE, 'logo320.png')
import math, random
import build2 as B
from PIL import Image, ImageDraw, ImageFilter

W, H = B.W, B.H
f = B.f
CREAM, MUTED, GOLD, GOLD_BRIGHT = B.CREAM, B.MUTED, B.GOLD, B.GOLD_BRIGHT

random.seed(11)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def stars(img):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    for _ in range(240):
        x = random.randint(40, W - 40)
        y = random.randint(560, 950)
        r = random.choice([1, 1, 1, 2, 2, 3])
        a = random.randint(35, 160)
        d.ellipse([x - r, y - r, x + r, y + r], fill=(246, 232, 198, a))
    for (x, y, r) in [(200, 690, 4), (880, 760, 3), (300, 890, 2), (860, 860, 3), (140, 820, 2)]:
        d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 244, 214, 235))
        d.line([(x - r * 4, y), (x + r * 4, y)], fill=(255, 244, 214, 55), width=1)
        d.line([(x, y - r * 4), (x, y + r * 4)], fill=(255, 244, 214, 55), width=1)
    return Image.alpha_composite(img, lay)


def glow(img, cx, cy, r, col=(246, 217, 138), strength=46, blur=150):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    g = Image.new('L', (W, H), 0)
    ImageDraw.Draw(g).ellipse([cx - r, cy - r, cx + r, cy + r], fill=strength)
    g = g.filter(ImageFilter.GaussianBlur(blur))
    lay.paste(Image.new('RGBA', (W, H), col + (255,)), (0, 0), g)
    return Image.alpha_composite(img, lay)


def horizon(img, base=1000):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    col = (8, 27, 20, 255)
    for (cx, dw, dh) in [(96, 150, 88), (286, 104, 62), (800, 112, 66), (985, 160, 96)]:
        d.pieslice([cx - dw // 2, base - dh, cx + dw // 2, base + dh], 180, 360, fill=col)
        d.rectangle([cx - dw // 2, base - dh * 0.12, cx + dw // 2, base], fill=col)
        d.line([(cx, base - dh - 16), (cx, base - dh)], fill=col, width=4)
        d.ellipse([cx - 5, base - dh - 22, cx + 5, base - dh - 12], fill=col)
    for (mx, mh) in [(210, 126), (700, 112), (1042, 138)]:
        d.rectangle([mx - 6, base - mh, mx + 6, base], fill=col)
        d.pieslice([mx - 12, base - mh - 14, mx + 12, base - mh + 14], 180, 360, fill=col)
        d.line([(mx, base - mh - 30), (mx, base - mh - 14)], fill=col, width=3)
    out = Image.alpha_composite(img, lay)
    m = Image.new('L', (W, H), 0)
    md = ImageDraw.Draw(m)
    for y in range(700, H):
        t = min(1.0, (y - 700) / (H - 700))
        md.line([(0, y), (W, y)], fill=int(112 * t ** 1.9))
    m = m.filter(ImageFilter.GaussianBlur(70))
    dark = Image.new('RGBA', (W, H), (2, 12, 9, 255))
    dark.putalpha(m)
    return Image.alpha_composite(out, dark)


def ground_light(img, base=1000, end=1560, top_alpha=52):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    for y in range(base, min(end, H)):
        t = (y - base) / max(1, end - base)
        a = int(top_alpha * (1 - t) ** 0.85)
        d.line([(0, y), (W, y)], fill=(255, 198, 118, a))
    lay = lay.filter(ImageFilter.GaussianBlur(26))
    return Image.alpha_composite(img, lay)


def word_layer(text, size):
    font = f(B.F_AR, size)
    lh = 700
    mask = Image.new('L', (W, lh), 0)
    ImageDraw.Draw(mask).text((W // 2, lh // 2), text, font=font, fill=255, anchor='mm', direction='rtl')
    bb = mask.getbbox()
    grad = Image.new('RGB', (W, lh))
    gd = ImageDraw.Draw(grad)
    for y in range(lh):
        t = max(0.0, min(1.0, (y - bb[1]) / max(1, bb[3] - bb[1])))
        gd.line([(0, y), (W, y)], fill=lerp((255, 243, 208), (188, 140, 50), t))
    g = grad.convert('RGBA')
    g.putalpha(mask)
    return g, bb


def word_hero(img, text, ground=1500, size=250):
    lay, bb = word_layer(text, size)
    top = ground - bb[3]

    # light shaft behind the word
    shaft = Image.new('L', (W, H), 0)
    ImageDraw.Draw(shaft).rectangle([W // 2 - 240, 520, W // 2 + 240, ground], fill=34)
    shaft = shaft.filter(ImageFilter.GaussianBlur(70))
    shaft_l = Image.new('RGBA', (W, H), (255, 226, 160, 255))
    shaft_l.putalpha(shaft)
    img = Image.alpha_composite(img, shaft_l)

    # halo
    halo = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    g = lay.filter(ImageFilter.GaussianBlur(34))
    g.putalpha(g.getchannel("A").point(lambda v: int(v * 0.92)))
    halo.alpha_composite(g, (0, top))
    img = Image.alpha_composite(img, halo)


    # the word itself
    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    canvas.alpha_composite(lay, (0, top))
    return Image.alpha_composite(img, canvas)


def _place(ref, y, img):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    lay.alpha_composite(ref, (0, y))
    return lay


def ground_pool(img, cx, cy, rx=330, ry=110, col=(255, 196, 110), strength=70):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    g = Image.new('L', (W, H), 0)
    ImageDraw.Draw(g).ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=strength)
    g = g.filter(ImageFilter.GaussianBlur(90))
    lay.paste(Image.new('RGBA', (W, H), col + (255,)), (0, 0), g)
    return Image.alpha_composite(img, lay)


def build(out):
    img = B.bg(); img = B.pattern(img); img = B.frame_border(img)
    logo = Image.open(LOGO).convert('RGBA')
    lw = 210
    img.alpha_composite(logo.resize((lw, lw), Image.LANCZOS), ((W - lw) // 2, 54))

    img = stars(img)
    img = horizon(img, 1000)
    img = ground_light(img, 1000, 1830, 62)
    img = ground_pool(img, 540, 1016, rx=540, ry=210, col=(255, 194, 108), strength=170)
    img = ground_pool(img, 540, 1290, rx=700, ry=300, col=(255, 190, 105), strength=58)
    img = ground_pool(img, 540, 1540, rx=780, ry=300, col=(255, 186, 100), strength=30)
    img = glow(img, 540, 850, 340, (250, 205, 120), 58, 130)
    img = word_hero(img, 'طيبة', ground=996, size=262)

    B.draw_text(img, (W // 2, 330), 'حلقة ١', f(B.F_UI, 27), GOLD + (235,), blur=4)
    B.text_gradient(img, (W // 2, 452), 'الكلمة الطيبة', f(B.F_AR, 118), (250, 228, 162), (196, 148, 56))
    B.draw_text(img, (W // 2, 566), 'فَإِنْ لَمْ تَجِدْ فَبِكَلِمَةٍ طَيِّبَةٍ', f(B.F_AR, 40), (222, 208, 172, 235), blur=5)

    lab = 'المصدر: '
    val = 'صحيح البخاري ٦٠٢٣ · إبراهيم ٢٤–٢٥'
    fnt = f(B.F_UI_R, 19)
    dd = ImageDraw.Draw(img)
    lw2 = dd.textlength(lab, font=fnt, direction='rtl')
    tw = dd.textlength(lab + val, font=fnt, direction='rtl')
    xr = W // 2 + tw / 2
    B.draw_text(img, (xr, 1752), lab, fnt, (158, 138, 96, 235), anchor='rm', blur=3)
    B.draw_text(img, (xr - lw2, 1752), val, fnt, (146, 138, 118, 225), anchor='rm', blur=3)
    d = ImageDraw.Draw(img)
    d.line([(150, 1790), (W - 150, 1790)], fill=(231, 196, 107, 80), width=1)
    B.draw_text(img, (W - 150, 1842), 'إنتاج رمضان كريم', f(B.F_UI_R, 25), (206, 192, 158, 255), anchor='rm', blur=3)
    B.draw_text(img, (150, 1842), 'ramadankarym.github.io', f(B.F_UI, 31), (232, 219, 186, 255), anchor='lm', dirn='ltr', blur=3)

    img.convert('RGB').save(out, quality=95)
    print('saved', out)


if __name__ == '__main__':
    build(os.path.join(OUT, 'ep1-kalima-tayyiba-word-1080x1920.jpg'))
