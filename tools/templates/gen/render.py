#!/usr/bin/env python3
"""Render the template system.

    python3 gen/render.py --all
    python3 gen/render.py --family night --variant A --canvas post
    python3 gen/render.py --all --seed 51

Writes out/<family>-<variant>-<canvas>.png and out/manifest/<...>.json.
Pillow only.
"""
import argparse
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import assets                 # noqa: E402
import canvases as C          # noqa: E402
import content as CONT        # noqa: E402
import families as F          # noqa: E402
import plan as P              # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
TPL = os.path.dirname(HERE)
OUT = os.path.join(TPL, 'out')


def design_tokens(family, variant, p, style=None):
    """The design DNA of one render, in `u`, for the cross-size drift check."""
    logo = p.get('logo') or {}
    return dict(
        brand_font=(style or {}).get('fonts', {}).get('brand', '?'),
        palette=variant['palette'],
        type=variant['type'],
        ornament=variant['orn'],
        logo_u=round(logo.get('width', 0) / p['u'], 3),
        crescent_u=round(p['art']['crescent']['size'] / p['u'], 3),
        type_u={b['role']: round(b['size'] / p['u'], 3) for b in p['blocks']},
        mode=p['mode'],
    )


def render_one(family, variant_id, canvas_key, outdir=OUT, seed=0, quiet=False):
    cv = C.BY_KEY[canvas_key]
    v = next(x for x in family.variants if x['id'] == variant_id)
    content = CONT.for_group(cv['group'])
    p = P.plan(cv)
    style = family.style(v)
    t0 = time.time()
    img, metrics = family.render(cv, v, content, seed=seed)
    os.makedirs(outdir, exist_ok=True)
    os.makedirs(os.path.join(outdir, 'manifest'), exist_ok=True)
    name = '%s-%s-%s' % (family.key, variant_id, canvas_key)
    path = os.path.join(outdir, name + '.png')
    img.save(path, optimize=True)
    manifest = dict(
        family=family.key, family_ar=family.name_ar, variant=variant_id,
        variant_label=v['label'], canvas=canvas_key, canvas_label=cv['label'],
        group=cv['group'], w=cv['w'], h=cv['h'], mode=cv['mode'],
        seed=seed, tokens=design_tokens(family, v, p, style), blocks=metrics,
        crescent=assets.fingerprint(),
        safe=[round(x, 2) for x in p['safe']],
        seconds=round(time.time() - t0, 2),
    )
    with open(os.path.join(outdir, 'manifest', name + '.json'), 'w') as fh:
        json.dump(manifest, fh, ensure_ascii=False, indent=1)
    if not quiet:
        print('%-34s %4dx%-4d %5.2fs' % (name, cv['w'], cv['h'], manifest['seconds']))
    return path, manifest


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--family', default=None, help='night|lantern|khayamiya|manuscript|geometric')
    ap.add_argument('--variant', default=None, help='A|B|C|D')
    ap.add_argument('--canvas', default=None, help='post|square|story|og|cover_desktop|cover_mobile|thumb|banner')
    ap.add_argument('--all', action='store_true')
    ap.add_argument('--seed', type=int, default=0)
    ap.add_argument('--out', default=OUT)
    a = ap.parse_args(argv)

    fams = [F.BY_KEY[a.family]] if a.family else F.FAMILIES
    if a.family and a.family not in F.BY_KEY:
        ap.error('unknown family %s' % a.family)
    canvases = [a.canvas] if a.canvas else [c['key'] for c in C.CANVASES]
    if a.canvas and a.canvas not in C.BY_KEY:
        ap.error('unknown canvas %s' % a.canvas)

    made = 0
    for fam in fams:
        for v in fam.variants:
            if a.variant and v['id'] != a.variant:
                continue
            if a.variant and not a.all and not a.canvas:
                pass
            for key in canvases:
                render_one(fam, v['id'], key, outdir=a.out, seed=a.seed)
                made += 1
    print('%d renders -> %s' % (made, a.out))


if __name__ == '__main__':
    main()
