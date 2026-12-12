import os
HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.environ.get('EP1_FONTS', os.path.join(HERE, 'fonts'))
OUT = os.environ.get('EP1_OUT', os.path.join(HERE, 'out'))
os.makedirs(OUT, exist_ok=True)


def font_path(*p):
    return os.path.join(FONTS, *p)


LOGO = os.path.join(HERE, 'logo320.png')
from PIL import Image, ImageDraw, ImageFilter
import manuscript as MS
import build2 as B

W, H = MS.W, MS.H

def build(out):
    img = MS.ground(W, H)
    img = MS.watermark(img, 540, 930, 350, 13)
    img = MS.dust(img, 120, 7, 90)
    orn = MS.ornament_layer(W, H)
    orn = MS.tint_gold(orn, (0, 700))
    img = Image.alpha_composite(img, orn)

    # soft warm light behind the word
    mask = MS.word_mask('طيبة', MS.size_for_width('طيبة', 700), 900)
    glow = mask.filter(ImageFilter.GaussianBlur(70)).point(lambda v: int(v * 0.55))
    gl = Image.new('RGBA', (W, H), (255, 214, 140, 255)); gl.putalpha(glow)
    img = Image.alpha_composite(img, gl)

    grad = MS.gold_fill((W, H), (800, 1010))
    word = grad.convert('RGBA'); word.putalpha(mask)
    img = Image.alpha_composite(img, word)

    lg = Image.open(LOGO).convert('RGBA')
    lw = 106
    img.alpha_composite(lg.resize((lw, lw), Image.LANCZOS), ((W - lw) // 2, 208))

    img = MS.flourish(img, 540, 1270, 38)
    B.draw_text(img, (W // 2, 1690), 'صحيح البخاري ٦٠٢٣ · إبراهيم ٢٤–٢٥', B.f(B.F_UI_R, 22), (156, 140, 100, 210), blur=4)
    B.draw_text(img, (W // 2, 1740), 'ramadankarym.github.io', B.f(B.F_UI, 26), (186, 168, 126, 205), blur=4)
    img.convert('RGB').save(out, quality=95)
    print('saved', out)

build(os.path.join(OUT, 'ep1-manuscript-still.jpg'))
