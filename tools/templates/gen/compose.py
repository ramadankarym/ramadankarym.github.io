"""Shared block renderer: every family draws the same content roles, so the
same design reads the same at every size.
"""
import os

from PIL import Image, ImageDraw, ImageFilter

import paint
import tokens as T

_LOGO_CACHE = {}


def logo(width):
    w = max(8, int(round(width)))
    if w in _LOGO_CACHE:
        return _LOGO_CACHE[w]
    im = Image.open(T.LOGO).convert('RGBA')
    h = max(8, int(round(im.height * w / im.width)))
    im = im.resize((w, h), Image.LANCZOS)
    _LOGO_CACHE[w] = im
    return im


def block_grad(size, box, stops):
    """A vertical gradient that spans one block, pasted into a full-size canvas."""
    h = size[1]
    t0 = max(0.0, box[1] / h)
    t1 = min(1.0, box[3] / h)
    if t1 - t0 < 1e-3:
        t0, t1 = 0.0, 1.0
    mapped = [(t0 + p * (t1 - t0), c) for p, c in stops]
    mapped = [(0.0, mapped[0][1])] + mapped + [(1.0, mapped[-1][1])]
    return paint.vgrad(size, mapped, dither=1.0)


class Composer:
    def __init__(self, img, p, content, style, rng):
        self.img = img
        self.p = p
        self.content = content
        self.st = style
        self.rng = rng
        self.u = p['u']
        self.metrics = []
        self.safe = p['safe']

    # -- style shortcuts -----------------------------------------------------
    @property
    def pal(self):
        return self.st['pal']

    def grad(self):
        pal = self.pal
        return [(0.0, pal['gold_top']), (0.55, pal['gold_mid']), (1.0, pal['gold_bot'])]

    def f(self, role):
        return self.st['fonts'].get(role, self.st['fonts']['body'])

    # -- text ----------------------------------------------------------------
    def text(self, role, s, fkey, size, anchor, align, maxw, max_lines=1,
             fill=None, alpha=255, glow=None, outline=None, line_gap=1.32,
             shadow=False, record=True, fixed_lines=None):
        if not s:
            return self.img
        if fixed_lines:
            ft, sz = paint.fit_lines(fixed_lines, fkey, maxw, size)
            lines = fixed_lines
        else:
            ft, sz, lines = paint.fit_text(s, fkey, maxw, size, max_lines)
        lh = sz * line_gap
        n = len(lines)
        top = anchor[1] - (n - 1) * lh / 2.0
        lay = paint.TypeLayer(self.img.size)
        if align == 'center':
            a, x = 'mm', anchor[0]
        elif align == 'right':
            a, x = 'rm', anchor[0]
        else:
            a, x = 'lm', anchor[0]
        for i, line in enumerate(lines):
            lay.text((x, top + i * lh), line, ft, anchor=a)

        box = lay.img.getbbox() or (0, 0, 0, 0)
        fill_col = fill if fill is not None else block_grad(self.img.size, box, self.grad())
        if outline:
            ocol, opx = outline
            ol = paint.TypeLayer(self.img.size)
            for i, line in enumerate(lines):
                ol.text((x, top + i * lh), line, ft, anchor=a, stroke=opx)
            self.img = paint.paint_type(self.img, ol, fill=ocol, alpha=alpha)
        if shadow:
            sh = lay.img.getchannel('A').filter(ImageFilter.GaussianBlur(max(1.5, sz * 0.06)))
            sl = Image.new('RGBA', self.img.size, (0, 0, 0, 255))
            sl.putalpha(sh.point(lambda v: int(v * 0.45)))
            self.img = paint.add_layer(self.img, sl)
        self.img = paint.paint_type(self.img, lay, fill=fill_col, glow=glow, alpha=alpha)
        if record:
            self.metrics.append(dict(role=role, box=[int(v) for v in box],
                                     size_u=round(sz / self.u, 2),
                                     planned_u=round(size / self.u, 2),
                                     fit=round(sz / size, 3), lines=n))
        return self.img

    # -- blocks --------------------------------------------------------------
    def b_brand(self, b):
        """The brand lockup: «رمضان» on top, «كريم» under it at 80%, centred.

        Two lines, not one: the ratio and the stack are part of the identity, so
        they are recorded in the manifest and checked on every render.
        """
        size = b['size']
        key = self.f('brand')
        ratio = self.st.get('brand_ratio', 0.80)
        gap = self.st.get('brand_gap', 0.92)
        ax, ay = b['anchor']
        f1 = T.font(key, size)
        f2 = T.font(key, size * ratio)
        lay = paint.TypeLayer(self.img.size)
        lay.text((ax, 0), 'رمضان', f1, anchor='mm')
        lay.text((ax, size * gap), 'كريم', f2, anchor='mm')
        box = lay.img.getbbox() or (0, 0, 0, 0)
        dx = ax - (box[0] + box[2]) / 2.0
        dy = ay - (box[1] + box[3]) / 2.0
        lay = paint.TypeLayer(self.img.size)
        lay.text((ax + dx, dy), 'رمضان', f1, anchor='mm')
        lay.text((ax + dx, size * gap + dy), 'كريم', f2, anchor='mm')
        box = lay.img.getbbox() or (0, 0, 0, 0)
        grad = block_grad(self.img.size, box, self.grad())
        glow = (self.pal['glow'], size * 0.12, 0.16)
        self.img = paint.paint_type(self.img, lay, fill=grad, glow=glow)
        self.metrics.append(dict(role='brand', box=[int(v) for v in box],
                                 size_u=round(size / self.u, 2),
                                 planned_u=round(size / self.u, 2),
                                 fit=1.0, lines=2, ratio=round(size * ratio / size, 3),
                                 line_u=[round(size / self.u, 2),
                                         round(size * ratio / self.u, 2)]))
        return self.img

    def b_eyebrow(self, b):
        s = self.content.get('eyebrow', '')
        size = b['size']
        style = self.st.get('eyebrow', 'rules')
        key = self.f('eyebrow')
        if style == 'chip':
            ft = T.font(key, size)
            tw = ft.getlength(s)
            padx, pady = size * 0.95, size * 0.52
            cx = b['anchor'][0]
            cy = b['anchor'][1]
            box = [cx - tw / 2 - padx, cy - size * 0.5 - pady,
                   cx + tw / 2 + padx, cy + size * 0.5 + pady]
            layer = Image.new('RGBA', self.img.size, (0, 0, 0, 0))
            d = ImageDraw.Draw(layer)
            d.rounded_rectangle(box, radius=(box[3] - box[1]) / 2,
                                fill=paint.rgba(self.pal['panel'], 150),
                                outline=paint.rgba(self.pal['line'], self.pal['line_a'] + 40),
                                width=max(1, int(self.u * 0.18)))
            self.img = paint.add_layer(self.img, layer)
        elif style == 'rules':
            ft = T.font(key, size)
            tw = ft.getlength(s)
            y = b['anchor'][1]
            span = tw / 2 + size * 2.1
            for sgn in (-1, 1):
                x0 = b['anchor'][0] + sgn * (tw / 2 + size * 0.95)
                x1 = b['anchor'][0] + sgn * span
                self.img = paint.rule(self.img, (x0, y), (x1, y), self.u * 0.16,
                                      self.pal['line'], self.pal['line_a'] + 30)
        return self.text('eyebrow', s, key, size, b['anchor'], b['align'], b['maxw'],
                         max_lines=1, fill=self.pal['gold_mid'], alpha=235)

    def b_headline(self, b):
        size = b['size']
        glow = (self.pal['glow'], max(1.0, size * 0.055), 0.22)
        outline = (self.pal['bg_top'], max(1, int(size * 0.035))) if self.st.get('outline') else None
        return self.text('headline', self.content['headline'], self.f('head'), size,
                         b['anchor'], b['align'], b['maxw'], max_lines=b.get('max_lines', 2),
                         glow=glow, outline=outline, line_gap=self.st.get('head_gap', 1.26),
                         fixed_lines=self.content.get('headline_lines'))

    def b_counter_label(self, b):
        s = self.content.get('counter_label', '')
        return self.text('counter_label', s, self.f('body'), b['size'], b['anchor'],
                         b['align'], b['maxw'], max_lines=1,
                         fill=self.pal['text'], alpha=205)

    def b_counter(self, b):
        digits = self.content['counter']
        size = b['size']
        unit = self.content.get('unit', '')
        if b.get('inline_unit') and unit:
            return self._counter_inline(b, digits, unit, size)
        if self.st.get('counter_ring'):
            self._ring(b, digits, size)
        glow = (self.pal['glow'], max(1.0, size * 0.06), 0.24)
        return self.text('counter', digits, self.f('counter'), size, b['anchor'],
                         b['align'], b['maxw'], max_lines=1, glow=glow,
                         outline=(self.pal['bg_top'], max(1, int(size * 0.03)))
                         if self.st.get('outline') else None)

    def _counter_inline(self, b, digits, unit, size):
        fdig = T.font(self.f('counter'), size)
        funit = T.font(self.f('counter'), size * self.st.get('unit_ratio', 0.42))
        dw = fdig.getlength(digits)
        uw = funit.getlength(unit)
        gap = size * 0.22
        total = dw + gap + uw
        if total > b['maxw']:            # never run outside the column
            k = b['maxw'] / total
            size *= k
            fdig = T.font(self.f('counter'), size)
            funit = T.font(self.f('counter'), size * self.st.get('unit_ratio', 0.42))
            dw, uw = fdig.getlength(digits), funit.getlength(unit)
            gap = size * 0.22
            total = dw + gap + uw
        x = b['anchor'][0]
        right = x if b['align'] == 'right' else (x + total if b['align'] == 'left' else x + total / 2)
        left = right - total
        ybase = b['anchor'][1] + size * 0.34
        lay = paint.TypeLayer(self.img.size)
        lay.text((right, ybase), digits, fdig, anchor='rs')
        lay.text((left, ybase), unit, funit, anchor='ls')
        box = lay.img.getbbox() or (0, 0, 0, 0)
        fill = block_grad(self.img.size, box, self.grad())
        glow = (self.pal['glow'], max(1.0, size * 0.06), 0.24)
        self.img = paint.paint_type(self.img, lay, fill=fill, glow=glow)
        self.metrics.append(dict(role='counter', box=[int(v) for v in box],
                                 size_u=round(size / self.u, 2),
                                 planned_u=round(size / self.u, 2), fit=1.0, lines=1))
        return self.img

    def _ring(self, b, digits, size):
        ft = T.font(self.f('counter'), size)
        tw = ft.getlength(digits)
        r = max(tw, size) * 0.78
        cx, cy = b['anchor'][0], b['anchor'][1]
        layer = Image.new('RGBA', self.img.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        d.ellipse([cx - r, cy - r, cx + r, cy + r],
                  outline=paint.rgba(self.pal['line'], self.pal['line_a'] + 30),
                  width=max(1, int(self.u * 0.20)))
        d.ellipse([cx - r * 1.10, cy - r * 1.10, cx + r * 1.10, cy + r * 1.10],
                  outline=paint.rgba(self.pal['line'], max(20, self.pal['line_a'] // 2)),
                  width=max(1, int(self.u * 0.10)))
        self.img = paint.add_layer(self.img, layer)

    def b_unit(self, b):
        s = self.content.get('unit', '')
        return self.text('unit', s, self.f('body'), b['size'], b['anchor'], b['align'],
                         b['maxw'], max_lines=1, fill=self.pal['gold_mid'], alpha=240)

    def b_sub(self, b):
        s = self.content.get('sub', '')
        return self.text('sub', s, self.f('body'), b['size'], b['anchor'], b['align'],
                         b['maxw'], max_lines=1, fill=self.pal['text'], alpha=215)

    def b_cta(self, b):
        s = self.content.get('cta', '')
        if not s:
            return self.img
        size = b['size']
        ft = T.font(self.f('body'), size)
        tw = ft.getlength(s)
        padx, pady = size * 1.15, size * 0.62
        cx, cy = b['anchor'][0], b['anchor'][1]
        box = [cx - tw / 2 - padx, cy - size * 0.5 - pady,
               cx + tw / 2 + padx, cy + size * 0.5 + pady]
        layer = Image.new('RGBA', self.img.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        d.rounded_rectangle(box, radius=(box[3] - box[1]) / 2,
                            fill=paint.rgba(self.pal['panel'], 120),
                            outline=paint.rgba(self.pal['line'], self.pal['line_a'] + 60),
                            width=max(1, int(self.u * 0.22)))
        self.img = paint.add_layer(self.img, layer)
        return self.text('cta', s, self.f('body'), size, b['anchor'], 'center',
                         b['maxw'], max_lines=1, fill=self.pal['gold_mid'], alpha=245)

    def b_services(self, b):
        items = self.content.get('services') or []
        if not items:
            return self.img
        s = '  ·  '.join(items)
        return self.text('services', s, self.f('body'), b['size'], b['anchor'],
                         b['align'], b['maxw'], max_lines=1,
                         fill=self.pal['gold_mid'], alpha=210)

    def b_url(self, b):
        s = self.content.get('url', '')
        size = b['size']
        ft = T.font(self.f('body'), size)
        tw = ft.getlength(s)
        y = b['anchor'][1]
        if self.st.get('url_rule', True):
            if b['align'] == 'center':
                x0, x1 = b['anchor'][0] - tw * 0.75, b['anchor'][0] + tw * 0.75
            elif b['align'] == 'right':
                x0, x1 = b['anchor'][0] - tw * 1.5, b['anchor'][0]
            else:
                x0, x1 = b['anchor'][0], b['anchor'][0] + tw * 1.5
            self.img = paint.rule(self.img, (x0, y - size * 1.35), (x1, y - size * 1.35),
                                  self.u * 0.14, self.pal['line'], self.pal['line_a'])
        return self.text('url', s, self.f('body'), size, b['anchor'], b['align'],
                         b['maxw'], max_lines=1, fill=self.pal['gold_mid'], alpha=225)

    def b_credit(self, b):
        s = self.content.get('credit', '')
        return self.text('credit', s, self.f('body'), b['size'], b['anchor'], b['align'],
                         b['maxw'], max_lines=1, fill=self.pal['mute'], alpha=190)

    # -- run -----------------------------------------------------------------
    def run(self):
        spec = self.p.get('logo')
        if spec:
            lg = logo(spec['width'])
            x = spec['center'][0] - lg.width / 2.0
            y = spec['center'][1] - lg.height / 2.0
            self.img = paint.paste_at(self.img, lg, x, y)
        for b in self.p['blocks']:
            fn = getattr(self, 'b_' + b['role'], None)
            if fn:
                self.img = fn(b)
        return self.img
