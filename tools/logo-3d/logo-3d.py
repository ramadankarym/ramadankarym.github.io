#!/usr/bin/env python3
"""logo-3d.py - the 3D treatment used for the Ramadan Kareem logo.

It works on the LIVE asset itself: canvas, scale and framing are never changed,
nothing is resized or re-framed. The lighting (bevel rim, rim shadow, inner
occlusion, top sheen, diagonal sweep) is computed from the file's own alpha
channel, so the drawing (cannon, wheel, star, lettering) stays exactly as drawn.
The alpha channel is written back byte-for-byte.

usage
  python3 logo-3d.py IN OUT [--mask alpha|luminance]
  python3 logo-3d.py --batch REPO_ROOT      # the five site assets, in place

deps: numpy, Pillow, scipy
"""
import argparse, hashlib, os
import numpy as np
from PIL import Image
from scipy.ndimage import binary_fill_holes, gaussian_filter

# ---- settings: the exact numbers the shipped files were made with -------------
CFG = dict(
    blur=3.0,            # sigma of the alpha blur used for the rim gradient (at 1600px)
    hl=2.6,              # rim highlight strength
    sh=1.9,              # rim shadow strength
    hl_tint=(1.0, 0.95, 0.84),   # warm light
    occ_w=14.0,          # sigma of the inner occlusion (at 1600px)
    occ=0.45,            # inner occlusion strength
    sheen=0.16,          # top-light gradient across the emblem
    sw_u=0.52, sw_w=0.19, sw_i=0.16,  # diagonal studio sweep: position / width / strength
    sw_tint=(1.0, 0.95, 0.84),
)
REF = 1600.0             # the size the settings above are tuned at

# the five site assets: name -> lighting mask source
ASSETS = [
    ("2-logo-full-320.webp", "alpha"),
    ("3-logo-full-640.webp", "alpha"),
    ("apple-touch-logo.png", "luminance"),   # opaque: green background, no alpha edge
    ("icon-logo-192.png", "alpha"),
    ("icon-logo-512.png", "alpha"),
]


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0 + 1e-12), 0, 1)
    return t * t * (3 - 2 * t)


def treat(rgb, a, cfg, S):
    """Lighting only. rgb and a are float arrays in 0..1."""
    ab = gaussian_filter(a, cfg["blur"])
    gy, gx = np.gradient(ab)
    mag = np.hypot(gx, gy)
    n = mag / (mag.max() + 1e-9)
    nx, ny = -gx / (mag + 1e-9), -gy / (mag + 1e-9)
    Lx, Ly = -0.62, -0.78                      # light from the upper left
    ndl = nx * Lx + ny * Ly
    lit = np.clip(ndl, 0, 1) ** 1.15
    dark = np.clip(-ndl, 0, 1) ** 1.15
    band = np.clip(n * cfg["hl"] * 3.0, 0, 1) * a

    out = rgb.copy()
    hl = np.clip(band * lit * cfg["hl"], 0, 1)[..., None]
    out = out + (1 - out) * hl * np.array(cfg["hl_tint"], np.float32)
    sh = np.clip(band * dark * cfg["sh"], 0, 0.92)[..., None]
    out = out * (1 - sh)

    inner = gaussian_filter(a, cfg["occ_w"])
    occl = 1 - cfg["occ"] * np.clip(1 - inner / (a + 1e-6), 0, 1) * (a > 0.5)
    out = out * occl[..., None]

    Y, X = np.mgrid[0:S, 0:S].astype(np.float32) / S
    out = out * (1 + cfg["sheen"] * (0.5 - Y))[..., None]
    u = X * 0.72 + Y * 0.36
    sw = np.exp(-((u - cfg["sw_u"]) / cfg["sw_w"]) ** 2)
    out = out + (1 - out) * (sw * cfg["sw_i"] * a)[..., None] * np.array(cfg["sw_tint"], np.float32)

    out = np.clip(out, 0, 1)
    m = smoothstep(0.75, 0.98, a)[..., None]
    return rgb * (1 - m) + out * m


def lighting_mask(rgb, a, mode, scale):
    """alpha for transparent art; luminance for the opaque apple-touch icon."""
    if mode == "alpha":
        return a
    lum = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
    bg = float(np.median(lum[:4, :4]))          # corner = background colour
    m = smoothstep(bg + 0.03, bg + 0.16, lum)
    m = binary_fill_holes(m > 0.5).astype(np.float32)
    return gaussian_filter(m, max(0.6, 1.2 * scale))


def run(src, dst, mode="alpha"):
    im = Image.open(src).convert("RGBA")
    arr = np.asarray(im).astype(np.float32) / 255.0
    rgb, a = arr[:, :, :3], arr[:, :, 3]
    S = im.size[0]
    scale = S / REF
    cfg = dict(CFG)
    cfg["blur"] = max(0.55, CFG["blur"] * scale)      # keep the look identical at every size
    cfg["occ_w"] = max(2.0, CFG["occ_w"] * scale)

    a_light = lighting_mask(rgb, a, mode, scale)
    out = treat(rgb, a_light, cfg, S)
    # only pixels the lighting mask covers change; everything else stays the live pixel
    apply = smoothstep(0.02, 0.35, a_light)[..., None]
    out = rgb + (out - rgb) * apply
    keep = a < 0.004
    out[keep] = rgb[keep]

    res = np.dstack([out * 255.0, a * 255.0]).round().astype(np.uint8)
    img = Image.fromarray(res, "RGBA")
    if dst.lower().endswith(".webp"):
        img.save(dst, quality=95, method=6)     # do NOT quantise: pngquant bands the star pattern
    else:
        img.save(dst, optimize=True)

    got = Image.open(dst).convert("RGBA")
    la, ma = np.asarray(im)[:, :, 3], np.asarray(got)[:, :, 3]
    lr = np.asarray(im)[:, :, :3].astype(np.int16)
    mr = np.asarray(got)[:, :, :3].astype(np.int16)
    d = np.abs(lr - mr)
    sha = hashlib.sha256(open(dst, "rb").read()).hexdigest()[:16]
    print(f"{os.path.basename(dst):24s} {im.size[0]}x{im.size[1]} mask={mode:9s} "
          f"alphaIdentical={np.array_equal(la, ma)} meanAbsRGB={d.mean():.2f} "
          f"p99={np.percentile(d, 99):.1f} sha256:{sha}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src", nargs="?")
    ap.add_argument("dst", nargs="?")
    ap.add_argument("--mask", default="alpha", choices=["alpha", "luminance"])
    ap.add_argument("--batch", metavar="REPO_ROOT")
    args = ap.parse_args()
    if args.batch:
        for name, mode in ASSETS:
            run(os.path.join(args.batch, name), os.path.join(args.batch, name), mode)
    elif args.src and args.dst:
        run(args.src, args.dst, args.mask)
    else:
        ap.error("give IN OUT, or --batch REPO_ROOT")


if __name__ == "__main__":
    main()
