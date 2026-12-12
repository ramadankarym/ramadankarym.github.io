import os
HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.environ.get('EP1_FONTS', os.path.join(HERE, 'fonts'))
OUT = os.environ.get('EP1_OUT', os.path.join(HERE, 'out'))
os.makedirs(OUT, exist_ok=True)


def font_path(*p):
    return os.path.join(FONTS, *p)


LOGO = os.path.join(HERE, 'logo320.png')
import math, os
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import manuscript as MS
import build2 as B

W, H = MS.W, MS.H
FPS = 25
DUR = 8.0
NF = int(FPS * DUR)
FRAMES = os.path.join(OUT, 'clipframes')

os.makedirs(FRAMES, exist_ok=True)

# ---------- static layers ----------
base = MS.ground(W, H)
base = MS.watermark(base, 540, 930, 350, 13)
dust_layer = MS.dust(Image.new('RGBA', (W, H), (0, 0, 0, 0)), 150, 7, 90)

orn = MS.ornament_layer(W, H)
orn = MS.tint_gold(orn, (0, 700))

WORD = 'طيبة'
wsize = MS.size_for_width(WORD, 700)
wmask = MS.word_mask(WORD, wsize, 900)
wbb = wmask.getbbox()
wgrad = MS.gold_fill((W, H), (800, 1010)).convert('RGBA')
wgrad.putalpha(wmask)

flour = MS.flourish(Image.new('RGBA', (W, H), (0, 0, 0, 0)), 540, 1270, 38)
lg = Image.open(LOGO).convert('RGBA')
lw = 106
logo_layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
logo_layer.alpha_composite(lg.resize((lw, lw), Image.LANCZOS), ((W - lw) // 2, 208))

credits = Image.new('RGBA', (W, H), (0, 0, 0, 0))
B.draw_text(credits, (W // 2, 1690), 'صحيح البخاري ٦٠٢٣ · إبراهيم ٢٤–٢٥', B.f(B.F_UI_R, 22), (156, 140, 100, 210), blur=4)
B.draw_text(credits, (W // 2, 1740), 'ramadankarym.github.io', B.f(B.F_UI, 26), (186, 168, 126, 205), blur=4)

# ---------- perimeter path for the draw-on ----------
m, band = 52, 112
x0, y0 = m, m
x1, y1 = W - m, H - m
c = band / 2
pts = [(x0 + c, y0 + c), (x1 - c, y0 + c), (x1 - c, y1 - c), (x0 + c, y1 - c), (x0 + c, y0 + c)]
segs = []
total = 0.0
for i in range(len(pts) - 1):
    ax, ay = pts[i]
    bx, by = pts[i + 1]
    L = math.hypot(bx - ax, by - ay)
    segs.append((ax, ay, bx, by, L))
    total += L


def path_point(d):
    d = max(0.0, min(total, d))
    for (ax, ay, bx, by, L) in segs:
        if d <= L:
            t = d / L if L else 0
            return ax + (bx - ax) * t, ay + (by - ay) * t
        d -= L
    return pts[-1]


def smooth(x):
    return x * x * (3 - 2 * x)


def clamp01(v):
    return 0.0 if v < 0 else (1.0 if v > 1 else v)


QW, QH = W // 4, H // 4


def reveal_mask(progress, radius=band * 1.5, blur=10):
    if progress >= 1.0:
        return None
    small = Image.new('L', (QW, QH), 0)
    d = ImageDraw.Draw(small)
    d.line([(p[0] / 4, p[1] / 4) for p in
            [path_point(total * progress * i / 60) for i in range(61)]],
           fill=255, width=int(radius / 4), joint='curve')
    tip = path_point(total * progress)
    d.ellipse([tip[0] / 4 - radius / 8, tip[1] / 4 - radius / 8, tip[0] / 4 + radius / 8, tip[1] / 4 + radius / 8], fill=255)
    return small.filter(ImageFilter.GaussianBlur(blur / 4)).resize((W, H), Image.BICUBIC)


def word_reveal(p):
    """sweep right-to-left"""
    if p >= 1.0:
        return wmask
    xr, xl = wbb[2] + 30, wbb[0] - 30
    cut = xr - (xr - xl) * p
    msk = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(msk)
    d.rectangle([cut, 0, W, H], fill=255)
    msk = msk.filter(ImageFilter.GaussianBlur(26))
    return Image.composite(wmask, Image.new('L', (W, H), 0), msk)


def sweep_band(t):
    """diagonal specular band across the word"""
    lay = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(lay)
    cx = -400 + (W + 800) * t
    for i in range(40):
        x = cx - 180 + i * 9
        a = int(165 * math.sin(math.pi * i / 39) ** 2)
        d.line([(x + 160, 600), (x - 160, 1250)], fill=a, width=8)
    return lay.filter(ImageFilter.GaussianBlur(26))


def frame(i):
    t = i / FPS
    img = base.copy()

    # dust drift
    dx = int(-6 + 12 * (t / DUR))
    dy = int(10 - 20 * (t / DUR))
    img = Image.alpha_composite(img, ImageChops_offset(dust_layer, dx, dy))

    # ornament draw-on: 0.15s -> 2.45s
    p = clamp01((t - 0.15) / 2.45)
    p = smooth(p)
    rm = reveal_mask(p)
    if rm is None:
        img = Image.alpha_composite(img, orn)
    else:
        o = orn.copy()
        o.putalpha(Image.composite(orn.getchannel('A'), Image.new('L', (W, H), 0), rm))
        img = Image.alpha_composite(img, o)
        # glow at the drawing tip
        if 0 < p < 1:
            tip = path_point(total * p)
            gl = Image.new('L', (W, H), 0)
            ImageDraw.Draw(gl).ellipse([tip[0] - 34, tip[1] - 34, tip[0] + 34, tip[1] + 34], fill=72)
            gl = gl.filter(ImageFilter.GaussianBlur(34))
            warm = Image.new('RGBA', (W, H), (255, 226, 160, 255))
            warm.putalpha(gl)
            img = Image.alpha_composite(img, warm)

    # logo + flourish + credits appear with the frame
    la = clamp01((t - 1.2) / 0.8)
    if la > 0:
        l2 = logo_layer.copy()
        l2.putalpha(l2.getchannel('A').point(lambda v: int(v * la)))
        img = Image.alpha_composite(img, l2)
    fa = clamp01((t - 4.2) / 0.9)
    if fa > 0:
        f2 = flour.copy()
        f2.putalpha(f2.getchannel('A').point(lambda v: int(v * fa)))
        img = Image.alpha_composite(img, f2)
    ca = clamp01((t - 4.8) / 1.0)
    if ca > 0:
        c2 = credits.copy()
        c2.putalpha(c2.getchannel('A').point(lambda v: int(v * ca)))
        img = Image.alpha_composite(img, c2)

    # word: 1.9s -> 3.5s
    wp = smooth(clamp01((t - 1.9) / 1.6))
    if wp > 0:
        wm = word_reveal(wp)
        # warm glow behind
        gl = wm.filter(ImageFilter.GaussianBlur(70)).point(lambda v: int(v * 0.55))
        g2 = Image.new('RGBA', (W, H), (255, 214, 140, 255))
        g2.putalpha(gl)
        img = Image.alpha_composite(img, g2)
        w = wgrad.copy()
        w.putalpha(wm)
        img = Image.alpha_composite(img, w)
        # bright leading edge
        if 0 < wp < 1:
            xr, xl = wbb[2] + 30, wbb[0] - 30
            cut = xr - (xr - xl) * wp
            edge = Image.new('L', (W, H), 0)
            ImageDraw.Draw(edge).rectangle([cut - 18, 0, cut + 8, H], fill=230)
            edge = edge.filter(ImageFilter.GaussianBlur(18))
            edge = ImageChops.multiply(edge, wm)
            e2 = Image.new('RGBA', (W, H), (255, 244, 214, 255))
            e2.putalpha(edge)
            img = Image.alpha_composite(img, e2)

    # light catch: 3.6s -> 4.6s
    lp = clamp01((t - 3.6) / 1.0)
    if 0 < lp < 1:
        band_l = sweep_band(lp)
        band_l = Image.composite(band_l, Image.new('L', (W, H), 0), wmask)
        b2 = Image.new('RGBA', (W, H), (255, 246, 218, 255))
        b2.putalpha(band_l.point(lambda v: int(v * 0.70)))
        img = Image.alpha_composite(img, b2)

    # gentle breathing glow after settle
    if t > 4.6:
        k = (t - 4.6) / (DUR - 4.6)
        amp = 0.10 * math.sin(k * math.pi)
        gl = wmask.filter(ImageFilter.GaussianBlur(90)).point(lambda v: int(v * (0.45 + amp)))
        g3 = Image.new('RGBA', (W, H), (255, 214, 140, 255))
        g3.putalpha(gl)
        img = Image.alpha_composite(img, g3)

    return img.convert('RGB')


def ImageChops_offset(layer, dx, dy):
    out = Image.new('RGBA', layer.size, (0, 0, 0, 0))
    out.paste(layer, (dx, dy))
    return out


if __name__ == '__main__':
    for i in range(NF):
        f = frame(i)
        f.save(f'{FRAMES}/f{i:04d}.png')
        if i % 25 == 0:
            print('frame', i, flush=True)
    print('done')
