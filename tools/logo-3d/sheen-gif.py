#!/usr/bin/env python3
"""sheen-gif.py - preview GIF of the footer metal sweep.

Renders the real CSS from index.html (style#logo-sheen) in headless Chrome,
pauses the animation at 13 points of the 1.4s sweep, and stitches them into a
looping GIF, so the motion can be checked without opening the site.

usage
  python3 sheen-gif.py REPO_ROOT OUT.gif [--logo 2-logo-full-320.webp] [--size 160]

notes
  * the page must be served over http:// - Chrome does not apply CSS `mask`
    to an image over file://, which makes the sheen look like it does nothing.
  * needs google-chrome (or chromium) on PATH, numpy, Pillow.
"""
import argparse, os, re, shutil, socket, subprocess, sys, tempfile, time
import numpy as np
from PIL import Image

DELAYS = [round(0.08 * k, 2) for k in range(13)]   # 0 .. 0.96s of the 1.4s sweep
FPS_MS = 90                                        # 13 * 90ms = 1.17s loop


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


def chrome_bin():
    for name in ("google-chrome", "chromium", "chromium-browser", "chrome"):
        p = shutil.which(name)
        if p:
            return p
    sys.exit("no chrome/chromium on PATH")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("repo")
    ap.add_argument("out")
    ap.add_argument("--logo", default="2-logo-full-320.webp")
    ap.add_argument("--size", type=int, default=160)
    a = ap.parse_args()

    html = open(os.path.join(a.repo, "index.html"), encoding="utf-8").read()
    m = re.search(r'<style id="logo-sheen">.*?</style>', html, re.S)
    if not m:
        sys.exit("index.html has no <style id=logo-sheen> block")
    sheen = m.group(0)

    size, gap, pad = a.size, 16, 16
    cells = "".join(
        f'<div class="cell d{k}"><div class="footer-logo-wrap">'
        f'<img class="footer-logo" src="./{a.logo}" width="{size}" height="{size}" alt="">'
        f'<span class="footer-logo-sheen"></span></div></div>'
        for k in range(len(DELAYS)))
    extra = "".join(
        f'.d{k} .footer-logo-sheen::before{{animation-play-state:paused;'
        f'animation-delay:-{d}s}}' for k, d in enumerate(DELAYS))
    page = (f'<!doctype html><html><head><meta charset="utf-8"><style>'
            f'body{{margin:0;background:#0b2a21;display:flex;gap:{gap}px;padding:{pad}px}}'
            f'.cell{{width:{size}px;height:{size}px}}</style>{sheen}'
            f'<style>{extra}</style></head><body>{cells}</body></html>')

    tmp = "_sheen_frames.html"
    path = os.path.join(a.repo, tmp)
    open(path, "w", encoding="utf-8").write(page)
    port = free_port()
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(port)],
                           cwd=a.repo, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        time.sleep(1.2)
        shot = os.path.join(tempfile.gettempdir(), "sheen_strip.png")
        width = pad * 2 + len(DELAYS) * size + (len(DELAYS) - 1) * gap
        subprocess.run([chrome_bin(), "--headless=new", "--no-sandbox", "--hide-scrollbars",
                        f"--window-size={width},{size + pad * 2}",
                        "--virtual-time-budget=900", f"--screenshot={shot}",
                        f"http://127.0.0.1:{port}/{tmp}"], check=True,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    finally:
        srv.terminate()
        os.remove(path)

    strip = Image.open(shot).convert("RGB")
    frames = []
    for k in range(len(DELAYS)):
        x = pad + k * (size + gap)
        frames.append(strip.crop((x, pad, x + size, pad + size)).resize((240, 240), Image.LANCZOS))
    frames[0].save(a.out, save_all=True, append_images=frames[1:],
                   duration=FPS_MS, loop=0, optimize=True)

    arr = np.asarray(strip).astype(np.float32)
    peaks = []
    for k in range(len(DELAYS)):
        x = pad + k * (size + gap)
        col = arr[pad:pad + size, x:x + size].mean(axis=(0, 2))
        peaks.append(float(col.max() - col.min()))
    print(f"{a.out}  frames={len(frames)}  sweep contrast per frame: "
          f"min={min(peaks):.1f} max={max(peaks):.1f}")


if __name__ == "__main__":
    main()
