"""The canonical crescent — the single crescent source for every template.

assets/crescent.svg is the approved artwork (owner's file, its own gradient).
It is rasterised once at 2x by assets/rasterize_svg.py into
assets/crescent-448.png, so the generator itself stays Pillow-only.

Rules from the owner: never add fill or opacity to it, it is specified from
90 px displayed upward, and at 90 px it is exported at 180 px.
"""
import os
from functools import lru_cache

from PIL import Image

import tokens as T

SVG = os.path.join(T.ASSET_DIR, 'crescent.svg')
MASTER = os.path.join(T.ASSET_DIR, 'crescent-448.png')
MIN_DISPLAY = 90


@lru_cache(maxsize=4)
def _master():
    if not os.path.exists(MASTER):
        raise SystemExit(
            'missing %s — rasterise the approved SVG first:\n'
            '  python3 assets/rasterize_svg.py assets/crescent.svg 448 assets/crescent-448.png'
            % MASTER)
    im = Image.open(MASTER).convert('RGBA')
    bbox = im.getchannel('A').getbbox()
    return im.crop(bbox) if bbox else im


def crescent(width, tilt=0.0):
    """The approved crescent at `width` px wide, its own colours untouched."""
    w = int(round(width))
    if w < MIN_DISPLAY:
        raise ValueError('crescent below %dpx: the artwork is specified from %dpx up'
                         % (MIN_DISPLAY, MIN_DISPLAY))
    im = _master()
    if tilt:
        im = im.rotate(tilt, resample=Image.BICUBIC, expand=True)
        bbox = im.getchannel('A').getbbox()
        if bbox:
            im = im.crop(bbox)
    h = max(1, int(round(im.height * w / im.width)))
    return im.resize((w, h), Image.LANCZOS)
