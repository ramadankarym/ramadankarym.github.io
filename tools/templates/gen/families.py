"""The design family that ships: ليل (Night).

Each family is a complete look: a ground, an ornament language, a frame and a
type treatment. Inside a family the four axes vary (background, crescent and
ornament, typography, colour), which is where the 60 days of non-repeating
templates come from. Every family draws all eight canvases from the same plan,
so no size drifts from another.
"""
import math
import random

from PIL import Image, ImageDraw, ImageFilter

import assets
import paint
import plan as P
import tokens as T
from compose import Composer


class Base:
    key = ''
    name_ar = ''
    name_en = ''
    blurb = ''
    variants = []

    # -- shared --------------------------------------------------------------
    def palette(self, v):
        return T.PALETTES[v['palette']]

    def style(self, v):
        ts = T.TYPESETS[v['type']]
        return dict(
            pal=self.palette(v),
            fonts=dict(head=ts['head'], counter=ts['counter'], body=ts['body'],
                       eyebrow=ts['eyebrow'], brand=ts['brand']),
            eyebrow=v.get('eyebrow', 'rules'),
            url_rule=v.get('url_rule', True),
            counter_ring=v.get('counter_ring', False),
            outline=v.get('outline', False),
            head_gap=v.get('head_gap', 1.26),
            unit_ratio=v.get('unit_ratio', 0.44),
            brand_ratio=0.80,
            brand_gap=1.15,
        )

    def render(self, cv, v, content, seed=0):
        p = P.plan(cv)
        rng = random.Random(abs(hash((self.key, v['id'], cv['key'], seed))) % (2 ** 31 - 1))
        img = self.background(cv, p, v, rng)
        img = self.ornament(img, cv, p, v, rng)
        comp = Composer(img, p, content, self.style(v), rng)
        img = comp.run()
        img = self.frame(img, cv, p, v)
        return img, comp.metrics

    def background(self, cv, p, v, rng):
        pal = self.palette(v)
        return paint.vgrad((cv['w'], cv['h']),
                           [(0.0, pal['bg_top']), (0.45, pal['bg_mid']), (1.0, pal['bg_bot'])])

    def ornament(self, img, cv, p, v, rng):
        return img

    def frame(self, img, cv, p, v):
        return img

    # -- crescent ------------------------------------------------------------
    def crescent_spec(self, p, v):
        spec = v.get('crescent') or {}
        art = p['art']['crescent']
        size = max(assets.MIN_DISPLAY, art['size'] * spec.get('size', 24) / 24.0)
        cx, cy = art['center']
        rel = spec.get('rel', 'slot')
        L, Tp, R, B = p['safe']
        side = p['mode'] in ('wide', 'cover', 'strip', 'thumb', 'banner')
        if rel == 'topright':
            if side:
                cx, cy = cx + size * 0.24, cy - size * 0.22
            else:
                # inside the safe rect with a margin: at 0.46/0.40 the crescent
                # sat on the hairline frame and its top horn crossed it
                pad = size * 0.10
                cx, cy = R - size * 0.5 - pad, Tp + size * 0.5 + pad
        elif rel == 'top':
            cy = cy - size * 0.12
        elif rel == 'crop':
            if side:
                cy = cy - size * 0.30
            else:
                cx, cy = R + size * 0.34, cy - size * 0.06
        elif rel == 'low':
            cy = cy + size * 0.18
        return size, (cx, cy), spec.get('tilt', 0.0)

    def put_crescent(self, img, p, v, pal, glow_scale=2.2, glow_amt=None):
        size, center, tilt = self.crescent_spec(p, v)
        amt = pal['glow_a'] * 0.28 if glow_amt is None else glow_amt
        img = paint.add_glow(img, center, size * glow_scale, pal['glow'], amt, falloff=2.4)
        layer = assets.crescent(size, tilt)
        return paint.paste_center(img, layer, center, 1.0)


# ===========================================================================
class Night(Base):
    key = 'night'
    name_ar = 'ليل'
    name_en = 'Night'
    blurb = 'سماء خضرا متدرجة، نجوم، وإطار شعرة ذهبي. القمر المعتمد هو البطل.'
    variants = [
        dict(id='A', label='قمر في النص', palette='classic', type='display',
             orn='stars', crescent=dict(rel='slot', size=24), eyebrow='rules',
             note='قمر في الوسط، نجوم خفيفة، عنوان بخط العرض'),
        dict(id='B', label='قمر في الركن', palette='bright', type='modern',
             orn='dense', crescent=dict(rel='topright', size=26, tilt=-12),
             eyebrow='chip', note='نجوم كثيفة، قمر مايل، شيب للتاريخ'),
        dict(id='C', label='حلقات ضوء', palette='soft', type='serif',
             orn='rings', crescent=dict(rel='top', size=21), eyebrow='plain',
             note='حلقات ذهبية رقيقة حوالين القمر، عنوان أميري'),
        dict(id='D', label='قمر خارج الإطار', palette='noir', type='naskh',
             orn='sparkle', crescent=dict(rel='crop', size=30, tilt=-6),
             eyebrow='rules', outline=True,
             note='قمر كبير بيخرج من حد الصفحة، نسخ نضيف'),
    ]

    def background(self, cv, p, v, rng):
        pal = self.palette(v)
        W, H = cv['w'], cv['h']
        img = paint.vgrad((W, H), [(0.0, pal['bg_top']), (0.42, pal['bg_mid']),
                                   (1.0, pal['bg_bot'])])
        cs = p['art']['crescent']
        img = paint.add_glow(img, cs['center'], cs['size'] * 2.2, pal['glow'],
                             pal['glow_a'] * 0.30, falloff=2.8)
        img = paint.add_glow(img, (W * 0.5, -H * 0.05), H * 0.50, pal['glow'],
                             pal['glow_a'] * 0.18, falloff=3.0)
        img = paint.vignette(img, 0.52)
        img = paint.grain(img, 5.0, 0.35)
        return img

    def ornament(self, img, cv, p, v, rng):
        pal = self.palette(v)
        u = p['u']
        orn = v['orn']
        if orn == 'stars':
            img = paint.stars(img, u, rng, 0.75, pal['glow'], sparkle=2)
        elif orn == 'dense':
            img = paint.stars(img, u, rng, 1.8, pal['glow'], sparkle=4)
        elif orn == 'sparkle':
            img = paint.stars(img, u, rng, 0.40, pal['glow'], sparkle=7)
        if orn == 'rings':
            size, (cx, cy), _ = self.crescent_spec(p, v)
            layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
            d = ImageDraw.Draw(layer)
            for k, f in enumerate((0.62, 0.80, 1.02)):
                r = size * f
                d.arc([cx - r, cy - r, cx + r, cy + r], 195, 345,
                      fill=paint.rgba(pal['line'], max(24, pal['line_a'] - k * 12)),
                      width=max(1, int(u * 0.14)))
            img = paint.add_layer(img, layer)
        if orn == 'dense':
            for _ in range(2):
                x = rng.uniform(0.12, 0.88) * cv['w']
                y = rng.uniform(0.10, 0.60) * cv['h']
                img = paint.star8(img, (x, y), u * rng.uniform(2.4, 3.6),
                                  pal['line'], alpha=60, width=0.14)
        return self.put_crescent(img, p, v, pal)

    def frame(self, img, cv, p, v):
        pal = self.palette(v)
        u, W, H = p['u'], cv['w'], cv['h']
        inset = u * 4.2
        box = (inset, inset, W - inset, H - inset)
        img = paint.hairline_rect(img, box, u * 0.16, pal['line'],
                                  pal['line_a'] + 20, corners=3.0, u=u)
        if v['id'] == 'D':
            inset2 = inset + u * 1.4
            img = paint.hairline_rect(img, (inset2, inset2, W - inset2, H - inset2),
                                      u * 0.10, pal['line'], max(20, pal['line_a'] // 2))
        return img


# What ships on main: one family, four variants. The other four families from
# PR #107 stay on the templates/design-system branch.
FAMILIES = [Night()]
BY_KEY = {f.key: f for f in FAMILIES}
