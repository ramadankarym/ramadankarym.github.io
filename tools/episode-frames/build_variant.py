import os
HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.environ.get('EP1_FONTS', os.path.join(HERE, 'fonts'))
OUT = os.environ.get('EP1_OUT', os.path.join(HERE, 'out'))
os.makedirs(OUT, exist_ok=True)


def font_path(*p):
    return os.path.join(FONTS, *p)


LOGO = os.path.join(HERE, 'logo320.png')
"""Variant B: the same manuscript page with the lower third filled from frame one.
Hero word and frame unchanged; below the word an illuminated shamsa (roundel)
and a ruled caption cartouche carry the source line and the site URL."""
import math
from PIL import Image, ImageDraw, ImageFilter
import manuscript as MS
import build2 as B

W, H = MS.W, MS.H
S = 2


def shamsa(cx, cy, R):
    """illuminated roundel, drawn at S x then downsampled"""
    lw, lh = W * S, H * S
    lay = Image.new('RGBA', (lw, lh), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    c = (255, 255, 255, 255)
    CX, CY, RR = cx * S, cy * S, R * S

    def circ(r, w=2):
        d.ellipse([CX - r, CY - r, CX + r, CY + r], outline=c, width=w * S)

    circ(RR, 2)
    circ(RR - 7 * S, 1)

    # petal ring: 16 leaves pointing outward
    petals = 16
    for k in range(petals):
        a = 2 * math.pi * k / petals
        x0, y0 = CX + math.cos(a) * (RR - 12 * S), CY + math.sin(a) * (RR - 12 * S)
        x1, y1 = CX + math.cos(a) * (RR - 58 * S), CY + math.sin(a) * (RR - 58 * S)
        MS.leaf(d, x0, y0, x1, y1, 9 * S, 7 * S, c, fill=(255, 255, 255, 105))

    circ(RR - 58 * S, 2)
    circ(RR - 66 * S, 1)

    # eight rosettes around the inner ring, spokes between them
    ring = RR - 96 * S
    for k in range(8):
        a = 2 * math.pi * k / 8 + math.pi / 8
        rx, ry = CX + math.cos(a) * ring, CY + math.sin(a) * ring
        MS.rosette(d, rx, ry, 15 * S, 6, c, 2 * S)
    for k in range(8):
        a = 2 * math.pi * k / 8
        d.line([(CX + math.cos(a) * (RR - 66 * S), CY + math.sin(a) * (RR - 66 * S)),
                (CX + math.cos(a) * (RR - 108 * S), CY + math.sin(a) * (RR - 108 * S))], fill=c, width=1 * S)

    circ(RR - 112 * S, 1)
    MS.star8(d, CX, CY, RR * 0.50, c, 2 * S)
    MS.star8(d, CX, CY, RR * 0.34, c, 2 * S)
    MS.rosette(d, CX, CY, RR * 0.17, 8, c, 2 * S)

    return lay.resize((W, H), Image.LANCZOS)


def lower_layer():
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    # warm glow so the roundel sits in the same lamplight as the word
    g = Image.new('L', (W, H), 0)
    ImageDraw.Draw(g).ellipse([540 - 230, 1360 - 230, 540 + 230, 1360 + 230], fill=42)
    g = g.filter(ImageFilter.GaussianBlur(90))
    warm = Image.new('RGBA', (W, H), (255, 206, 132, 255))
    warm.putalpha(g)
    lay = Image.alpha_composite(lay, warm)

    lay = Image.alpha_composite(lay, MS.tint_gold(shamsa(540, 1360, 180), (1180, 1540)))

    # ruled cartouche for the source line + site
    box = Image.new('RGBA', (W * S, H * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(box)
    c = (255, 255, 255, 255)
    x0, y0, x1, y1 = 205 * S, 1596 * S, 875 * S, 1734 * S
    d.rectangle([x0, y0, x1, y1], outline=c, width=2 * S)
    d.rectangle([x0 + 8 * S, y0 + 8 * S, x1 - 8 * S, y1 - 8 * S], outline=c, width=1 * S)
    # little corner ticks, so the box reads as ruled by hand, not a UI panel
    for (ax, ay, sx, sy) in ((x0, y0, 1, 1), (x1, y0, -1, 1), (x0, y1, 1, -1), (x1, y1, -1, -1)):
        d.line([(ax + sx * 8 * S, ay), (ax + sx * 46 * S, ay)], fill=c, width=3 * S)
        d.line([(ax, ay + sy * 8 * S), (ax, ay + sy * 46 * S)], fill=c, width=3 * S)
    lay = Image.alpha_composite(lay, MS.tint_gold(box.resize((W, H), Image.LANCZOS), (1596, 1734)))

    txt = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    B.draw_text(txt, (W // 2, 1645), 'صحيح البخاري ٦٠٢٣ · إبراهيم ٢٤–٢٥', B.f(B.F_UI_R, 24), (196, 176, 122, 225), blur=4)
    B.draw_text(txt, (W // 2, 1694), 'ramadankarym.github.io', B.f(B.F_UI, 28), (214, 192, 140, 225), blur=4)
    lay = Image.alpha_composite(lay, txt)
    return lay


LOWER = lower_layer()


def still():
    img = MS.ground(W, H)
    img = MS.watermark(img, 540, 930, 350, 13)
    img = Image.alpha_composite(img, LOWER)
    img = Image.alpha_composite(img, MS.dust(Image.new('RGBA', (W, H), (0, 0, 0, 0)), 150, 7, 90))
    img = Image.alpha_composite(img, MS.tint_gold(MS.ornament_layer(W, H), (0, 700)))
    WORD = 'طيبة'
    wsize = MS.size_for_width(WORD, 700)
    wmask = MS.word_mask(WORD, wsize, 900)
    wgrad = MS.gold_fill((W, H), (800, 1010)).convert('RGBA')
    wgrad.putalpha(wmask)
    glow = wmask.filter(ImageFilter.GaussianBlur(70)).point(lambda v: int(v * 0.55))
    g2 = Image.new('RGBA', (W, H), (255, 214, 140, 255))
    g2.putalpha(glow)
    img = Image.alpha_composite(img, g2)
    img = Image.alpha_composite(img, wgrad)
    lg = Image.open(LOGO).convert('RGBA')
    lw = 106
    img.alpha_composite(lg.resize((lw, lw), Image.LANCZOS), ((W - lw) // 2, 208))
    return img.convert('RGB')


if __name__ == '__main__':
    im = still()
    im.save(os.path.join(OUT, 'ep1-manuscript-variant-lowerthird.jpg'), quality=94)
    print('saved', im.size)
