import os
HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.environ.get('EP1_FONTS', os.path.join(HERE, 'fonts'))
OUT = os.environ.get('EP1_OUT', os.path.join(HERE, 'out'))
os.makedirs(OUT, exist_ok=True)


def font_path(*p):
    return os.path.join(FONTS, *p)


LOGO = os.path.join(HERE, 'logo320.png')
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import build2 as B
import build_ep1_word as M

W, H = B.W, B.H
GOLD, CREAM = B.GOLD, B.CREAM
GOLD_TOP, GOLD_BOT = (250, 228, 162), (196, 148, 56)

VAR = {'name': None}


def f2(p, s):
    ft = ImageFont.truetype(p, s)
    if VAR['name']:
        try:
            ft.set_variation_by_name(VAR['name'])
        except Exception:
            pass
    return ft


B.f = f2
M.f = f2


def ink(font, text):
    m = Image.new('L', (W, 700), 0)
    ImageDraw.Draw(m).text((W // 2, 350), text, font=font, fill=255, anchor='mm', direction='rtl')
    return m.getbbox()


def fit_w(path, text, maxw, start, floor=40):
    s = start
    while s > floor:
        bb = ink(f2(path, s), text)
        if bb and bb[2] - bb[0] <= maxw:
            return s
        s -= 2
    return floor


def fit_h(path, text, targeth, start, floor=40):
    s = start
    best, bestd = start, 1e9
    while s > floor:
        bb = ink(f2(path, s), text)
        if bb:
            d = abs((bb[3] - bb[1]) - targeth)
            if d < bestd:
                bestd, best = d, s
        s -= 2
    return best


def centered(img, text, path, size, cy, top, bot, blur=9):
    font = f2(path, size)
    bb = ink(font, text)
    yy = int(cy - (bb[1] + bb[3]) / 2 + 350)
    B.text_gradient(img, (W // 2, yy), text, font, top, bot, blur=blur)


def build(name, path, title_size, hero_size, out, note):
    VAR['name'] = name
    img = B.bg(); img = B.pattern(img); img = B.frame_border(img)
    logo = Image.open(LOGO).convert('RGBA')
    lw = 210
    img.alpha_composite(logo.resize((lw, lw), Image.LANCZOS), ((W - lw) // 2, 54))

    img = M.stars(img)
    img = M.horizon(img, 1000)
    img = M.ground_light(img, 1000, 1830, 62)
    img = M.ground_pool(img, 540, 1016, rx=540, ry=210, col=(255, 194, 108), strength=170)
    img = M.ground_pool(img, 540, 1290, rx=700, ry=300, col=(255, 190, 105), strength=58)
    img = M.ground_pool(img, 540, 1540, rx=780, ry=300, col=(255, 186, 100), strength=30)
    img = M.glow(img, 540, 850, 340, (250, 205, 120), 58, 130)

    B.F_AR = path
    M.B.F_AR = path
    img = M.word_hero(img, 'طيبة', ground=996, size=hero_size)

    B.draw_text(img, (W // 2, 330), 'حلقة ١', B.f(B.F_UI, 27), GOLD + (235,), blur=4)
    centered(img, 'الكلمة الطيبة', path, title_size, 452, GOLD_TOP, GOLD_BOT, blur=9)
    centered(img, 'فَإِنْ لَمْ تَجِدْ فَبِكَلِمَةٍ طَيِّبَةٍ', path, 40, 566, (222, 208, 172), (170, 152, 116), blur=5)

    lab = 'المصدر: '
    val = 'صحيح البخاري ٦٠٢٣ · إبراهيم ٢٤–٢٥'
    fnt = B.f(B.F_UI_R, 19)
    dd = ImageDraw.Draw(img)
    lw2 = dd.textlength(lab, font=fnt, direction='rtl')
    tw = dd.textlength(lab + val, font=fnt, direction='rtl')
    xr = W // 2 + tw / 2
    B.draw_text(img, (xr, 1752), lab, fnt, (158, 138, 96, 235), anchor='rm', blur=3)
    B.draw_text(img, (xr - lw2, 1752), val, fnt, (146, 138, 118, 225), anchor='rm', blur=3)
    d = ImageDraw.Draw(img)
    d.line([(150, 1790), (W - 150, 1790)], fill=(231, 196, 107, 80), width=1)
    B.draw_text(img, (W - 150, 1842), 'إنتاج رمضان كريم', B.f(B.F_UI_R, 25), (206, 192, 158, 255), anchor='rm', blur=3)
    B.draw_text(img, (150, 1842), 'ramadankarym.github.io', B.f(B.F_UI, 31), (232, 219, 186, 255), anchor='lm', dirn='ltr', blur=3)

    img.convert('RGB').save(out, quality=95)
    print('saved', out, '|', note, '| title', title_size, 'hero', hero_size)


if __name__ == '__main__':
    fonts = {
        'cairo': (font_path('Cairo', 'Cairo-Variable.ttf'), 'ExtraBold'),
        'rakkas': (font_path('Rakkas', 'Rakkas-Regular.ttf'), None),
        'naskh': (font_path('NotoNaskhArabic', 'NotoNaskhArabic-Variable.ttf'), 'Bold'),
    }
    for key, (path, var) in fonts.items():
        VAR['name'] = var
        hs = fit_h(path, 'طيبة', 250, 320)
        ts = round(hs * 0.45)
        build(var, path, ts, hs, os.path.join(OUT, 'ep1-font-' + key + '.jpg'), key)
