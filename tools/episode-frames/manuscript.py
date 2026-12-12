import os
HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.environ.get('EP1_FONTS', os.path.join(HERE, 'fonts'))
OUT = os.environ.get('EP1_OUT', os.path.join(HERE, 'out'))
os.makedirs(OUT, exist_ok=True)


def font_path(*p):
    return os.path.join(FONTS, *p)


LOGO = os.path.join(HERE, 'logo320.png')
import math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
import build2 as B

W, H = B.W, B.H
S = 2  # supersample factor for ornament drawing

GREEN_DARK = (6, 34, 26)
GREEN_MID = (10, 52, 40)
GREEN_DEEP = (4, 24, 19)
GOLD_HI = (255, 240, 198)
GOLD_MID = (222, 176, 84)
GOLD_LO = (138, 100, 34)

F_WORD = font_path('Rakkas', 'Rakkas-Regular.ttf')
F_UI = B.F_UI
F_UI_R = B.F_UI_R


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def noise_layer(w, h, scale, sigma, alpha):
    small = Image.effect_noise((max(2, w // scale), max(2, h // scale)), sigma)
    big = small.resize((w, h), Image.BICUBIC)
    return big.convert('L').point(lambda v: int((v - 128) * alpha / 255 + 128))


def paper(w, h):
    """grain + coarse mottle as a soft-light overlay"""
    fine = noise_layer(w, h, 1, 26, 255)
    coarse = noise_layer(w, h, 7, 46, 255)
    grain = ImageChops.blend(fine, coarse, 0.45)
    over = Image.new('RGB', (w, h), (128, 128, 128))
    over.putchannel if False else None
    # soft light: use grain as the blend source around mid-grey
    base = Image.new('RGB', (w, h), (255, 255, 255))
    lit = ImageChops.overlay(base, Image.merge('RGB', (grain, grain, grain)))
    return lit


def ground(w, h):
    im = Image.new('RGB', (w, h), GREEN_MID)
    d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / (h - 1)
        c = lerp((9, 48, 37), (7, 38, 30), min(1, t / 0.5)) if t < 0.5 else lerp((7, 38, 30), (3, 21, 16), (t - 0.5) / 0.5)
        d.line([(0, y), (w, y)], fill=c)
    # warm light pool, top-centre, like lamplight on a page
    glow = Image.new('L', (w, h), 0)
    gd = ImageDraw.Draw(glow)
    for i in range(40, 0, -1):
        rr = 1.0 * i / 40 * 900
        gd.ellipse([w / 2 - rr, 640 - rr * 0.85, w / 2 + rr, 640 + rr * 0.85], fill=int(30 * (1 - i / 40) ** 1.2) + 2)
    glow = glow.filter(ImageFilter.GaussianBlur(160))
    warm = Image.new('RGBA', (w, h), (255, 196, 110, 255))
    warm.putalpha(glow)
    im = Image.alpha_composite(im.convert('RGBA'), warm)
    # paper texture
    p = paper(w, h)
    im = ImageChops.multiply(im.convert('RGB'), p).convert('RGBA')
    # vignette
    v = Image.new('L', (w, h), 0)
    vd = ImageDraw.Draw(v)
    for i in range(60, 0, -1):
        rr = 1.0 + (i / 60.0) * 0.9
        vd.ellipse([w / 2 - 620 * rr, h / 2 - 980 * rr, w / 2 + 620 * rr, h / 2 + 980 * rr], fill=int(150 * (i / 60.0) ** 1.6))
    v = v.filter(ImageFilter.GaussianBlur(140))
    dark = Image.new('RGBA', (w, h), (2, 14, 10, 255))
    dark.putalpha(v)
    return Image.alpha_composite(im, dark)


def gold_fill(size, box, hi=GOLD_HI, mid=GOLD_MID, lo=GOLD_LO):
    """vertical metal gradient with a warm highlight band"""
    w, h = size
    grad = Image.new('RGB', (w, h))
    d = ImageDraw.Draw(grad)
    y0, y1 = box
    for y in range(h):
        if y < y0 or y > y1:
            t = 0 if y < y0 else 1
        else:
            t = (y - y0) / max(1, y1 - y0)
        if t < 0.30:
            c = lerp(lo, mid, t / 0.30)
        elif t < 0.52:
            c = lerp(mid, hi, (t - 0.30) / 0.22)
        elif t < 0.62:
            c = lerp(hi, mid, (t - 0.52) / 0.10)
        else:
            c = lerp(mid, lo, (t - 0.62) / 0.38)
        d.line([(0, y), (w, y)], fill=c)
    return grad


# ---------------- ornament ----------------

def rosette(d, cx, cy, r, petals=8, col=(255, 255, 255, 255), width=2, fill=None):
    for k in range(petals):
        a = math.pi * 2 * k / petals
        px, py = cx + math.cos(a) * r * 0.58, cy + math.sin(a) * r * 0.58
        d.ellipse([px - r * 0.30, py - r * 0.30, px + r * 0.30, py + r * 0.30], outline=col, width=width, fill=fill)
    d.ellipse([cx - r * 0.20, cy - r * 0.20, cx + r * 0.20, cy + r * 0.20], outline=col, width=width)


def star8(d, cx, cy, R, col=(255, 255, 255, 255), width=2):
    for rot in (0, math.pi / 4):
        pts = []
        for k in range(4):
            a = rot + math.pi * 2 * k / 4
            pts.append((cx + R * math.cos(a), cy + R * math.sin(a)))
        d.polygon(pts, outline=col, width=width)


def leaf(d, x0, y0, x1, y1, bow, wmax, col, fill=None):
    dx, dy = x1 - x0, y1 - y0
    L = math.hypot(dx, dy) or 1
    nx, ny = -dy / L, dx / L
    left, right = [], []
    for i in range(19):
        t = i / 18
        bx = x0 + dx * t + nx * bow * math.sin(math.pi * t)
        by = y0 + dy * t + ny * bow * math.sin(math.pi * t)
        w = wmax * (math.sin(math.pi * t) ** 0.75)
        left.append((bx + nx * w, by + ny * w))
        right.append((bx - nx * w, by - ny * w))
    d.polygon(left + right[::-1], outline=col, fill=fill, width=2)


def scroll_band(d, a, b, fixed, horizontal, amp, period, leaf_len, col, width):
    n = max(2, int((b - a) / period))
    per = (b - a) / n
    pts = []
    steps = max(24, int(per * n / 6))
    for i in range(steps + 1):
        u = a + (b - a) * i / steps
        v = fixed + amp * math.sin(2 * math.pi * (u - a) / per)
        pts.append((u, v) if horizontal else (v, u))
    d.line(pts, fill=col, width=width, joint='curve')
    for i in range(n):
        for half in (0, 1):
            u = a + per * (i + (0.25 if half == 0 else 0.75))
            v = fixed + amp * math.sin(2 * math.pi * (u - a) / per)
            sgn = 1 if math.cos(2 * math.pi * (u - a) / per) > 0 else -1
            if horizontal:
                leaf(d, u, v, u + leaf_len * 0.55, v - sgn * leaf_len, leaf_len * 0.28, leaf_len * 0.16, col, fill=col)
            else:
                leaf(d, v, u, v - sgn * leaf_len, u + leaf_len * 0.55, leaf_len * 0.28, leaf_len * 0.16, col, fill=col)
        u = a + per * (i + 0.5)
        v = fixed + amp * math.sin(2 * math.pi * (u - a) / per)
        if horizontal:
            rosette(d, u, v, leaf_len * 0.30, 6, col, width)
        else:
            rosette(d, v, u, leaf_len * 0.30, 6, col, width)


def ornament_layer(w, h, m=52, band=112):
    lw, lh = w * S, h * S
    lay = Image.new('RGBA', (lw, lh), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    c = (255, 255, 255, 255)
    M0, BD = m * S, band * S
    x0, y0, x1, y1 = M0, M0, lw - M0, lh - M0

    d.rectangle([x0, y0, x1, y1], outline=c, width=3 * S)
    d.rectangle([x0 + 7 * S, y0 + 7 * S, x1 - 7 * S, y1 - 7 * S], outline=c, width=1 * S)
    d.rectangle([x0 + BD, y0 + BD, x1 - BD, y1 - BD], outline=c, width=3 * S)
    d.rectangle([x0 + BD - 7 * S, y0 + BD - 7 * S, x1 - BD + 7 * S, y1 - BD + 7 * S], outline=c, width=1 * S)

    cs = int(BD * 1.12)
    for (cx, cy) in ((x0 + cs // 2, y0 + cs // 2), (x1 - cs // 2, y0 + cs // 2),
                     (x0 + cs // 2, y1 - cs // 2), (x1 - cs // 2, y1 - cs // 2)):
        d.rectangle([cx - cs // 2, cy - cs // 2, cx + cs // 2, cy + cs // 2], outline=c, width=2 * S)
        star8(d, cx, cy, cs * 0.44, c, 2 * S)
        star8(d, cx, cy, cs * 0.30, c, 2 * S)
        rosette(d, cx, cy, cs * 0.17, 8, c, 2 * S)

    cy_top, cy_bot = y0 + BD // 2, y1 - BD // 2
    cx_l, cx_r = x0 + BD // 2, x1 - BD // 2
    amp = BD * 0.17
    period = BD * 1.15
    leaf_len = BD * 0.42
    g = leaf_len * 0.75
    scroll_band(d, x0 + cs + g, x1 - cs - g, cy_top, True, amp, period, leaf_len, c, 2 * S)
    scroll_band(d, x0 + cs + g, x1 - cs - g, cy_bot, True, amp, period, leaf_len, c, 2 * S)
    scroll_band(d, y0 + cs + g, y1 - cs - g, cx_l, False, amp, period, leaf_len, c, 2 * S)
    scroll_band(d, y0 + cs + g, y1 - cs - g, cx_r, False, amp, period, leaf_len, c, 2 * S)

    return lay.resize((w, h), Image.LANCZOS)


def tint_gold(layer, box=None):
    """apply the metal gradient through the ornament's alpha"""
    w, h = layer.size
    if box is None:
        box = (0, h)
    grad = gold_fill((w, h), box)
    out = grad.convert('RGBA')
    a = layer.getchannel('A')
    out.putalpha(a)
    return out


def word_mask(text, size, cy, font=F_WORD):
    ft = ImageFont.truetype(font, size)
    probe = Image.new('L', (W, 900), 0)
    ImageDraw.Draw(probe).text((W // 2, 450), text, font=ft, fill=255, anchor='mm', direction='rtl')
    bb = probe.getbbox()
    oy = int(cy - (bb[1] + bb[3]) / 2 + 450)
    mask = Image.new('L', (W, H), 0)
    ImageDraw.Draw(mask).text((W // 2, oy), text, font=ft, fill=255, anchor='mm', direction='rtl')
    return mask


def size_for_width(text, target, font=F_WORD):
    lo, hi = 40, 900
    while hi - lo > 2:
        mid = (lo + hi) // 2
        m = ImageFont.truetype(font, mid)
        probe = Image.new('L', (W, 900), 0)
        ImageDraw.Draw(probe).text((W // 2, 450), text, font=m, fill=255, anchor='mm', direction='rtl')
        bb = probe.getbbox()
        if bb[2] - bb[0] < target:
            lo = mid
        else:
            hi = mid
    return lo


def watermark(img, cx=540, cy=950, R=340, alpha=12):
    """soft lamp glow behind the illumination"""
    lay = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(lay)
    for i in range(30, 0, -1):
        rr = R * (0.35 + 0.65 * i / 30)
        d.ellipse([cx - rr, cy - rr * 0.95, cx + rr, cy + rr * 0.95], fill=int(alpha * 2.2 * (1 - i / 30) ** 1.4) + 1)
    lay = lay.filter(ImageFilter.GaussianBlur(90))
    warm = Image.new('RGBA', (W, H), (255, 208, 132, 255))
    warm.putalpha(lay)
    return Image.alpha_composite(img, warm)


def dust(img, n=110, seed=7, alpha=95):
    random.seed(seed)
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    for _ in range(n):
        x = random.uniform(120, W - 120)
        y = random.uniform(150, H - 150)
        r = random.choice([0.8, 1.0, 1.2, 1.6, 2.2, 3.0])
        a = int(alpha * random.uniform(0.25, 1.0))
        d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 226, 160, a))
    lay = lay.filter(ImageFilter.GaussianBlur(0.6))
    return Image.alpha_composite(img, lay)


def flourish(img, cx, cy, s=44, col=(246, 214, 138, 215)):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    d.line([(cx - s * 4.6, cy), (cx - s * 1.25, cy)], fill=col, width=2)
    d.line([(cx + s * 1.25, cy), (cx + s * 4.6, cy)], fill=col, width=2)
    rosette(d, cx, cy, s, 8, col, 2)
    for sgn in (-1, 1):
        dx = cx + sgn * s * 3.0
        d.polygon([(dx, cy - s * 0.34), (dx + s * 0.42, cy), (dx, cy + s * 0.34), (dx - s * 0.42, cy)],
                  outline=col, fill=(246, 214, 138, 120))
        d.line([(cx + sgn * s * 1.25, cy), (cx + sgn * s * 2.45, cy)], fill=col, width=2)
    return Image.alpha_composite(img, lay)
