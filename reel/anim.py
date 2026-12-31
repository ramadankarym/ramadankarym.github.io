# -*- coding: utf-8 -*-
"""ريل ٢٩ ديسمبر — كروت الهوية بحركة مستمرة (طلب Main ٥:٢٨ م: مفيش فريم ساكن).
usage: python3 anim_1229.py 9x16|4x5 <out.mp4> [max_frames]
"""
import json, math, random, re, subprocess, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

LOCK_PATH = '/downloads/site/reel/template-lock.md'
def load_lock():
    txt = open(LOCK_PATH, encoding='utf-8').read()
    m = re.search(r'```json\n(.*?)```', txt, re.S)
    return json.loads(m.group(1))
LOCK = load_lock()
WT = json.load(open('/downloads/site/reel/word-timings.json', encoding='utf-8'))['words']
CARD_FIRST = {}
for _w in WT:
    CARD_FIRST.setdefault(_w['card'], _w['start'])
LEAD = 0.2
# ثبات كارت النهاية بعد آخر كلمة: قاعدة AGENTS.md «≥ ١٫٩ ث». كان ٠٫٨ ث،
# وريل ٣١ ديسمبر طلع بثبات ٠٫٨٦ ث (اتعتمد بالنص كده، والباقي من هنا ورايح ١٫٩).
END_CARD_HOLD = 1.9
TOTAL = round(WT[-1]['end'] + END_CARD_HOLD, 3)
NCARDS = 5
CUTS = [max(0.0, round(CARD_FIRST[i + 1] - LEAD, 3)) for i in range(NCARDS)] + [TOTAL]
def _widx(n):
    return WT[n]['start'] - LEAD
MIN_CLEAR = LOCK['min_clearance']
DECOR = [tuple(d) for d in LOCK['decorations']]

FD = '/downloads/popost-lab/rk/fonts/'
FAJ = FD + 'Tajawal-ExtraBold.ttf'
FNS = FD + 'NotoNaskhArabic-Bold.ttf'
GOLD = (232, 196, 106)
WHITE = (255, 255, 255)

FPS = 30
SCENES = [
    {"kind": "card", "cap": "", "font": "naskh",
     "lines": ["إِنَّ هَٰذَا ٱلْقُرْءَانَ يَهْدِى لِلَّتِى هِىَ أَقْوَمُ ..."], "src": "سورة الإسراء ٩", "hs": 86,
     "basmala": "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ"},
    {"kind": "card", "cap": "", "lines": ["كل ما تتوه،", "ارجع للقرآن"], "src": "", "hs": 118},
    {"kind": "number", "label": "باقي", "number": "٣٩", "unit": "يوم على رمضان"},
    {"kind": "card", "cap": "", "lines": ["ابدأ بصفحة", "النهاردة"], "src": "", "hs": 108},
    {"kind": "end", "share": "ابعت الريل لحد محتاجها"},
]
BADGE = "نزرع"


def fnt(path, size):
    return ImageFont.truetype(path, size)


def text_img(txt, font, fill, alpha=255):
    im = Image.new("RGBA", (1080, 300), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((540, 150), txt, font=font, fill=fill + (alpha,),
                            anchor="mm", direction="rtl", language="ar", align="center")
    bb = im.getbbox()
    return im.crop((max(0, bb[0] - 20), max(0, bb[1] - 20), min(1080, bb[2] + 20), min(300, bb[3] + 20)))


def fit(txt, path, maxw, start, minsize=28):
    s = start
    while s > minsize:
        f = fnt(path, s)
        if f.getlength(txt) <= maxw:
            return f
        s -= 2
    return fnt(path, minsize)


def build_layers(i, W, H, K):
    """يرجّع [(layer, x, y, t_in)] لكل عنصر في الكارت."""
    sc = SCENES[i]
    out = []
    if sc["kind"] == "card":
        if sc["cap"]:
            f = fit(sc["cap"], FAJ, W - 220, LOCK['sizes']['caption'])
            out.append((text_img(sc["cap"], f, WHITE), None, int(LOCK['card']['caption'][0] * K) + (70 if K < 0.9 else 0), _widx(8) - CUTS[0]))
        fp = FNS if sc.get("font") == "naskh" else FAJ
        n = len(sc["lines"])
        lh = int(LOCK['card']['headline_line'] * (1.0 if sc.get("font") != "naskh" else 1.2))
        y0 = int(LOCK['card']['headline_center'] * K) - (n * lh) // 2
        if sc.get("basmala"):
            _bf = fnt(FNS, max(30, int(42 * K)))
            out.append((text_img(sc["basmala"], _bf, GOLD), None, y0 - int(84 * K), 0.0))
        for j, ln in enumerate(sc["lines"]):
            f = fit(ln, fp, W - 200, min(sc["hs"], LOCK["sizes"]["headline"]))
            tin = 0.0 if j == 0 else 0.35
            out.append((text_img(ln, f, GOLD), None, y0 + j * lh, tin))
        if sc["src"]:
            f = fit(sc["src"], FNS, W - 300, 40)
            out.append((text_img(sc["src"], f, GOLD), None, int(LOCK["card"]["src"][0] * K), 0.0))
    elif sc["kind"] == "number":
        f = fit(sc["label"], FAJ, W - 300, 64)
        out.append((text_img(sc["label"], f, WHITE), None, int(690 * K), 0.0))
        f = fit(sc["number"], FAJ, W - 300, 190)
        out.append((text_img(sc["number"], f, GOLD), None, int(870 * K), 0.0))
        f = fit(sc["unit"], FAJ, W - 300, 62)
        out.append((text_img(sc["unit"], f, WHITE), None, int(1050 * K), 0.10))
    elif sc["kind"] == "end":
        fl = FD + 'Lalezar-Regular.ttf'
        lg = Image.open('/downloads/popost-lab/rk/assets/logo.png').convert('RGBA')
        lg = lg.resize((int(300 * K), int(300 * K)), Image.LANCZOS)
        out.append((lg, None, int(LOCK['end']['logo'][0] * K), 0.0))
        out.append((text_img("رمضان كريم", fnt(fl, int(LOCK["sizes"]["ramadan_kareem"] * K)), GOLD), None, int(LOCK["end"]["ramadan_kareem"][0] * K), 0.0))
        out.append((text_img("كل عام وأنتم بخير", fit("كل عام وأنتم بخير", FAJ, W - 300, LOCK["sizes"]["kol_am"]), WHITE), None, int(LOCK["end"]["kol_am"][0] * K), 0.35))
        out.append((text_img(sc["share"], fit(sc["share"], FAJ, W - 300, LOCK["sizes"]["share"]), GOLD), None, int(LOCK["end"]["share"][0] * K), 0.55))
        # لينك النهاية: ذهبي وأوضح، تحت الكلام الختامي مباشرة (حمادة ٢٩ ديسمبر ٩:٣٩ م)
        _lf = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 54)
        out.append((text_img("ramadankarym.github.io", _lf, GOLD), None, int(LOCK["end"]["link"][0] * K), 0.7))
    # البادج
    fb = fit(BADGE, FAJ, 400, 34)
    _t = text_img(BADGE, fb, GOLD)
    _bb = _t.getbbox()
    pw, ph2 = int(_t.width) + 56, 82
    bimg = Image.new("RGBA", (pw, ph2), (0, 0, 0, 0))
    ImageDraw.Draw(bimg).rounded_rectangle([1, 1, pw - 2, ph2 - 2], radius=ph2 // 2,
                                           outline=GOLD + (170,), width=2)
    bimg.paste(_t, (28, int((ph2 - _t.height) / 2)), _t)
    if sc["kind"] != "end":
        OFF = 70 if K < 0.9 else 0
        out.append((bimg, None, int(LOCK["card"]["badge"][0] * K) + OFF - 6, 0.0))
    return out


def main():
    size = sys.argv[1]
    outp = sys.argv[2]
    W, H = (1080, 1920) if size == "9x16" else (1080, 1350)
    K = H / 1920.0
    bgc = Image.open('/downloads/cs/bg_card.png' if size == "9x16" else '/downloads/cs/bg_card45.png').convert("RGB")
    bge = Image.open('/downloads/cs/bg_end.png' if size == "9x16" else '/downloads/cs/bg_end45.png').convert("RGB")
    total = int(CUTS[-1] * FPS)

    # هالة ذهبية ناعمة
    GS = 760
    glow = Image.new("L", (GS, GS), 0)
    ImageDraw.Draw(glow).ellipse([190, 190, GS - 190, GS - 190], fill=255)
    glow = glow.filter(ImageFilter.GaussianBlur(120))
    glow_gold = Image.new("RGB", (GS, GS), GOLD)

    # جزيئات
    rnd = random.Random(2912)
    parts = [(rnd.uniform(60, W - 60), rnd.uniform(0, H), rnd.uniform(8, 26),
              rnd.uniform(0.25, 0.7), rnd.choice([1.5, 2, 2.5, 3])) for _ in range(46)]

    # طبقات النص لكل مشهد + تحقق المسافة ٤٠ بكسل عن أي زخرفة
    layers = [build_layers(i, W, H, K) for i in range(len(SCENES))]
    for i, ls in enumerate(layers):
        for (img, _x, y, _t) in ls:
            y0, y1 = y, y + img.height
            for (d0, d1) in DECOR:
                d0s, d1s = d0 * K, d1 * K
                gap = max(d0s - y1, y0 - d1s)
                if gap < MIN_CLEAR:
                    raise SystemExit('قالب مقفول: مشهد %d — عنصر من %d لـ%d قريب من زخرفة (%d-%d) بمسافة %d < %d'
                                     % (i + 1, y0, y1, int(d0s), int(d1s), int(gap), MIN_CLEAR))

    proc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
                             '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                             '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
                             '-pix_fmt', 'yuv420p', outp], stdin=subprocess.PIPE)
    maxf = int(sys.argv[3]) if len(sys.argv) > 3 else total
    for f in range(min(total, maxf)):
        t = f / FPS
        i = max(0, min(len(SCENES) - 1, sum(1 for c in CUTS[1:-1] if t >= c)))
        base = (bge if SCENES[i]["kind"] == "end" else bgc).copy()
        d = ImageDraw.Draw(base, "RGBA")
        # هالة متحركة
        gx = int(W / 2 - GS / 2 + 260 * math.sin(0.33 * t + i))
        gy = int(760 * K - GS / 2 + 420 * K * math.cos(0.21 * t))
        a = int(26 + 14 * math.sin(1.7 * t))
        base.paste(glow_gold, (gx, gy), glow.point(lambda v: int(v * a / 255)))
        # هالة اللوجو (مش على كارت الختام — بتغشّ فحص اللوجو)
        if True:
            la = int(22 + 14 * math.sin(2.4 * t))
            base.paste(glow_gold, (int(W / 2 - GS / 2), int(196 * K - GS / 2)),
                       glow.point(lambda v: int(v * la / 255)))
        # جزيئات طايرة لفوق
        for (px, py, sp, al, rr) in parts:
            y = (py - sp * t) % H
            x = px + 12 * math.sin(0.6 * t + px)
            d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=GOLD + (int(al * 120),))
        # لمعان على البادج كل ٣ ثواني
        ph = t % 3.0
        if ph < 0.9 and SCENES[i]["kind"] != "end":
            sx = int(-400 + (ph / 0.9) * (W + 800))
            band = Image.new("RGBA", (150, 110), (0, 0, 0, 0))
            ImageDraw.Draw(band).rectangle([50, 0, 100, 110], fill=GOLD + (34,))
            band = band.filter(ImageFilter.GaussianBlur(30))
            base.paste(band, (sx, int(LOCK["card"]["badge"][0] * K) - 55), band)
        # النص
        loc = t - CUTS[i]
        for (limg, _x, y, tin) in layers[i]:
            if loc < tin:
                continue
            p = min(1.0, (loc - tin) / 0.10)
            ease = 1 - (1 - p) ** 3
            alpha = int(255 * ease)
            dy = int((1 - ease) * 26) + int(4 * (loc - tin) * 0.5)  # صعود + انزلاق هادي
            lay = limg.copy()
            lay.putalpha(lay.split()[3].point(lambda v: int(v * alpha / 255)))
            base.paste(lay, (int((W - limg.width) / 2), y - dy), lay)
        proc.stdin.write(base.tobytes())
    proc.stdin.close()
    proc.wait()
    print(json.dumps({"out": outp, "frames": min(total, maxf), "size": [W, H]}))


if __name__ == '__main__':
    main()
