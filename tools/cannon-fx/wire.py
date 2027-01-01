# -*- coding: utf-8 -*-
"""توصيل مدفع السكرول بكل صفحة فيها لوجو.

القاعدة (حمادة، ١ يناير ٢٠٢٧): كل لوجو في الموقع يضرب المدفع لما يدخل الشاشة
بالسكرول ويقف عليه — مش الفوتر بس. الملف اللي بيشتغل هو `cannon-fx.js` في جذر
الموقع، وكل صفحة فيها لوجو لازم تكون محمّلاه.

الأداة دي هي اللي بتكتب السطر، مرة واحدة، وبطريقة تتكرر بأمان:

    python3 tools/cannon-fx/wire.py          # يوصّل الناقص
    python3 tools/cannon-fx/wire.py --check  # يفحص بس: أي صفحة فيها لوجو ومفيهاش السكربت = FAIL

الفحص ده هو الحارس: لو حد ضاف صفحة جديدة بلوجو ونسي السكربت، preflight بيفشل.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SKIP_DIRS = {'.git', 'node_modules', 'vendor', 'dist', 'build'}
PATTERNS = json.loads((Path(__file__).resolve().parent / 'logo-patterns.json').read_text(encoding='utf-8'))
_SUBS = PATTERNS['img_substrings']
# أي <img> مساره أو srcset بتاعه فيه واحد من الأنماط = لوجو. القايمة واحدة ومشتركة.
LOGO_RE = re.compile(
    r'<img\b[^>]*\b(?:src|srcset)\s*=\s*["\'][^"\']*(?:' + '|'.join(map(re.escape, _SUBS)) + r')',
    re.I)
TAG_RE = re.compile(r'<script\b[^>]*\bsrc\s*=\s*["\'][^"\']*cannon-fx\.js[^"\']*["\']', re.I)
BODY_END = re.compile(r'</body\s*>', re.I)


def pages():
    for p in sorted(ROOT.rglob('*.html')):
        if any(part in SKIP_DIRS for part in p.parts):
            continue
        yield p


def rel_src(page: Path) -> str:
    up = Path(*['..'] * (len(page.relative_to(ROOT).parts) - 1))
    return (up / 'cannon-fx.js').as_posix() if str(up) != '.' else 'cannon-fx.js'


def js_selector() -> str:
    js = (ROOT / 'cannon-fx.js').read_text(encoding='utf-8')
    m = re.search(r"var LOGO = '([^']+)'", js)
    return m.group(1) if m else ''


def main() -> int:
    check = '--check' in sys.argv

    # الحارس على الحارس: نفس الأنماط في الاتنين، وإلا واحد منهم أعمى.
    sel = js_selector()
    missing = [x for x in _SUBS if x not in sel]
    if not sel or missing:
        print(f'cannon-fx: الـJS مش متطابق مع logo-patterns.json — ناقص {missing or "السلكتور كله"}')
        print('cannon-fx wire: FAIL')
        return 1
    wired = missing = 0
    gaps = []
    for page in pages():
        try:
            html = page.read_text(encoding='utf-8')
        except UnicodeDecodeError:
            continue
        if not LOGO_RE.search(html):
            continue
        if TAG_RE.search(html):
            wired += 1
            continue
        missing += 1
        gaps.append(page.relative_to(ROOT).as_posix())
        if check:
            continue
        src = rel_src(page)
        tag = f'<script src="{src}" defer></script>'
        m = BODY_END.search(html)
        if m:
            html = html[:m.start()] + tag + '\n' + html[m.start():]
        else:
            html = html.rstrip() + '\n' + tag + '\n'
        page.write_text(html, encoding='utf-8')

    if check:
        print(f'cannon-fx: صفحات فيها لوجو {wired + missing} · موصّلة {wired} · ناقصة {missing}')
        if missing:
            for g in gaps[:20]:
                print('  ناقص:', g)
            if len(gaps) > 20:
                print(f'  ... و{len(gaps) - 20} غيرهم')
            print('cannon-fx wire: FAIL')
            return 1
        print('cannon-fx wire: PASS')
        return 0

    print(f'cannon-fx: موصّل {wired} · اتوصّل دلوقتي {missing}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
