#!/usr/bin/env python3
"""Pull the brand crescent out of the live site source.

The owner picked crescent #3: the hero moon in `v10.js` (the MOON_SVG block).
This script copies that SVG out of the site file verbatim into
assets/crescent.svg, so the template generator and the site can never drift
apart. If `brand/assets/crescent/crescent.svg` exists in the repo, that file is
the canonical one and the generator uses it directly instead.

    python3 assets/sync_from_site.py            # v10.js -> assets/crescent.svg
"""
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
TPL = os.path.dirname(HERE)
ROOT = os.path.dirname(os.path.dirname(TPL))
SITE_JS = os.path.join(ROOT, 'v10.js')
OUT = os.path.join(HERE, 'crescent.svg')


def main():
    if not os.path.exists(SITE_JS):
        raise SystemExit('no v10.js at %s' % SITE_JS)
    src = open(SITE_JS, encoding='utf-8').read()
    m = re.search(r'const MOON_SVG = `(.*?)`;', src, re.S)
    if not m:
        raise SystemExit('MOON_SVG not found in v10.js')
    svg = m.group(1).strip()
    line = src[:m.start()].count('\n') + 1
    header = ('<!-- Brand crescent #3, copied verbatim from v10.js MOON_SVG '
              '(line %d). Do not redraw or recolour: the site and every template '
              'share this one artwork. -->\n' % line)
    with open(OUT, 'w', encoding='utf-8') as fh:
        fh.write(header + svg + '\n')
    print('wrote %s from v10.js line %d (%d bytes)' % (OUT, line, len(svg)))


if __name__ == '__main__':
    sys.exit(main())
