#!/usr/bin/env python3
"""Rasterise the approved crescent SVG into a PNG the generator can read.

The generator itself is Pillow-only, so this runs once (and again only if the
SVG changes) and commits the PNG next to the SVG.

    python3 assets/rasterize_svg.py assets/crescent.svg 448 assets/crescent-448.png

It needs a local Chrome: the SVG is drawn into a canvas at the requested size
and exported as PNG with its alpha channel intact, so the artwork keeps its own
gradient and soft halo exactly as the owner drew it. No fill, no opacity, no
recolouring is applied anywhere.
"""
import base64
import os
import re
import subprocess
import sys


def rasterize(svg_path, size, out_path, chrome='google-chrome'):
    svg = open(svg_path, encoding='utf-8').read()
    # an inline SVG in HTML carries no xmlns; standalone it needs one to parse
    if 'xmlns=' not in svg.split('>', 1)[0]:
        svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"', 1)
    data = base64.b64encode(svg.encode('utf-8')).decode()
    html = """<!doctype html><html><body><script>
const img = new Image();
img.onload = () => {
  const c = document.createElement('canvas');
  c.width = %d; c.height = %d;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0, %d, %d);
  const pre = document.createElement('pre');
  pre.id = 'out';
  pre.textContent = c.toDataURL('image/png').split(',')[1];
  document.body.appendChild(pre);
};
img.src = 'data:image/svg+xml;base64,%s';
</script></body></html>""" % (size, size, size, size, data)
    tmp = os.path.join(os.path.dirname(os.path.abspath(out_path)) or '.', '.rasterize.html')
    with open(tmp, 'w') as fh:
        fh.write(html)
    try:
        res = subprocess.run([chrome, '--headless', '--disable-gpu', '--no-sandbox',
                              '--hide-scrollbars', '--window-size=%d,%d' % (size + 40, size + 40),
                              '--virtual-time-budget=5000', '--dump-dom',
                              'file://' + os.path.abspath(tmp)],
                             capture_output=True, text=True, timeout=180)
    finally:
        os.unlink(tmp)
    m = re.search(r'<pre id="out">([A-Za-z0-9+/=]+)</pre>', res.stdout)
    if not m:
        raise SystemExit('could not rasterise %s\n%s' % (svg_path, res.stderr[-800:]))
    with open(out_path, 'wb') as fh:
        fh.write(base64.b64decode(m.group(1)))
    print('wrote', out_path, size, 'px')


if __name__ == '__main__':
    if len(sys.argv) < 4:
        raise SystemExit(__doc__)
    rasterize(sys.argv[1], int(sys.argv[2]), sys.argv[3])
