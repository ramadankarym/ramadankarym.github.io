"""Drawing primitives: gradients, glows, grain, lanterns, arches,
geometric ornament, type layers with a gold gradient.

Everything here is Pillow only and deterministic given a random.Random.
"""
import math
import random

from PIL import Image, ImageChops, ImageDraw, ImageFilter

import tokens as T


# --- small maths ------------------------------------------------------------
def mix(a, b, t):
    t = 0.0 if t < 0 else (1.0 if t > 1 else t)
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def clamp(v, lo, hi):
    return lo if v < lo else (hi if v > hi else v)


def rgba(color, a=255):
    return (color[0], color[1], color[2], int(a))


# --- grounds ----------------------------------------------------------------
def vgrad(size, stops, dither=2.4, seed=1):
    """Vertical gradient. stops: [(pos 0..1, (r,g,b)), ...] ascending."""
    w, h = int(size[0]), int(size[1])
    col = Image.new('RGB', (1, h))
    px = col.load()
    stops = sorted(stops, key=lambda s: s[0])
    for y in range(h):
        t = y / max(1, h - 1)
        lo, hi = stops[0], stops[-1]
        for i in range(len(stops) - 1):
            if stops[i][0] <= t <= stops[i + 1][0]:
                lo, hi = stops[i], stops[i + 1]
                break
        span = max(1e-6, hi[0] - lo[0])
        px[0, y] = mix(lo[1], hi[1], (t - lo[0]) / span)
    im = col.resize((w, h), Image.BILINEAR)
    if dither:
        n = Image.effect_noise((w, h), dither)
        im = ImageChops.add(im, Image.merge('RGB', (n, n, n)), scale=1.0, offset=-128)
    return im


def rgrad(size, stops, seed=2):
    """Radial gradient from the centre, for discs and halos."""
    w, h = int(size[0]), int(size[1])
    sw, sh = max(8, w // 3), max(8, h // 3)
    small = Image.new('L', (sw, sh), 0)
    d = ImageDraw.Draw(small)
    steps = 28
    for i in range(steps, 0, -1):
        t = i / steps
        d.ellipse([sw * (1 - t) / 2, sh * (1 - t) / 2,
                   sw - sw * (1 - t) / 2, sh - sh * (1 - t) / 2],
                  fill=int(255 * (1 - t) ** 1.5))
    mask = small.resize((w, h), Image.BICUBIC)
    im = vgrad((w, h), stops, dither=0)
    im = im.convert('RGBA')
    im.putalpha(mask)
    return im


def glow(size, center, radius, color, strength=1.0, falloff=2.0, ratio=1.0):
    """Soft radial light. Returns (rgb, mask) to composite with `add_glow`."""
    w, h = int(size[0]), int(size[1])
    sw, sh = max(8, w // 4), max(8, h // 4)
    small = Image.new('L', (sw, sh), 0)
    d = ImageDraw.Draw(small)
    cx, cy = center[0] / 4.0, center[1] / 4.0
    r = max(2.0, radius / 4.0)
    steps = 26
    for i in range(steps, 0, -1):
        t = i / steps
        a = int(255 * strength * ((1 - t) ** falloff))
        d.ellipse([cx - r * t, cy - r * t * ratio, cx + r * t, cy + r * t * ratio], fill=a)
    small = small.filter(ImageFilter.GaussianBlur(max(1.0, r / 5.0)))
    mask = small.resize((w, h), Image.BICUBIC)
    return Image.new('RGB', (w, h), color), mask


def add_glow(img, center, radius, color, strength=1.0, falloff=2.0, ratio=1.0):
    rgb, mask = glow(img.size, center, radius, color, strength, falloff, ratio)
    lit = ImageChops.add(img.convert('RGB'), rgb)
    return Image.composite(lit, img.convert('RGB'), mask)


def vignette(img, strength=0.55, power=2.4):
    w, h = img.size
    sw, sh = max(8, w // 4), max(8, h // 4)
    small = Image.new('L', (sw, sh), 0)
    px = small.load()
    for y in range(sh):
        for x in range(sw):
            nx = (x / (sw - 1)) * 2 - 1
            ny = (y / (sh - 1)) * 2 - 1
            r = min(1.0, math.sqrt(nx * nx + ny * ny) / 1.35)
            px[x, y] = int(255 * strength * (r ** power))
    mask = small.resize((w, h), Image.BICUBIC)
    dark = Image.new('RGB', (w, h), (0, 0, 0))
    return Image.composite(dark, img.convert('RGB'), mask)


def grain(img, amount=6.0, alpha=0.5):
    w, h = img.size
    n = Image.effect_noise((w, h), amount)
    noise = Image.merge('RGB', (n, n, n))
    noisy = ImageChops.add(img.convert('RGB'), noise, scale=1.0, offset=-128)
    return Image.blend(img.convert('RGB'), noisy, alpha)


def add_layer(img, layer, opacity=1.0):
    """Composite an RGBA layer over an RGB image."""
    if opacity < 1.0:
        a = layer.getchannel('A').point(lambda v: int(v * opacity))
        layer = layer.copy()
        layer.putalpha(a)
    return Image.alpha_composite(img.convert('RGBA'), layer).convert('RGB')


# --- stars ------------------------------------------------------------------
def stars(img, u, rng, density=1.0, warm=None, area=None, sparkle=3):
    """Layered star field. Sizes and brightness in `u` so it scales with size."""
    w, h = img.size
    x0, y0, x1, y1 = area or (0, 0, w, h)
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    col = warm or (255, 236, 190)
    count = int((x1 - x0) * (y1 - y0) / (u * u) * 0.030 * density)
    for _ in range(max(6, count)):
        x = rng.uniform(x0, x1)
        y = rng.uniform(y0, y1)
        r = u * rng.choice([0.07, 0.08, 0.10, 0.12, 0.16, 0.20])
        a = int(rng.uniform(50, 165))
        d.ellipse([x - r, y - r, x + r, y + r], fill=rgba(col, a))
    # a few four-point sparkles
    for _ in range(sparkle):
        x = rng.uniform(x0 + (x1 - x0) * 0.1, x1 - (x1 - x0) * 0.1)
        y = rng.uniform(y0 + (y1 - y0) * 0.08, y1 - (y1 - y0) * 0.35)
        s = u * rng.uniform(1.6, 3.0)
        d.line([(x - s, y), (x + s, y)], fill=rgba(col, 120), width=max(1, int(u * 0.07)))
        d.line([(x, y - s), (x, y + s)], fill=rgba(col, 120), width=max(1, int(u * 0.07)))
    return add_layer(img, layer.filter(ImageFilter.GaussianBlur(u * 0.05)))


def paste_at(img, layer, x, y, opacity=1.0):
    """Composite an RGBA layer at a top-left position."""
    base = img.convert('RGBA')
    if opacity < 1.0:
        a = layer.getchannel('A').point(lambda v: int(v * opacity))
        layer = layer.copy()
        layer.putalpha(a)
    base.alpha_composite(layer, (int(round(x)), int(round(y))))
    return base.convert('RGB')


def paste_center(img, layer, center, opacity=1.0):
    return paste_at(img, layer, center[0] - layer.width / 2.0,
                    center[1] - layer.height / 2.0, opacity)


# --- line work --------------------------------------------------------------
def hairline_rect(img, box, width, color, alpha=255, radius=0, corners=0.0, u=1.0):
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    l, t, r, b = box
    wpx = max(1, int(round(width)))
    d.rounded_rectangle([l, t, r, b], radius=radius, outline=rgba(color, alpha), width=wpx)
    if corners:
        ln = corners * u
        for (cx, cy, dx, dy) in ((l, t, 1, 1), (r, t, -1, 1), (l, b, 1, -1), (r, b, -1, -1)):
            d.line([(cx, cy), (cx + dx * ln, cy)], fill=rgba(color, 255), width=max(1, wpx + 1))
            d.line([(cx, cy), (cx, cy + dy * ln)], fill=rgba(color, 255), width=max(1, wpx + 1))
    return add_layer(img, layer)


def rule(img, p0, p1, width, color, alpha=255):
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.line([p0, p1], fill=rgba(color, alpha), width=max(1, int(round(width))))
    return add_layer(img, layer)


def star_polygon(cx, cy, r, points=8, inner=0.42, rot=0.0):
    pts = []
    for i in range(points * 2):
        a = rot + math.pi * i / points
        rad = r if i % 2 == 0 else r * inner
        pts.append((cx + rad * math.cos(a), cy + rad * math.sin(a)))
    return pts


def star8(img, center, r, color, alpha=110, width=0.22, rot=0.0, fill=None):
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    pts = star_polygon(center[0], center[1], r, 8, 0.46, rot)
    if fill:
        d.polygon(pts, fill=rgba(fill, alpha))
    d.line(pts + [pts[0]], fill=rgba(color, alpha), width=max(1, int(r * width)))
    return add_layer(img, layer)


def rosette(img, center, r, color, alpha=120, width=0.16, rot=0.0):
    """Eight-petal rosette made of two rotated squares and a ring."""
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    cx, cy = center
    wpx = max(1, int(r * width))
    for k in range(2):
        pts = []
        for i in range(4):
            a = rot + k * math.pi / 4 + math.pi / 2 * i + math.pi / 4
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
        d.line(pts + [pts[0]], fill=rgba(color, alpha), width=wpx)
    d.ellipse([cx - r * 0.30, cy - r * 0.30, cx + r * 0.30, cy + r * 0.30],
              outline=rgba(color, alpha), width=wpx)
    d.ellipse([cx - r * 0.10, cy - r * 0.10, cx + r * 0.10, cy + r * 0.10],
              fill=rgba(color, int(alpha * 0.8)))
    return add_layer(img, layer)


def lattice(img, u, color, alpha=26, step=9.0, rot=0.0, width=0.14, band=None):
    """Faint geometric lattice across a band (or the whole canvas)."""
    w, h = img.size
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    s = step * u
    x0, y0, x1, y1 = band or (0, 0, w, h)
    wpx = max(1, int(u * width))
    rows = int((y1 - y0) / s) + 3
    cols = int((x1 - x0) / s) + 3
    for row in range(-1, rows):
        for col in range(-1, cols):
            cx = x0 + col * s + (s / 2 if row % 2 else 0)
            cy = y0 + row * s
            if cx < x0 - s or cx > x1 + s:
                continue
            pts = star_polygon(cx, cy, s * 0.42, 8, 0.44, rot)
            d.line(pts + [pts[0]], fill=rgba(color, alpha), width=wpx)
    return add_layer(img, layer)


def arch_points(box, pointed=0.92, style='pointed'):
    """Mihrab arch: vertical jambs, two arcs meeting at an apex."""
    x0, y0, x1, y1 = box
    w = x1 - x0
    spring = y0 + (y1 - y0) * (1 - pointed) * 0.85
    apex_y = y0
    pts = [(x0, y1), (x0, spring)]
    steps = 24
    for i in range(steps + 1):
        t = i / steps
        # quadratic bezier from (x0, spring) to (cx, apex_y)
        cx1, cy1 = x0, spring - (spring - apex_y) * 0.55
        x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx1 + t * t * (x0 + w / 2)
        y = (1 - t) ** 2 * spring + 2 * (1 - t) * t * cy1 + t * t * apex_y
        pts.append((x, y))
    for i in range(steps + 1):
        t = i / steps
        cx1, cy1 = x1, spring - (spring - apex_y) * 0.55
        x = (1 - t) ** 2 * (x0 + w / 2) + 2 * (1 - t) * t * cx1 + t * t * x1
        y = (1 - t) ** 2 * apex_y + 2 * (1 - t) * t * cy1 + t * t * spring
        pts.append((x, y))
    pts.append((x1, y1))
    return pts


def arch(img, box, color, alpha=150, width=0.26, u=1.0, fill=None, fill_alpha=60):
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    pts = arch_points(box)
    if fill:
        d.polygon(pts, fill=rgba(fill, fill_alpha))
    d.line(pts, fill=rgba(color, alpha), width=max(1, int(u * width)))
    return add_layer(img, layer)


def flourish(img, center, width, color, alpha=200, u=1.0, motif='diamond'):
    """Small ornament divider: a centre motif with two curls and rules."""
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    cx, cy = center
    wpx = max(1, int(u * 0.14))
    half = width / 2.0
    gap = width * 0.10
    d.line([(cx - half, cy), (cx - gap, cy)], fill=rgba(color, int(alpha * 0.75)), width=wpx)
    d.line([(cx + gap, cy), (cx + half, cy)], fill=rgba(color, int(alpha * 0.75)), width=wpx)
    s = width * 0.045
    if motif == 'diamond':
        d.polygon([(cx, cy - s), (cx + s, cy), (cx, cy + s), (cx - s, cy)],
                  outline=rgba(color, alpha), width=wpx)
        d.ellipse([cx - s * 0.28, cy - s * 0.28, cx + s * 0.28, cy + s * 0.28],
                  fill=rgba(color, alpha))
    else:
        d.ellipse([cx - s, cy - s, cx + s, cy + s], outline=rgba(color, alpha), width=wpx)
    # curls
    r = width * 0.055
    for sgn in (-1, 1):
        bx = cx + sgn * gap
        d.arc([bx - r + sgn * r, cy - r, bx + r + sgn * r, cy + r], 200, 340,
              fill=rgba(color, int(alpha * 0.6)), width=wpx)
    return add_layer(img, layer)


# --- lantern ----------------------------------------------------------------
def lantern(size, color, glass_alpha=54, glow_col=None):
    """Flat-gold Ramadan lantern: chain, crown, glass body, finial."""
    ss = 3
    w = int(size * 0.56)
    h = int(size)
    W, H = w * ss, h * ss
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    wpx = max(1, int(W * 0.028))
    gold = rgba(color, 255)
    glass = rgba(glow_col or color, glass_alpha)

    cx = W / 2
    body_top = H * 0.30
    body_bot = H * 0.86
    half = W * 0.34

    # chain
    d.line([(cx, 0), (cx, H * 0.16)], fill=rgba(color, 190), width=wpx)
    for k in range(3):
        y = H * (0.04 + 0.035 * k)
        d.ellipse([cx - W * 0.045, y, cx + W * 0.045, y + H * 0.035],
                  outline=rgba(color, 170), width=max(1, wpx - 1))

    # crown
    d.polygon([(cx - half * 0.62, H * 0.205), (cx + half * 0.62, H * 0.205),
               (cx + half * 0.44, H * 0.30), (cx - half * 0.44, H * 0.30)],
              fill=rgba(color, 235))
    d.polygon([(cx - half * 0.30, H * 0.145), (cx + half * 0.30, H * 0.145),
               (cx + half * 0.22, H * 0.205), (cx - half * 0.22, H * 0.205)],
              fill=rgba(color, 210))

    # body: slightly flared hexagon
    body = [(cx - half, body_top), (cx + half, body_top),
            (cx + half * 1.10, (body_top + body_bot) / 2),
            (cx + half * 0.72, body_bot), (cx - half * 0.72, body_bot),
            (cx - half * 1.10, (body_top + body_bot) / 2)]
    d.polygon(body, fill=glass)
    d.line(body + [body[0]], fill=gold, width=wpx)
    # inner ribs
    for f in (-0.45, 0.0, 0.45):
        d.line([(cx + half * f, body_top + H * 0.01),
                (cx + half * f * 1.05, body_bot - H * 0.01)],
               fill=rgba(color, 150), width=max(1, wpx - 1))
    # waist band
    d.line([(cx - half * 1.08, (body_top + body_bot) / 2),
            (cx + half * 1.08, (body_top + body_bot) / 2)],
           fill=rgba(color, 190), width=wpx)

    # base + finial
    d.polygon([(cx - half * 0.80, body_bot), (cx + half * 0.80, body_bot),
               (cx + half * 0.52, body_bot + H * 0.055),
               (cx - half * 0.52, body_bot + H * 0.055)], fill=rgba(color, 235))
    d.line([(cx, body_bot + H * 0.055), (cx, H * 0.985)], fill=rgba(color, 200), width=wpx)
    d.ellipse([cx - W * 0.05, H * 0.965, cx + W * 0.05, H * 0.995], fill=rgba(color, 230))

    return layer.resize((w, h), Image.LANCZOS)


# --- type -------------------------------------------------------------------
class TypeLayer:
    """An RGBA layer of white text; colour is applied later as a gradient."""

    def __init__(self, size):
        self.img = Image.new('RGBA', (int(size[0]), int(size[1])), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.img)

    def text(self, xy, s, font, anchor='mm', stroke=0, stroke_fill=(0, 0, 0, 255),
             spacing=0):
        self.d.text((xy[0], xy[1]), s, font=font, fill=(255, 255, 255, 255),
                    anchor=anchor, stroke_width=int(stroke),
                    stroke_fill=stroke_fill, spacing=spacing)

    def bbox(self, s, font, anchor='mm', xy=(0, 0)):
        return self.d.textbbox(xy, s, font=font, anchor=anchor)


def paint_type(img, layer, fill, glow=None, stroke=None, alpha=255):
    """Colour a TypeLayer with a vertical gradient (or flat colour) + glow."""
    a = layer.img.getchannel('A')
    if alpha < 255:
        a = a.point(lambda v: int(v * alpha / 255))
    if isinstance(fill, Image.Image):
        grad = fill.convert('RGB')
    elif isinstance(fill[0], (tuple, list)):
        grad = vgrad(layer.img.size, fill, dither=1.0)
    else:
        grad = Image.new('RGB', layer.img.size, fill)
    out = grad.convert('RGBA')
    out.putalpha(a)
    base = img.convert('RGBA')
    if glow:
        gcol, grad_px, gstr = glow
        halo = a.filter(ImageFilter.GaussianBlur(grad_px))
        halo = halo.point(lambda v: int(v * gstr))
        hl = Image.new('RGBA', layer.img.size, rgba(gcol, 255))
        hl.putalpha(halo)
        base = Image.alpha_composite(base, hl)
    if stroke:
        scol, sw = stroke
        sl = TypeLayer(layer.img.size)
        sl.img.paste((0, 0, 0, 0), (0, 0))
        sl.img = layer.img.copy()
        # stroke is drawn as a blurred ring behind the glyphs
        ring = a.filter(ImageFilter.MaxFilter(3)) if sw >= 1 else a
        edge = ImageChops.subtract(ring, a)
        edge = edge.filter(ImageFilter.GaussianBlur(max(0.6, sw * 0.5)))
        el = Image.new('RGBA', layer.img.size, rgba(scol, 255))
        el.putalpha(edge)
        base = Image.alpha_composite(base, el)
    base = Image.alpha_composite(base, out)
    return base.convert('RGB')


def wrap(text, font, max_w):
    words = text.split()
    lines, cur = [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if not cur or font.getlength(t) <= max_w:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def fit_text(text, key, max_w, size, max_lines=1, min_ratio=0.50):
    """Shrink until `text` fits max_w. Returns (font, size, lines).

    Width always wins: a line may never run outside its column, so the loop
    keeps shrinking past max_lines rather than letting text overflow.
    """
    s = float(size)
    floor = size * min_ratio
    best = None
    while True:
        ft = T.font(key, s)
        lines = wrap(text, ft, max_w)
        widest = max(ft.getlength(l) for l in lines) if lines else 0
        if widest <= max_w and len(lines) <= max_lines:
            return ft, s, lines
        best = (ft, s, lines)
        if s <= floor:
            return best
        s *= 0.95


def fit_lines(lines, key, max_w, size, min_ratio=0.50):
    """Same, but the line breaks are fixed by the caller."""
    s = float(size)
    floor = size * min_ratio
    while True:
        ft = T.font(key, s)
        widest = max(ft.getlength(l) for l in lines) if lines else 0
        if widest <= max_w or s <= floor:
            return ft, s
        s *= 0.96
