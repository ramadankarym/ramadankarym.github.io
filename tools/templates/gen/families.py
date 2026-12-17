"""The five design families.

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
                cx, cy = R - size * 0.46, Tp + size * 0.40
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


# ===========================================================================
class Lantern(Base):
    key = 'lantern'
    name_ar = 'فانوس'
    name_en = 'Lantern'
    blurb = 'فوانيس معلّقة وإطار محراب، وضوء دافي حواليهم.'
    variants = [
        dict(id='A', label='فانوسين وقوس', palette='classic', type='display',
             orn='pair', crescent=dict(rel='slot', size=19), eyebrow='rules',
             note='فانوسين في الركنين وقوس محراب حوالين الكلام'),
        dict(id='B', label='فانوس واحد', palette='bright', type='modern',
             orn='single', crescent=dict(rel='topright', size=17, tilt=8),
             eyebrow='chip', note='فانوس واحد كبير وقوس مدبب'),
        dict(id='C', label='تلات فوانيس', palette='soft', type='serif',
             orn='triple', crescent=dict(rel='top', size=16), eyebrow='plain',
             note='تلات فوانيس بأطوال مختلفة'),
        dict(id='D', label='قوسين', palette='noir', type='naskh',
             orn='double', crescent=dict(rel='low', size=15), eyebrow='rules',
             outline=True, note='قوسين جوه بعض وفوانيس صغيرة'),
    ]

    def _arch_box(self, p):
        L, Tp, R, B = p['safe']
        cw, ch, cx = p['cw'], p['ch'], p['cx']
        head = P.block(p, 'headline')
        url = P.block(p, 'url')
        mode = p['mode']
        if mode in ('tall', 'portrait', 'square'):
            w = cw * 0.90
            top = (head['anchor'][1] - ch * 0.075)
            bot = (url['anchor'][1] - ch * 0.030)
            return (cx - w / 2, top, cx + w / 2, bot)
        if mode == 'wide':
            w = cw * 0.54
            return (R - w, Tp + ch * 0.16, R, Tp + ch * 0.90)
        if mode == 'cover':
            w = cw * 0.70
            return (L - w * 0.04, Tp + ch * 0.08, L + w, Tp + ch * 0.96)
        if mode == 'thumb':
            w = cw * 0.70
            return (R - w, Tp + ch * 0.24, R, Tp + ch * 0.94)
        return None

    def background(self, cv, p, v, rng):
        pal = self.palette(v)
        W, H = cv['w'], cv['h']
        img = paint.vgrad((W, H), [(0.0, pal['bg_top']), (0.40, pal['bg_mid']),
                                   (1.0, pal['bg_bot'])])
        img = paint.vignette(img, 0.45)
        img = paint.grain(img, 5.0, 0.3)
        return img

    def ornament(self, img, cv, p, v, rng):
        pal = self.palette(v)
        u, W, H = p['u'], cv['w'], cv['h']
        L, Tp, R, B = p['safe']
        box = self._arch_box(p)
        if box:
            img = paint.arch(img, box, pal['line'], pal['line_a'] + 40, 0.30, u,
                             fill=pal['panel'], fill_alpha=70)
            inner = (box[0] + u * 1.5, box[1] + u * 1.5, box[2] - u * 1.5, box[3] - u * 1.5)
            img = paint.arch(img, inner, pal['line'], max(24, pal['line_a'] // 2),
                             0.14, u)
        # lanterns
        orn = v['orn']
        spots = []
        if orn in ('pair', 'double'):
            spots = [(L + p['cw'] * 0.06, Tp - u * 1.0, 26), (R - p['cw'] * 0.06, Tp - u * 1.0, 22)]
        elif orn == 'single':
            spots = [(R - p['cw'] * 0.04, Tp - u * 2.0, 34)]
        elif orn == 'triple':
            spots = [(L + p['cw'] * 0.02, Tp - u * 1.0, 22),
                     (L + p['cw'] * 0.16, Tp - u * 5.0, 16),
                     (R - p['cw'] * 0.02, Tp - u * 1.0, 26)]
        if p['mode'] == 'banner':
            # the brand owns the left, the crescent the right: hang the
            # lanterns in the space between them
            spots = [(L + p['cw'] * 0.40, Tp - u * 1.0, 22),
                     (L + p['cw'] * 0.55, Tp - u * 3.2, 15)]
        elif p['mode'] in ('wide', 'cover', 'strip', 'thumb'):
            # keep the art on the empty side
            spots = [(L + p['cw'] * 0.05, Tp - u * 1.0, 24),
                     (L + p['cw'] * 0.30, Tp - u * 3.0, 17)]
        for (x, y, h_u) in spots:
            hpx = max(40, h_u * u)
            lg = paint.lantern(hpx, pal['gold_mid'], glass_alpha=46, glow_col=pal['glow'])
            img = paint.add_glow(img, (x, y + hpx * 0.58), hpx * 0.95, pal['glow'],
                                 pal['glow_a'] * 0.8, falloff=2.4)
            img = paint.paste_at(img, lg, x - lg.width / 2, y)
        if p['mode'] in ('tall', 'portrait', 'square'):
            # a small arcade along the bottom edge
            n = 7
            w = W / n
            layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
            d = ImageDraw.Draw(layer)
            for i in range(n):
                b = (i * w + w * 0.12, H - u * 7.5, (i + 1) * w - w * 0.12, H - u * 1.2)
                pts = paint.arch_points(b)
                d.line(pts, fill=paint.rgba(pal['line'], max(26, pal['line_a'] - 10)),
                       width=max(1, int(u * 0.13)))
            img = paint.add_layer(img, layer)
        return self.put_crescent(img, p, v, pal, glow_scale=1.9)

    def frame(self, img, cv, p, v):
        pal = self.palette(v)
        u, W, H = p['u'], cv['w'], cv['h']
        inset = u * 3.6
        return paint.hairline_rect(img, (inset, inset, W - inset, H - inset),
                                   u * 0.14, pal['line'], pal['line_a'], corners=2.4, u=u)


# ===========================================================================
class Khayamiya(Base):
    key = 'khayamiya'
    name_ar = 'خيامية'
    name_en = 'Khayamiya'
    blurb = 'تطبيق خيامية: شرايط هندسية على الحدود وميداليات في الأركان.'
    variants = [
        dict(id='A', label='شرايط نجوم', palette='classic', type='display',
             orn='star8', crescent=dict(rel='slot', size=18), eyebrow='chip',
             note='شرايط نجوم تمنية على الحدود وميدالية فوق العنوان'),
        dict(id='B', label='شبكة معينات', palette='bright', type='modern',
             orn='diamond', crescent=dict(rel='top', size=17), eyebrow='chip',
             note='شبكة معينات رقيقة وشرايط أرفع'),
        dict(id='C', label='وردات', palette='soft', type='serif',
             orn='rosette', crescent=dict(rel='slot', size=16), eyebrow='plain',
             note='وردات في الأركان والشرايط'),
        dict(id='D', label='شرايط واسعة', palette='noir', type='naskh',
             orn='wide', crescent=dict(rel='top', size=15), eyebrow='rules',
             note='شرايط عريضة وإطار داخلي ضيق'),
    ]

    def background(self, cv, p, v, rng):
        pal = self.palette(v)
        W, H = cv['w'], cv['h']
        img = paint.vgrad((W, H), [(0.0, pal['bg_top']), (0.5, pal['bg_mid']),
                                   (1.0, pal['bg_bot'])])
        img = paint.lattice(img, p['u'], pal['line'], 12, step=11.0, width=0.12)
        img = paint.vignette(img, 0.40)
        return img

    def ornament(self, img, cv, p, v, rng):
        pal = self.palette(v)
        u, W, H = p['u'], cv['w'], cv['h']
        orn = v['orn']
        band = {'star8': 7.0, 'diamond': 6.2, 'rosette': 6.6, 'wide': 10.0}[orn]
        b = band * u
        step = {'star8': 3.4, 'diamond': 2.8, 'rosette': 3.2, 'wide': 4.0}[orn]
        alpha = 105 if orn != 'wide' else 80
        # the band itself: a darker field, then the appliqué lattice on top
        layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        for box in ((0, 0, W, b), (0, H - b, W, H)):
            d.rectangle(box, fill=paint.rgba(pal['bg_top'], 190))
        sb = b * 0.78
        for box in ((0, 0, sb, H), (W - sb, 0, W, H)):
            d.rectangle(box, fill=paint.rgba(pal['bg_top'], 190))
        img = paint.add_layer(img, layer)
        for (y0, y1) in ((0, b), (H - b, H)):
            img = paint.lattice(img, u, pal['line'], alpha, step=step, width=0.20,
                                band=(0, y0, W, y1))
            for yy in (y0, y1):
                img = paint.rule(img, (0, yy), (W, yy), u * 0.18, pal['line'],
                                 pal['line_a'] + 80)
        for (x0, x1) in ((0, sb), (W - sb, W)):
            img = paint.lattice(img, u, pal['line'], alpha, step=step, width=0.20,
                                band=(x0, b, x1, H - b))
            for xx in (x0, x1):
                img = paint.rule(img, (xx, b), (xx, H - b), u * 0.18, pal['line'],
                                 pal['line_a'] + 80)
        # corner medallions
        r = b * 0.60
        for (x, y) in ((sb / 2, b / 2), (W - sb / 2, b / 2),
                       (sb / 2, H - b / 2), (W - sb / 2, H - b / 2)):
            img = paint.rosette(img, (x, y), r, pal['line'], alpha=200, width=0.16)
        # medallion behind the crescent
        size, center, _ = self.crescent_spec(p, v)
        img = paint.rosette(img, (center[0], center[1] + size * 0.06), size * 0.62,
                            pal['line'], alpha=150, width=0.12)
        return self.put_crescent(img, p, v, pal, glow_scale=1.8)

    def frame(self, img, cv, p, v):
        pal = self.palette(v)
        u, W, H = p['u'], cv['w'], cv['h']
        inset = u * (9.6 if v['orn'] == 'wide' else 7.6)
        img = paint.hairline_rect(img, (inset, inset, W - inset, H - inset),
                                  u * 0.12, pal['line'], pal['line_a'] + 30, radius=u * 1.2)
        return img


# ===========================================================================
class Manuscript(Base):
    key = 'manuscript'
    name_ar = 'مخطوطة'
    name_en = 'Manuscript'
    blurb = 'ورق داكن بحبيبات، عنوان أميري، وزخارف ذهبية رقيقة.'
    variants = [
        dict(id='A', label='زخرفة معينية', palette='classic', type='serif',
             orn='diamond', crescent=dict(rel='slot', size=17), eyebrow='plain',
             note='زخرفة معينية فوق العنوان وتحته'),
        dict(id='B', label='وردة', palette='soft', type='serif',
             orn='rosette', crescent=dict(rel='top', size=15), eyebrow='plain',
             note='وردة في الزخرفة وحبيبات ورق أوضح'),
        dict(id='C', label='خطين', palette='bright', type='display',
             orn='rules', crescent=dict(rel='slot', size=16), eyebrow='rules',
             note='خطين ذهبيين وإطار مزدوج'),
        dict(id='D', label='أركان مزخرفة', palette='noir', type='naskh',
             orn='corner', crescent=dict(rel='low', size=14), eyebrow='plain',
             note='زخارف في الأركان وتدرّج أهدى'),
    ]

    def background(self, cv, p, v, rng):
        pal = self.palette(v)
        W, H = cv['w'], cv['h']
        img = paint.vgrad((W, H), [(0.0, paint.mix(pal['bg_top'], pal['bg_mid'], 0.25)),
                                   (0.5, pal['bg_mid']),
                                   (1.0, paint.mix(pal['bg_bot'], pal['bg_top'], 0.4))])
        # big faint arabesque watermark
        img = paint.star8(img, (W * 0.5, H * 0.42), min(W, H) * 1.05, pal['line'],
                          alpha=4, width=0.03, rot=math.pi / 8)
        img = paint.lattice(img, p['u'], pal['line'], 7, step=7.0, width=0.07,
                            rot=math.pi / 8)
        img = paint.vignette(img, 0.62, power=2.0)
        img = paint.grain(img, 9.0 if v['orn'] == 'rosette' else 6.0, 0.5)
        return img

    def ornament(self, img, cv, p, v, rng):
        pal = self.palette(v)
        u = p['u']
        head = P.block(p, 'headline')
        unit = P.block(p, 'unit') or P.block(p, 'url')
        orn = v['orn']
        size, center, _ = self.crescent_spec(p, v)
        img = self.put_crescent(img, p, v, pal, glow_scale=1.7, glow_amt=pal['glow_a'] * 0.6)
        # divider above the headline (banner has no headline block)
        w = p['cw'] * (0.52 if p['mode'] not in ('wide', 'cover') else 0.42)
        if head:
            x = head['anchor'][0] if p['mode'] in ('wide', 'cover', 'thumb', 'strip') else p['cx']
            y = head['anchor'][1] - u * (9.5 if p['mode'] not in ('strip', 'cover', 'wide') else 6.4)
            if orn in ('diamond', 'rosette', 'corner'):
                img = paint.flourish(img, (x, y), w, pal['line'], 225, u,
                                     motif='diamond' if orn != 'rosette' else 'ring')
        if unit:
            y2 = unit['anchor'][1] + u * (5.0 if p['mode'] not in ('strip',) else 3.0)
            img = paint.flourish(img, (unit['anchor'][0], y2), w * 0.8, pal['line'], 190, u,
                                 motif='diamond')
        if orn == 'corner':
            inset = u * 6.4
            for (cx, cy) in ((inset, inset), (cv['w'] - inset, inset),
                             (inset, cv['h'] - inset), (cv['w'] - inset, cv['h'] - inset)):
                img = paint.rosette(img, (cx, cy), u * 2.2, pal['line'], alpha=110, width=0.16)
        return img

    def frame(self, img, cv, p, v):
        pal = self.palette(v)
        u, W, H = p['u'], cv['w'], cv['h']
        inset = u * 5.0
        img = paint.hairline_rect(img, (inset, inset, W - inset, H - inset),
                                  u * 0.20, pal['line'], pal['line_a'] + 30)
        if v['orn'] in ('rules', 'corner'):
            inset2 = inset + u * 1.1
            img = paint.hairline_rect(img, (inset2, inset2, W - inset2, H - inset2),
                                      u * 0.10, pal['line'], max(24, pal['line_a'] // 2))
        return img


# ===========================================================================
class Geometric(Base):
    key = 'geometric'
    name_ar = 'هندسي'
    name_en = 'Geometric'
    blurb = 'تكوين حديث: قرص ذهبي، أقواس، وأرقام كبيرة جوه حلقة.'
    variants = [
        dict(id='A', label='قرص وحلقة', palette='classic', type='modern',
             orn='disc', crescent=dict(rel='slot', size=22), eyebrow='chip',
             counter_ring=True, note='قرص ذهبي في الركن والرقم جوه حلقة'),
        dict(id='B', label='أقواس', palette='bright', type='modern',
             orn='arcs', crescent=dict(rel='topright', size=20, tilt=10),
             eyebrow='rules', counter_ring=True, note='أقواس متراكزة وقمر مايل'),
        dict(id='C', label='خطوط مايلة', palette='soft', type='display',
             orn='lines', crescent=dict(rel='slot', size=18), eyebrow='plain',
             note='خطوط مايلة رقيقة وتكوين أهدى'),
        dict(id='D', label='شبكة نجوم', palette='noir', type='naskh',
             orn='grid', crescent=dict(rel='top', size=17), eyebrow='rules',
             counter_ring=True, outline=True, note='شبكة نجوم تمنية خفيفة'),
    ]

    def _disc_center(self, p):
        L, Tp, R, B = p['safe']
        if p['mode'] in ('wide', 'cover', 'strip', 'thumb', 'banner'):
            return (p['art']['crescent']['center'])
        return (p['cx'], p['art']['crescent']['center'][1])

    def background(self, cv, p, v, rng):
        pal = self.palette(v)
        W, H = cv['w'], cv['h']
        img = paint.vgrad((W, H), [(0.0, pal['bg_top']), (0.55, pal['bg_mid']),
                                   (1.0, pal['bg_bot'])])
        img = paint.vignette(img, 0.45)
        img = paint.grain(img, 4.0, 0.25)
        return img

    def ornament(self, img, cv, p, v, rng):
        pal = self.palette(v)
        u = p['u']
        cx, cy = self._disc_center(p)
        r = p['art']['crescent']['size'] * 1.15
        orn = v['orn']
        layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        if orn in ('disc', 'grid'):
            d.ellipse([cx - r, cy - r, cx + r, cy + r],
                      fill=paint.rgba(pal['line'], 26))
            for k in (1.0, 1.24, 1.48):
                d.ellipse([cx - r * k, cy - r * k, cx + r * k, cy + r * k],
                          outline=paint.rgba(pal['line'], max(40, pal['line_a'] - 10)),
                          width=max(1, int(u * 0.16)))
            d.arc([cx - r * 1.62, cy - r * 1.62, cx + r * 1.62, cy + r * 1.62],
                  200, 340, fill=paint.rgba(pal['line'], 120), width=max(2, int(u * 0.5)))
        elif orn == 'arcs':
            for k in range(4):
                rr = r * (1.0 + 0.22 * k)
                d.arc([cx - rr, cy - rr, cx + rr, cy + rr], 150 + k * 8, 330 - k * 8,
                      fill=paint.rgba(pal['line'], max(30, pal['line_a'] - k * 10)),
                      width=max(1, int(u * 0.14)))
        elif orn == 'lines':
            step = u * 2.6
            n = int(cv['h'] / step) + 2
            for i in range(n):
                y = i * step
                d.line([(0, y), (cv['w'] * 0.35, y - cv['w'] * 0.18)],
                       fill=paint.rgba(pal['line'], 20), width=max(1, int(u * 0.10)))
        img = paint.add_layer(img, layer)
        if orn == 'grid':
            img = paint.lattice(img, u, pal['line'], 14, step=8.0, width=0.10)
        # a heavy rule under the type column
        if p['mode'] in ('tall', 'portrait', 'square'):
            y = p['safe'][1] + p['ch'] * 0.905
            img = paint.rule(img, (p['cx'] - p['cw'] * 0.30, y),
                             (p['cx'] + p['cw'] * 0.30, y), u * 0.34, pal['line'], 150)
        return self.put_crescent(img, p, v, pal, glow_scale=2.0)

    def frame(self, img, cv, p, v):
        pal = self.palette(v)
        u, W, H = p['u'], cv['w'], cv['h']
        # corner brackets only: modern, not a picture frame
        layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        inset = u * 4.0
        ln = u * 5.0
        wpx = max(1, int(u * 0.22))
        for (x, y, dx, dy) in ((inset, inset, 1, 1), (W - inset, inset, -1, 1),
                               (inset, H - inset, 1, -1), (W - inset, H - inset, -1, -1)):
            d.line([(x, y), (x + dx * ln, y)], fill=paint.rgba(pal['line'], 170), width=wpx)
            d.line([(x, y), (x, y + dy * ln)], fill=paint.rgba(pal['line'], 170), width=wpx)
        return paint.add_layer(img, layer)


FAMILIES = [Night(), Lantern(), Khayamiya(), Manuscript(), Geometric()]
BY_KEY = {f.key: f for f in FAMILIES}
