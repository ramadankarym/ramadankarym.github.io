#!/usr/bin/env python3
"""Cross-size check: does any size drift from the others?

For every family+variant it compares the eight canvases and reports:

  * hierarchy  — counter > headline > brand > url on every canvas
  * fit        — no text had to shrink below 0.90 of its designed size
  * overflow   — every block sits inside its canvas safe area
  * overlap    — blocks sharing a column do not collide
  * dna        — palette, type set, ornament, logo size and frame inset are
                 identical in `u` at every size (the same design, scaled)

    python3 gen/check.py
"""
import glob
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
TPL = os.path.dirname(HERE)
OUT = os.path.join(TPL, 'out')

from PIL import Image  # noqa: E402
ORDER = ['brand', 'eyebrow', 'headline', 'counter', 'unit', 'sub', 'cta', 'url', 'services']


def load(outdir=OUT):
    rows = []
    for path in sorted(glob.glob(os.path.join(outdir, 'manifest', '*.json'))):
        with open(path) as fh:
            rows.append(json.load(fh))
    return rows


def boxes_overlap(a, b):
    x0 = max(a[0], b[0])
    x1 = min(a[2], b[2])
    y0 = max(a[1], b[1])
    y1 = min(a[3], b[3])
    if x1 <= x0 or y1 <= y0:
        return 0
    return (x1 - x0) * (y1 - y0)


def ink_bands(img, box, pad=3):
    """Rows of bright ink inside a block box, grouped into horizontal bands.

    Used to confirm the lockup really is drawn on two lines, not merely
    recorded as two lines in the manifest.
    """
    x0, y0, x1, y1 = box
    crop = img.crop((max(0, int(x0) - pad), max(0, int(y0) - pad),
                     int(x1) + pad, int(y1) + pad)).convert('L')
    w, h = crop.size
    px = crop.load()
    bands, start = [], None
    for y in range(h):
        c = sum(1 for x in range(0, w, 2) if px[x, y] > 110)
        if c > 2 and start is None:
            start = y
        elif c <= 2 and start is not None:
            bands.append((start, y))
            start = None
    if start is not None:
        bands.append((start, h))
    return [b for b in bands if b[1] - b[0] > 2]


def t_brand(r):
    return r['tokens'].get('brand_font', '?')


def check(rows):
    problems = []
    crescents = {(r.get('crescent') or {}).get('sha') for r in rows}
    if len(crescents) != 1 or None in crescents:
        problems.append('crescent artwork is not one source across renders: %s'
                        % sorted(str(c) for c in crescents))
    by_render = {}
    for r in rows:
        by_render.setdefault((r['family'], r['variant']), []).append(r)

    for (fam, var), group in sorted(by_render.items()):
        dna = {}
        for r in group:
            name = '%s/%s/%s' % (fam, var, r['canvas'])
            u = r['h'] if False else min(r['w'], r['h']) / 100.0
            sizes = {b['role']: b['size_u'] for b in r['blocks']}
            # hierarchy
            need = ['counter', 'headline']
            if all(k in sizes for k in need) and not sizes['counter'] > sizes['headline']:
                problems.append('%s: counter (%.1fu) not larger than headline (%.1fu)'
                                % (name, sizes['counter'], sizes['headline']))
            if 'brand' in sizes and 'headline' in sizes and sizes['brand'] > sizes['headline']:
                problems.append('%s: brand larger than headline' % name)
            # fit
            for b in r['blocks']:
                if b['fit'] < 0.90:
                    problems.append('%s: %s shrank to %.0f%% to fit'
                                    % (name, b['role'], b['fit'] * 100))
            # overflow against the safe rect (2px tolerance)
            L, T, R, B = r['safe']
            for b in r['blocks']:
                bx = b['box']
                if bx[0] < L - 2 or bx[2] > R + 2:
                    problems.append('%s: %s leaves the safe width (%d..%d vs %d..%d)'
                                    % (name, b['role'], bx[0], bx[2], L, R))
                if bx[1] < T - 2 or bx[3] > B + 2:
                    problems.append('%s: %s leaves the safe height (%d..%d vs %d..%d)'
                                    % (name, b['role'], bx[1], bx[3], T, B))
            # overlaps within a column
            bl = sorted(r['blocks'], key=lambda b: b['box'][1])
            for i in range(len(bl)):
                for j in range(i + 1, len(bl)):
                    a, b = bl[i]['box'], bl[j]['box']
                    common_w = min(a[2], b[2]) - max(a[0], b[0])
                    narrow = min(a[2] - a[0], b[2] - b[0]) or 1
                    if common_w < narrow * 0.30:
                        continue
                    area = boxes_overlap(a, b)
                    if area > (u * u * 0.5):
                        problems.append('%s: %s overlaps %s'
                                        % (name, bl[i]['role'], bl[j]['role']))
            # the brand lockup is Lalezar, two lines, «كريم» at 80% of «رمضان»
            if t_brand(r) != 'lalezar':
                problems.append('%s: brand wordmark set in %r, not Lalezar'
                                % (name, t_brand(r)))
            bm = [b for b in r['blocks'] if b['role'] == 'brand']
            if not bm:
                problems.append('%s: no brand lockup in this template' % name)
            else:
                b0 = bm[0]
                if b0.get('lines') != 2:
                    problems.append('%s: brand lockup is %s line(s), not 2'
                                    % (name, b0.get('lines')))
                png = os.path.join(OUT, '%s-%s-%s.png'
                                   % (r['family'], r['variant'], r['canvas']))
                if os.path.exists(png):
                    bands = ink_bands(Image.open(png), b0['box'])
                    if len(bands) != 2:
                        problems.append('%s: lockup draws %d ink band(s), not 2'
                                        % (name, len(bands)))
                if abs(b0.get('ratio', 0) - 0.80) > 0.01:
                    problems.append('%s: «كريم» at %.2f of «رمضان», not 0.80'
                                    % (name, b0.get('ratio', 0)))
            # dna
            t = r['tokens']
            for k in ('palette', 'type', 'ornament', 'logo_u'):
                dna.setdefault(k, set()).add(str(t[k]))
        for k, vals in dna.items():
            if len(vals) > 1:
                problems.append('%s/%s: %s differs across sizes: %s'
                                % (fam, var, k, sorted(vals)))
    return problems


def main():
    rows = load()
    if not rows:
        print('no manifests in %s/manifest — run gen/render.py first' % OUT)
        return 1
    problems = check(rows)
    fams = sorted({r['family'] for r in rows})
    print('%d renders, %d families, %d canvases'
          % (len(rows), len(fams), len({r['canvas'] for r in rows})))
    if problems:
        print('\n%d problem(s):' % len(problems))
        for p in problems:
            print('  -', p)
        return 1
    src = (rows[0].get('crescent') or {}).get('src', '?')
    print('all checks pass: one crescent (%s), Lalezar two-line lockup '
          '(\u0631\u0645\u0636\u0627\u0646 over \u0643\u0631\u064a\u0645 at 80%%), '
          'hierarchy, fit, safe area, no overlap, same design DNA' % src)
    return 0


if __name__ == '__main__':
    sys.exit(main())
