import os
HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.environ.get('EP1_FONTS', os.path.join(HERE, 'fonts'))
OUT = os.environ.get('EP1_OUT', os.path.join(HERE, 'out'))
os.makedirs(OUT, exist_ok=True)


def font_path(*p):
    return os.path.join(FONTS, *p)


LOGO = os.path.join(HERE, 'logo320.png')
import math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import build2 as B
import build_ep1_word as M

W, H = B.W, B.H
GOLD = B.GOLD

VAR = {}


def F(path, size, var=None):
    ft = ImageFont.truetype(path, size)
    if var:
        try:
            ft.set_variation_by_name(var)
        except Exception:
            pass
    return ft


def ink(path, var, text, size):
    ft = F(path, size, var)
    m = Image.new('L', (W, 900), 0)
    ImageDraw.Draw(m).text((W // 2, 450), text, font=ft, fill=255, anchor='mm', direction='rtl')
    return m.getbbox(), ft


def size_for_width(path, var, text, target):
    lo, hi = 40, 900
    while hi - lo > 2:
        mid = (lo + hi) // 2
        bb, _ = ink(path, var, text, mid)
        if (bb[2] - bb[0]) < target:
            lo = mid
        else:
            hi = mid
    return lo


def geo_pattern(step=250, alpha=30, col=(216, 172, 82)):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    R = step * 0.31
    r = R * 0.44
    for row, y in enumerate(range(-step, H + step * 2, step)):
        off = 0 if row % 2 == 0 else step // 2
        for x in range(-step, W + step * 2, step):
            cx, cy = x + off, y
            pts = []
            for k in range(16):
                ang = math.pi * 2 * k / 16 - math.pi / 2
                rad = R if k % 2 == 0 else r
                pts.append((cx + rad * math.cos(ang), cy + rad * math.sin(ang)))
            d.polygon(pts, outline=col + (alpha,))
            d.ellipse([cx - R * 0.26, cy - R * 0.26, cx + R * 0.26, cy + R * 0.26], outline=col + (alpha,))
            # small diamond at each corner of the cell
            hx, hy = step / 2, step / 2
            for (dx, dy) in [(-hx, -hy), (hx, -hy), (-hx, hy), (hx, hy)]:
                q = step * 0.11
                d.polygon([(cx + dx, cy + dy - q), (cx + dx + q, cy + dy),
                           (cx + dx, cy + dy + q), (cx + dx - q, cy + dy)], outline=col + (alpha,))
    return lay


def vignette(img, strength=150, cx=540, cy=900, rx=760, ry=900):
    g = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(g)
    for i in range(60, 0, -1):
        rr = 1.0 + (i / 60.0) * 1.1
        a = int(strength * (i / 60.0) ** 1.5)
        d.ellipse([cx - rx * rr, cy - ry * rr, cx + rx * rr, cy + ry * rr], fill=a)
    g = g.filter(ImageFilter.GaussianBlur(120))
    dark = Image.new('RGBA', (W, H), (3, 16, 11, 255))
    dark.putalpha(g)
    return Image.alpha_composite(img, dark)


def hero(img, text, path, var, size, cy, halo=0.85, glow_r=430, glow_s=70):
    bb, ft = ink(path, var, text, size)
    # ink centre offset inside the 900-high probe canvas
    oy = int(cy - (bb[1] + bb[3]) / 2 + 450)
    mask = Image.new('L', (W, H), 0)
    ImageDraw.Draw(mask).text((W // 2, oy), text, font=ft, fill=255, anchor='mm', direction='rtl')
    bb2 = mask.getbbox()

    img = M.glow(img, 540, cy, glow_r, (250, 205, 120), glow_s, 150)

    halo_l = mask.filter(ImageFilter.GaussianBlur(38))
    halo_l = halo_l.point(lambda v: int(v * halo))
    hl = Image.new('RGBA', (W, H), (255, 226, 160, 255))
    hl.putalpha(halo_l)
    img = Image.alpha_composite(img, hl)

    grad = Image.new('RGB', (W, H))
    gd = ImageDraw.Draw(grad)
    y0, y1 = bb2[1], bb2[3]
    for y in range(y0, y1 + 1):
        t = (y - y0) / max(1, y1 - y0)
        gd.line([(0, y), (W, y)], fill=tuple(int((255, 244, 212)[i] + ((196, 148, 56)[i] - (255, 244, 212)[i]) * t) for i in range(3)))
    g = grad.convert('RGBA')
    g.putalpha(mask)
    return Image.alpha_composite(img, g)


def logo(img, lw=120, y=58):
    lg = Image.open(LOGO).convert('RGBA')
    img.alpha_composite(lg.resize((lw, lw), Image.LANCZOS), ((W - lw) // 2, y))


def footer(img, line1, line2=None):
    fnt = F(B.F_UI_R, 22)
    B.draw_text(img, (W // 2, 1806), line1, fnt, (150, 138, 104, 200), blur=4)
    if line2:
        B.draw_text(img, (W // 2, 1846), line2, F(B.F_UI, 24), (176, 162, 124, 190), blur=4)


def build_pattern(out):
    path, var = font_path('NotoNaskhArabic', 'NotoNaskhArabic-Variable.ttf'), 'Bold'
    img = B.bg()
    img = Image.alpha_composite(img.convert('RGBA'), geo_pattern(step=210, alpha=52))
    img = vignette(img, 150, 540, 900, 780, 900)
    img = M.ground_pool(img, 540, 1090, rx=640, ry=280, col=(255, 196, 110), strength=44)
    img = hero(img, 'طيبة', path, var, size_for_width(path, var, 'طيبة', 720), 900, halo=0.8, glow_r=460, glow_s=64)
    logo(img, 118, 60)
    footer(img, 'المصدر: صحيح البخاري ٦٠٢٣ · إبراهيم ٢٤–٢٥', 'ramadankarym.github.io')
    img.convert('RGB').save(out, quality=95)
    print('saved', out)


def build_fullbleed(out):
    path, var = font_path('Rakkas', 'Rakkas-Regular.ttf'), None
    img = B.bg()
    img = Image.alpha_composite(img.convert('RGBA'), geo_pattern(step=260, alpha=34))
    img = vignette(img, 120, 540, 900, 820, 950)
    sz = size_for_width(path, var, 'طيبة', 1074)
    img = M.ground_pool(img, 540, 1060, rx=680, ry=300, col=(255, 196, 110), strength=38)
    img = hero(img, 'طيبة', path, var, sz, 880, halo=0.62, glow_r=540, glow_s=56)
    logo(img, 108, 54)
    footer(img, 'صحيح البخاري ٦٠٢٣ · إبراهيم ٢٤–٢٥', 'ramadankarym.github.io')
    img.convert('RGB').save(out, quality=95)
    print('saved', out, 'size', sz)


if __name__ == '__main__':
    build_pattern(os.path.join(OUT, 'ep1-alt-pattern.jpg'))
    build_fullbleed(os.path.join(OUT, 'ep1-alt-fullbleed.jpg'))
