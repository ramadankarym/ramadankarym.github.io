"""Layout planner: turns a canvas + a composition into pixel geometry.

Every measurement is a multiple of `u` (1/100 of the canvas short side), so the
same design keeps the same proportions at all eight sizes. Only the arrangement
changes with aspect ratio, never the design DNA.

The plan is also the manifest: it records each block's role, rect, type size in
`u` and how much the text had to shrink to fit, which `check.py` compares across
sizes to prove no size drifted from another.
"""
import canvases as C
import tokens as T


# Vertical rhythm per mode, as fractions of the safe box height. Each mode also
# declares which content roles it carries: a 9:16 story has room for a call to
# action, a square does not.
RHYTHM = {
    'tall': dict(
        y=dict(logo=0.045, brand=0.125, eyebrow=0.205, crescent=0.300,
               headline=0.440, counter=0.640, unit=0.750, sub=0.812,
               cta=0.872, url=0.952),
        roles=['brand', 'eyebrow', 'headline', 'counter', 'unit', 'sub', 'cta', 'url'],
        headline_lines=2),
    'portrait': dict(
        y=dict(logo=0.055, brand=0.150, crescent=0.272, headline=0.462,
               counter=0.650, unit=0.800, url=0.940),
        roles=['brand', 'headline', 'counter', 'unit', 'url'],
        headline_lines=2),
    'square': dict(
        y=dict(logo=0.060, brand=0.160, crescent=0.290, headline=0.485,
               counter=0.690, unit=0.815, url=0.940),
        roles=['brand', 'headline', 'counter', 'unit', 'url'],
        headline_lines=1),
    'wide': dict(
        y=dict(logo=0.150, brand=0.150, eyebrow=0.310, headline=0.500,
               counter=0.745, url=0.910),
        roles=['brand', 'eyebrow', 'headline', 'counter', 'url'],
        headline_lines=2),
    'cover': dict(
        y=dict(logo=0.190, brand=0.190, headline=0.430, sub=0.590,
               services=0.720, url=0.850),
        roles=['brand', 'headline', 'sub', 'services', 'url'],
        headline_lines=1),
    'strip': dict(
        y=dict(),
        roles=['brand', 'headline', 'counter'],
        headline_lines=1),
    'thumb': dict(
        y=dict(logo=0.165, brand=0.165, eyebrow=0.310, headline=0.500,
               counter=0.820),
        roles=['brand', 'eyebrow', 'headline', 'counter'],
        headline_lines=2),
    'banner': dict(
        y=dict(logo=0.330, brand=0.330, sub=0.600, services=0.790, url=0.790),
        roles=['brand', 'sub', 'services', 'url'],
        headline_lines=1),
}


def plan(cv):
    W, H = cv['w'], cv['h']
    u = C.unit(cv)
    L, Tp, R, B = C.safe_rect(cv)
    cw, ch = R - L, B - Tp
    cx = (L + R) / 2.0
    sc = T.SCALE[cv['mode']]
    mode = cv['mode']
    rh = RHYTHM[mode]
    y = rh['y']

    p = dict(canvas=cv, u=u, safe=(L, Tp, R, B), cx=cx, cy=(Tp + B) / 2.0,
             cw=cw, ch=ch, scale=sc, mode=mode, logo=None, blocks=[], art={},
             roles=rh['roles'])

    def at(key):
        return Tp + y[key] * ch

    def block(role, anchor, align, maxw, size, **kw):
        b = dict(role=role, anchor=anchor, align=align, maxw=maxw, size=size)
        b.update(kw)
        p['blocks'].append(b)
        return b

    if mode in ('tall', 'portrait', 'square'):
        lw = sc['logo'] * u
        p['logo'] = dict(center=(cx, at('logo')), width=lw)
        block('brand', (cx, at('brand')), 'center', cw * 0.86, sc['brand'] * u)
        if 'eyebrow' in rh['roles']:
            block('eyebrow', (cx, at('eyebrow')), 'center', cw * 0.70, sc['eyebrow'] * u)
        block('headline', (cx, at('headline')), 'center', cw * 0.94,
              sc['headline'] * u, max_lines=rh['headline_lines'])
        block('counter', (cx, at('counter')), 'center', cw * 0.90, sc['counter'] * u)
        if 'unit' in rh['roles']:
            block('unit', (cx, at('unit')), 'center', cw * 0.80, sc['unit'] * u)
        if 'sub' in rh['roles']:
            block('sub', (cx, at('sub')), 'center', cw * 0.88, sc['sub'] * u)
        if 'cta' in rh['roles']:
            block('cta', (cx, at('cta')), 'center', cw * 0.80, sc['cta'] * u)
        block('url', (cx, at('url')), 'center', cw * 0.80, sc['url'] * u)
        p['art']['crescent'] = dict(center=(cx, at('crescent')), size=u * 24)
        p['art']['side'] = 'top'

    elif mode == 'wide':
        # RTL: type on the right, art on the left
        lw = sc['logo'] * u
        p['logo'] = dict(center=(R - lw * 0.5, at('logo')), width=lw)
        block('brand', (R - lw * 1.15, at('brand')), 'right', cw * 0.42, sc['brand'] * u)
        block('eyebrow', (R, at('eyebrow')), 'right', cw * 0.44, sc['eyebrow'] * u)
        block('headline', (R, at('headline')), 'right', cw * 0.56,
              sc['headline'] * u, max_lines=rh['headline_lines'])
        block('counter', (R, at('counter')), 'right', cw * 0.56, sc['counter'] * u,
              inline_unit=True)
        block('url', (R, at('url')), 'right', cw * 0.50, sc['url'] * u)
        p['art']['crescent'] = dict(center=(L + cw * 0.24, Tp + ch * 0.50),
                                    size=min(ch * 0.80, cw * 0.38))
        p['art']['side'] = 'left'

    elif mode == 'cover':
        # clear of the profile photo (left) and the bottom strip
        lw = sc['logo'] * u
        p['logo'] = dict(center=(L + lw * 0.5, at('logo')), width=lw)
        block('brand', (L + lw * 1.15, at('brand')), 'left', cw * 0.60, sc['brand'] * u)
        block('headline', (L, at('headline')), 'left', cw * 0.70,
              sc['headline'] * u, max_lines=rh['headline_lines'])
        block('sub', (L, at('sub')), 'left', cw * 0.70, sc['sub'] * u)
        block('services', (L, at('services')), 'left', cw * 0.74, sc['services'] * u)
        block('url', (L, at('url')), 'left', cw * 0.60, sc['url'] * u)
        p['art']['crescent'] = dict(center=(R - cw * 0.15, Tp + ch * 0.44),
                                    size=min(ch * 0.82, cw * 0.30))
        p['art']['side'] = 'right'

    elif mode == 'strip':
        # a 2.6:1 sliver, read right to left: lockup, line, counter, crescent
        lw = sc['logo'] * u
        mid = (Tp + B) / 2.0
        p['logo'] = dict(center=(R - lw * 0.5, mid - ch * 0.17), width=lw)
        block('brand', (R - lw * 1.12, mid - ch * 0.17), 'right', cw * 0.40,
              sc['brand'] * u)
        block('headline', (R, mid + ch * 0.23), 'right', cw * 0.42,
              sc['headline'] * u, max_lines=1)
        block('counter', (L, mid), 'left', cw * 0.26, sc['counter'] * u,
              inline_unit=True)
        p['art']['crescent'] = dict(center=(L + cw * 0.36, mid), size=ch * 0.50)
        p['art']['side'] = 'left'

    elif mode == 'thumb':
        # brand top-left, eyebrow top-right, counter under the brand, headline
        # bottom-right: the duration badge owns the bottom-right corner
        lw = sc['logo'] * u
        p['logo'] = dict(center=(L + lw * 0.5, Tp + ch * 0.16), width=lw)
        block('brand', (L + lw * 1.12, Tp + ch * 0.16), 'left', cw * 0.44,
              sc['brand'] * u)
        block('eyebrow', (R, Tp + ch * 0.16), 'right', cw * 0.44, sc['eyebrow'] * u)
        block('counter', (L, Tp + ch * 0.44), 'left', cw * 0.38, sc['counter'] * u,
              inline_unit=True)
        block('headline', (R, Tp + ch * 0.66), 'right', cw * 0.56,
              sc['headline'] * u, max_lines=2)
        p['art']['crescent'] = dict(center=(L + cw * 0.17, Tp + ch * 0.78),
                                    size=ch * 0.26)
        p['art']['side'] = 'left'

    elif mode == 'banner':
        # everything inside the 1546x423 mobile/TV safe band
        lw = sc['logo'] * u
        bx = cx - cw * 0.42
        p['logo'] = dict(center=(bx + lw * 0.5, Tp + ch * 0.27), width=lw)
        block('brand', (bx + lw * 1.12, Tp + ch * 0.27), 'left', cw * 0.40,
              sc['brand'] * u * 1.35)
        block('sub', (bx, Tp + ch * 0.56), 'left', cw * 0.52, sc['sub'] * u)
        block('services', (bx, Tp + ch * 0.76), 'left', cw * 0.62, sc['services'] * u)
        block('url', (bx, Tp + ch * 0.94), 'left', cw * 0.30, sc['url'] * u)
        p['art']['crescent'] = dict(center=(cx + cw * 0.40, Tp + ch * 0.46),
                                    size=ch * 0.74)
        p['art']['side'] = 'right'

    return p


def block(p, role):
    for b in p['blocks']:
        if b['role'] == role:
            return b
    return None
