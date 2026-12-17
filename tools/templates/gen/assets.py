"""The brand crescent — one artwork, one source, for every template.

The owner picked crescent #3: the hero moon in the site's `v10.js` (MOON_SVG).
That SVG is the single source. This module resolves it in this order:

  1. `brand/assets/crescent/crescent.svg` — the canonical brand asset, once the
     brand work lands it in the repo;
  2. `assets/crescent.svg` — the verbatim copy of the same artwork, produced by
     `assets/sync_from_site.py` from `v10.js`.

It is rasterised once at 2x into `assets/crescent-448.png` by
`assets/rasterize_svg.py`, so the generator itself stays Pillow-only.

Rules from the owner: never add fill or opacity, it is specified from 90 px
displayed upward, and the crescent's own colours and halo are part of it.
"""
import hashlib
import os
from functools import lru_cache

from PIL import Image

import tokens as T

BRAND_SVG = os.path.join(T.ROOT, 'brand', 'assets', 'crescent', 'crescent.svg')
LOCAL_SVG = os.path.join(T.ASSET_DIR, 'crescent.svg')
MASTER = os.path.join(T.ASSET_DIR, 'crescent-448.png')
MIN_DISPLAY = 90


def source():
    """The crescent artwork this build uses."""
    if os.path.exists(BRAND_SVG):
        return BRAND_SVG
    return LOCAL_SVG


def fingerprint():
    """Stable identity of the artwork, for the build guard."""
    p = source()
    h = hashlib.sha256()
    with open(p, 'rb') as fh:
        h.update(fh.read())
    return dict(src=os.path.relpath(p, T.ROOT), sha=h.hexdigest()[:16])


@lru_cache(maxsize=4)
def _master():
    if not os.path.exists(MASTER):
        raise SystemExit(
            'missing %s — rasterise the brand crescent first:\n'
            '  python3 assets/sync_from_site.py\n'
            '  python3 assets/rasterize_svg.py assets/crescent.svg 448 %s'
            % (MASTER, MASTER))
    return Image.open(MASTER).convert('RGBA')


@lru_cache(maxsize=4)
def _ink():
    """Bounding box of the solid crescent (not its halo), in master pixels."""
    a = _master().getchannel('A').point(lambda v: 255 if v > 200 else 0)
    return a.getbbox()


def crescent(width, tilt=0.0):
    """The brand crescent, sized so the solid moon is `width` px wide.

    The artwork's own halo and sparkle travel with it, so the returned image is
    a little larger than `width` and centred on the moon itself.
    """
    w = int(round(width))
    if w < MIN_DISPLAY:
        raise ValueError('crescent below %dpx: the artwork is specified from %dpx up'
                         % (MIN_DISPLAY, MIN_DISPLAY))
    im = _master()
    ink = _ink()
    if not ink:
        return im
    ink_w = max(1, ink[2] - ink[0])
    k = w / float(ink_w)
    size = max(1, int(round(im.width * k)))
    big = im.resize((size, size), Image.LANCZOS)
    if tilt:
        big = big.rotate(tilt, resample=Image.BICUBIC, expand=False)
    # put the moon's own centre at the image centre
    cx = (ink[0] + ink[2]) / 2.0 * k
    cy = (ink[1] + ink[3]) / 2.0 * k
    out = Image.new('RGBA', big.size, (0, 0, 0, 0))
    out.alpha_composite(big, (int(round(size / 2.0 - cx)), int(round(size / 2.0 - cy))))
    return out
