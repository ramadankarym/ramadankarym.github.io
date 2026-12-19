import qrcode, os, base64
from qrcode.constants import ERROR_CORRECT_H
from PIL import Image, ImageDraw, ImageFont

import sys
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(REPO, 'brand')
os.makedirs(OUT, exist_ok=True)

CREAM = (255, 249, 233)
GOLD = (228, 199, 131)
GOLD_D = (196, 162, 90)
INK = (7, 27, 23)          # green, used for the modules

AMIRI = os.path.join(REPO, 'fonts/Amiri/Amiri-Bold.ttf')
TAJ = os.path.join(REPO, 'fonts/Tajawal/Tajawal-Bold.ttf')
LOGO = os.path.join(REPO, '2-logo-full-320.webp')

def qr_matrix(url, size_px):
    q = qrcode.QRCode(error_correction=ERROR_CORRECT_H, border=4, box_size=1)
    q.add_data(url)
    q.make(fit=True)
    m = q.get_matrix()
    n = len(m)
    return m, n

def draw_card(url, label_ar, line_text, fname, S=2400):
    m, n = qr_matrix(url, S)
    img = Image.new('RGB', (S, S), CREAM)
    d = ImageDraw.Draw(img)
    # card border
    d.rounded_rectangle([36, 36, S-36, S-36], radius=64, outline=GOLD, width=10)
    # label (Arabic) top
    f_label = ImageFont.truetype(AMIRI, int(S*0.052))
    tw = d.textbbox((0,0), label_ar, font=f_label)
    d.text(((S-(tw[2]-tw[0]))/2 - tw[0], int(S*0.042)), label_ar, font=f_label, fill=INK)
    # QR area: square, centred, with 4-module quiet zone already in matrix
    top = int(S*0.135); bottom = int(S*0.845)
    qr_px = bottom - top
    mod = qr_px / n
    x0 = (S - qr_px) / 2
    for y in range(n):
        for x in range(n):
            if m[y][x]:
                d.rectangle([x0 + x*mod, top + y*mod, x0 + (x+1)*mod - 0.5, top + (y+1)*mod - 0.5], fill=INK)
    # logo in centre on a cream disc with a gold ring
    logo = Image.open(LOGO).convert('RGBA')
    lsize = int(qr_px * 0.20)
    logo = logo.resize((lsize, lsize), Image.LANCZOS)
    cx, cy = S//2, top + qr_px//2
    pad = int(lsize * 0.16)
    d.ellipse([cx-lsize//2-pad, cy-lsize//2-pad, cx+lsize//2+pad, cy+lsize//2+pad], fill=CREAM, outline=GOLD_D, width=max(4, int(S*0.003)))
    img.paste(logo, (cx-lsize//2, cy-lsize//2), logo)
    # printed line under the QR
    f_line = ImageFont.truetype(TAJ, int(S*0.040))
    tw = d.textbbox((0,0), line_text, font=f_line)
    d.text(((S-(tw[2]-tw[0]))/2 - tw[0], int(S*0.872)), line_text, font=f_line, fill=INK)
    path = os.path.join(OUT, fname)
    img.save(path, 'PNG')
    return path, img

LOGO_B64 = base64.b64encode(open(os.path.join(REPO,'logo-256.webp'),'rb').read()).decode()
def draw_svg(url, label_ar, line_text, fname):
    m, n = qr_matrix(url, 0)
    # QR only, module unit 1, quiet zone included in matrix (border=4)
    parts = []
    for y in range(n):
        for x in range(n):
            if m[y][x]:
                parts.append(f'M{x},{y}h1v1h-1z')
    qr_path = ''.join(parts)
    S = 1200
    qr_px = int(S*0.71); top = int(S*0.135)
    x0 = (S-qr_px)/2
    scale = qr_px/n
    svg = f'''<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 {S} {S}">
  <rect width="{S}" height="{S}" fill="#fff9e9"/>
  <rect x="18" y="18" width="{S-36}" height="{S-36}" rx="32" fill="none" stroke="#e4c783" stroke-width="5"/>
  <text x="{S/2}" y="{S*0.085}" text-anchor="middle" font-family="Amiri, serif" font-size="{int(S*0.052)}" fill="#071b17">{label_ar}</text>
  <g transform="translate({x0},{top}) scale({scale})" fill="#071b17"><path d="{qr_path}"/></g>
  <circle cx="{S/2}" cy="{top+qr_px/2}" r="{qr_px*0.12}" fill="#fff9e9" stroke="#c4a25a" stroke-width="2"/>
  <image x="{S/2-qr_px*0.10}" y="{top+qr_px/2-qr_px*0.10}" width="{qr_px*0.20}" height="{qr_px*0.20}" href="data:image/png;base64,{LOGO_B64}"/>
  <text x="{S/2}" y="{S*0.895}" text-anchor="middle" font-family="Tajawal, sans-serif" font-size="{int(S*0.040)}" fill="#071b17">{line_text}</text>
</svg>'''
    p = os.path.join(OUT, fname)
    open(p, 'w', encoding='utf-8').write(svg)
    return p

def draw_tile(url, fname, S=320):
    """النسخة اللي الفوتر بيستخدمها: الكود لوحده على الخلفية الكريمية، من غير إطار ولا لافتة،
       والـquiet zone بتاعة المصفوفة (٤ موديول) هي اللي بتخلي القارئ يمسكه."""
    m, n = qr_matrix(url, S)
    img = Image.new('RGB', (S, S), CREAM)
    d = ImageDraw.Draw(img)
    mod = S / n
    for y in range(n):
        for x in range(n):
            if m[y][x]:
                d.rectangle([x*mod, y*mod, (x+1)*mod - 0.4, (y+1)*mod - 0.4], fill=INK)
    path = os.path.join(OUT, fname)
    img.save(path, 'PNG', optimize=True)
    return path

SITE = 'https://ramadankarym.github.io/'

jobs = [
    (SITE, 'امسح الكود', 'ramadankarym.github.io', 'qr-site'),
]
for url, label, line, base in jobs:
    p, img = draw_card(url, label, line, base + '-2400.png', 2400)
    print('png', p, img.size)
    sq = img.resize((1080, 1080), Image.LANCZOS)
    sqp = os.path.join(OUT, base + '-1080.png'); sq.save(sqp, 'PNG'); print('png', sqp, sq.size)
    for w in (640, 320):
        wp = os.path.join(OUT, base + '-' + str(w) + '.png')
        img.resize((w, w), Image.LANCZOS).save(wp, 'PNG', optimize=True); print('png', wp)
    svgp = draw_svg(url, label, line, base + '.svg'); print('svg', svgp)
    print('tile', draw_tile(url, base + '-tile-320.png'))
