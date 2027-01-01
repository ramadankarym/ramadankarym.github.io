# -*- coding: utf-8 -*-
"""فيديو جوّه فيديو — كليب على شاشة موبايل جوّه إطار «رمضان كريم» الأخضر والدهبي.

القالب المقفول: البارامترات في LOCK تحت، والشرح في README.md جنبه.

usage:
  python3 reel/video-in-video/viv.py --clip clip.mp4 --count 36 --out viv.mp4
  python3 reel/video-in-video/viv.py --clip clip.mp4 --count 36 --stills 0,120,239
  python3 reel/video-in-video/viv.py --clip clip.mp4 --count 36 --chunk 0 120 --work /tmp/v2f

ملاحظات ملزمة:
  • مفيش صوت ومفيش نص جوّه المشهد — الصوت والنص بيتحطوا بعد كده.
  • الكليب كامل من غير قص (الزوم ٢.٥٪ حركة كاميرا، مش كروب مقصود).
  • اللوجو واللينك في مكانهم من اللوحة (plate.png) — متتحركش.
"""
import argparse, json, math, os, pickle, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1080, 1920
FPS = 30
GOLD = (232, 196, 106)
GOLD_D = (168, 126, 48)
INK = (9, 16, 13)

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))

# ---------- القفل: كل رقم هنا مقاس من الريل الحقيقي ----------
LOCK = {
    "canvas": [W, H],
    "fps": FPS,
    "logo_box": [470, 116, 610, 264],      # مقاس من ريل ٣٧
    "badge_y": 322,                         # بادج «نزرع»
    "counter_y": 404,                       # بيل العدّاد
    "phone": {"w": 520, "h": 1066, "cx": 540, "cy": 1167, "bezel": 12, "radius": 58},
    "tilt_deg": -2.5,                       # ميل المنظور
    "zoom": 0.025,                          # زوم الكليب على مدى المشهد
    "shine": {"period": 4.0, "cross": 0.70, "alpha": 0.42, "blur": 30},
    "stars": {"period": 5.0, "gain": 0.10, "radius": 190},
    "halo": {"period": 4.0, "base": 0.78, "amp": 0.16, "blur": 72},
    "credit_y": 1812,                       # سطر الحقوق تحت اللينك
    "text_band": [443, 634],                # المساحة الحرة للنص (فوق الموبايل)
}
PH = LOCK["phone"]
PH_W, PH_H, PH_CX, PH_CY, BEZ = PH["w"], PH["h"], PH["cx"], PH["cy"], PH["bezel"]
SCR_W, SCR_H = PH_W - 2 * BEZ, PH_H - 2 * BEZ
TILT = LOCK["tilt_deg"]
ZOOM = LOCK["zoom"]
PAD = 26
TW, TH = PH_W + 2 * PAD, PH_H + 2 * PAD

# سطر الحقوق مش مكتوب في الكود. بيتقرا من `--sources` (ملف JSON فيه مصدر كل
# لقطة ورخصتها)، ولو مفيش مصدر مسجّل **مفيش سطر خالص**.
#
# ١ يناير ٢٠٢٧: كان هنا ثابت `CREDIT = "المصدر: كانفا  ·  إنتاج رمضان كريم"`
# بيترسم على كل ريل من القالب ده. الكريدت اللي بيتكتب بالإيد جوه الكود بيدّعي
# مصدر مش مثبت، وبيسمّي أداة ممنوعة عند حمادة، وبيتكرر كل يوم من غير ما حد ياخد
# باله. الكريدت الصح بيجي من بيانات المصدر، مش من سطر في السكربت.
CREDIT = ""


def credit_line(sources):
    """«المصدر: أ · ب» من قايمة المصادر — أو سلسلة فاضية لو مفيش مصدر مسجّل."""
    names = []
    for item in sources or []:
        if not isinstance(item, dict):
            continue
        src = str(item.get("source") or "").strip()
        if src and src not in names:
            names.append(src)
    if not names:
        return ""
    return "المصدر: " + " · ".join(names)


def ar(n):
    """أرقام هندية — القالب بيكتب العدّاد ٣٦ مش 36."""
    return ''.join('٠١٢٣٤٥٦٧٨٩'[int(c)] for c in str(n))


def fnt(p, s):
    return ImageFont.truetype(p, s)


def txt(t, font, fill, alpha=255):
    im = Image.new('RGBA', (1400, 220), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((700, 110), t, font=font, fill=fill + (alpha,),
                            anchor='mm', direction='rtl', language='ar', align='center')
    bb = im.getbbox()
    return im.crop(bb) if bb else im


def build_static(plate, logo, count, font_badge, font_num):
    bg = Image.open(plate).convert('RGBA')
    lg = Image.open(logo).convert('RGBA')
    x0, y0, x1, y1 = LOCK['logo_box']
    bg.alpha_composite(lg.resize((x1 - x0, y1 - y0), Image.LANCZOS), (x0, y0))
    d = ImageDraw.Draw(bg, 'RGBA')
    t = txt('نزرع', fnt(font_badge, 34), GOLD)
    pw, ph = t.width + 58, 66
    px = (W - pw) // 2
    d.rounded_rectangle([px, LOCK['badge_y'] - ph // 2, px + pw, LOCK['badge_y'] + ph // 2],
                        radius=ph // 2, outline=GOLD + (165,), width=2)
    bg.alpha_composite(t, (px + 29, LOCK['badge_y'] - t.height // 2))
    # الأرقام الهندية بتتشكّل صح في Lalezar، في Tajawal بتطلع مقلوبة — متغيّرش الخط هنا
    t2 = txt('باقي %s يوم' % ar(count), fnt(font_num, 44), GOLD)
    pw2, ph2 = t2.width + 78, 78
    x2 = (W - pw2) // 2
    d.rounded_rectangle([x2, LOCK['counter_y'] - ph2 // 2, x2 + pw2, LOCK['counter_y'] + ph2 // 2],
                        radius=ph2 // 2, fill=(9, 38, 26, 215), outline=GOLD + (200,), width=2)
    bg.alpha_composite(t2, (x2 + 39, LOCK['counter_y'] - t2.height // 2))
    # مفيش مصدر مسجّل = مفيش سطر. كريدت غلط أسوأ من مفيش كريدت.
    if CREDIT:
        t3 = txt(CREDIT, fnt(font_num, 24), (250, 224, 160), alpha=225)
        bg.alpha_composite(t3, ((W - t3.width) // 2, LOCK['credit_y'] - t3.height // 2))
    return bg


def build_masks(sharp_h):
    m = Image.new('L', (SCR_W, SCR_H), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, SCR_W - 1, SCR_H - 1], radius=38, fill=255)
    mask = m.resize((SCR_W // 2, SCR_H // 2)).resize((SCR_W, SCR_H))
    g = Image.new('L', (SCR_W, SCR_H), 0)
    gd = ImageDraw.Draw(g)
    gd.polygon([(0, 0), (int(SCR_W * 0.72), 0), (0, int(SCR_H * 0.60))], fill=30)
    gd.polygon([(SCR_W, SCR_H), (SCR_W - int(SCR_W * 0.5), SCR_H), (SCR_W, SCR_H - int(SCR_H * 0.35))], fill=16)
    return mask, g.filter(ImageFilter.GaussianBlur(44))


def build_shell():
    im = Image.new('RGBA', (PH_W, PH_H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, PH_W - 1, PH_H - 1], radius=PH['radius'], fill=INK + (255,))
    d.rounded_rectangle([-1, -1, PH_W, PH_H], radius=PH['radius'] + 1, outline=GOLD_D + (255,), width=4)
    d.rounded_rectangle([2, 2, PH_W - 3, PH_H - 3], radius=PH['radius'] - 2, outline=(64, 56, 36, 255), width=2)
    for (y, h) in [(214, 54), (296, 96), (410, 96)]:
        d.rounded_rectangle([-7, y, -1, y + h], radius=3, fill=(46, 42, 34, 255))
    d.rounded_rectangle([PH_W, 300, PH_W + 6, 448], radius=3, fill=(46, 42, 34, 255))
    d.rounded_rectangle([PH_W // 2 - 60, BEZ + 14, PH_W // 2 + 60, BEZ + 48], radius=17, fill=(5, 9, 7, 255))
    d.ellipse([PH_W // 2 + 36, BEZ + 24, PH_W // 2 + 48, BEZ + 36], fill=(26, 38, 46, 255))
    t = Image.new('RGBA', (TW, TH), (0, 0, 0, 0))
    t.alpha_composite(im, (PAD, PAD))
    return t


def build_overlays():
    gl = Image.new('L', (W, H), 0)
    ImageDraw.Draw(gl).rounded_rectangle([PH_CX - PH_W // 2 - 46, PH_CY - PH_H // 2 - 46,
                                          PH_CX + PH_W // 2 + 46, PH_CY + PH_H // 2 + 46],
                                         radius=95, fill=100)
    glow = gl.filter(ImageFilter.GaussianBlur(LOCK['halo']['blur']))
    ring = Image.new('L', (W, H), 0)
    rd = ImageDraw.Draw(ring)
    rd.rectangle([18, 18, W - 18, H - 18], fill=255)
    rd.rectangle([74, 74, W - 74, H - 74], fill=0)
    ring = ring.filter(ImageFilter.GaussianBlur(6))
    bw = 1500
    band = Image.new('L', (bw + 600, H), 0)
    g = Image.new('L', (bw, 1), 0)
    for x in range(bw):
        g.putpixel((x, 0), int(255 * math.sin(math.pi * x / (bw - 1)) ** 1.6))
    band.paste(g.resize((bw, H)), (300, 0))
    band = band.filter(ImageFilter.GaussianBlur(LOCK['shine']['blur']))
    yy, xx = np.mgrid[0:H, 0:W]
    stars = []
    r = LOCK['stars']['radius']
    for (cx, cy) in [(96, 96), (984, 96), (96, 1824), (984, 1824)]:
        dd = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / float(r)
        stars.append(np.clip(1 - np.clip(dd, 0, 1), 0, 1) ** 2.2)
    return glow, ring, band, stars


def probe(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-print_format', 'json',
                          '-show_entries', 'format=duration:stream=r_frame_rate,codec_type', path],
                         capture_output=True, text=True, check=True).stdout
    d = json.loads(out)
    v = next(s for s in d['streams'] if s['codec_type'] == 'video')
    num, den = v['r_frame_rate'].split('/')
    return float(d['format']['duration']), float(num) / float(den)


def extract(clip, work, src_nf):
    os.makedirs(work, exist_ok=True)
    small = os.path.join(work, 'b%04d.png')
    full = os.path.join(work, 'f%04d.png')
    if not os.path.exists(os.path.join(work, 'b%04d.png' % src_nf)):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', clip, '-vf', 'scale=124:71:flags=lanczos', small], check=True)
    if not os.path.exists(os.path.join(work, 'f%04d.png' % src_nf)):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', clip, full], check=True)
    cache = os.path.join(work, 'bg.pkl')
    if not os.path.exists(cache):
        out = []
        for k in range(1, src_nf + 1):
            b = Image.open(small % k).convert('RGB').resize((SCR_W, SCR_H), Image.BILINEAR)
            b = b.filter(ImageFilter.GaussianBlur(9))
            out.append(Image.blend(b, Image.new('RGB', b.size, (2, 12, 8)), 0.40))
        pickle.dump(out, open(cache, 'wb'))
    return pickle.load(open(cache, 'rb'))


class Renderer(object):
    def __init__(self, clip, count, plate, logo, work, font_badge, font_num):
        self.dur, self.src_fps = probe(clip)
        self.nf = int(round(self.dur * FPS))
        self.src_nf = int(round(self.dur * self.src_fps))
        self.clip, self.work = clip, work
        self.bgs = extract(clip, work, self.src_nf)
        self.static = build_static(plate, logo, count, font_badge, font_num)
        self.sharp_h = int(round(SCR_W * 768 / 1344))
        self.mask, self.glass = build_masks(self.sharp_h)
        self.shell = build_shell()
        self.glow, self.ring, self.band, self.stars = build_overlays()
        self.warm = Image.new('RGB', (W, H), (255, 186, 110))

    def _sharp(self, i):
        k = max(1, min(self.src_nf, int(round(i * self.src_fps / FPS)) + 1))
        im = Image.open(os.path.join(self.work, 'f%04d.png' % k)).convert('RGB')
        z = 1.0 + ZOOM * (i / float(max(1, self.nf - 1)))
        cw, ch = im.width / z, im.height / z
        x0, y0 = (im.width - cw) / 2.0, (im.height - ch) / 2.0
        im = im.crop((int(round(x0)), int(round(y0)), int(round(x0 + cw)), int(round(y0 + ch))))
        return im.resize((SCR_W, self.sharp_h), Image.LANCZOS), k

    def tile(self, i):
        sc = self.bgs[max(1, min(self.src_nf, int(round(i * self.src_fps / FPS)) + 1)) - 1].copy()
        sh, _ = self._sharp(i)
        sc.paste(sh, (0, (SCR_H - self.sharp_h) // 2))
        d = ImageDraw.Draw(sc)
        d.rectangle([0, SCR_H - 4, int(SCR_W * (i + 1) / self.nf), SCR_H - 1], fill=GOLD)
        t = self.shell.copy()
        t.paste(sc, (PAD + BEZ, PAD + BEZ), self.mask)
        t.paste(Image.new('RGB', (SCR_W, SCR_H), (255, 255, 255)), (PAD + BEZ, PAD + BEZ), self.glass)
        return t

    def frame(self, i):
        t = i / float(FPS)
        im = self.static.copy()
        hp = LOCK['halo']
        pulse = hp['base'] + hp['amp'] * math.sin(2 * math.pi * t / hp['period'])
        im.paste(self.warm, (0, 0), self.glow.point(lambda v: int(min(255, v * pulse))))
        tile = self.tile(i).rotate(TILT, resample=Image.BICUBIC, expand=True)
        tw, th = tile.size
        shadow = tile.split()[3].filter(ImageFilter.GaussianBlur(22)).point(lambda v: int(v * 0.55))
        im.paste((0, 0, 0), (PH_CX - tw // 2 + 12, PH_CY - th // 2 + 22), shadow)
        im.paste(tile, (PH_CX - tw // 2, PH_CY - th // 2), tile)
        sh = LOCK['shine']
        ph = (t % sh['period']) / sh['period']
        if ph < sh['cross']:
            bx = int(-300 + (ph / sh['cross']) * (W + 300))
            band = self.band.crop((bx, 0, bx + W, H))
            m = Image.composite(band, Image.new('L', (W, H), 0), self.ring)
            im.paste((255, 246, 214), (0, 0), m.point(lambda v: int(v * sh['alpha'])))
        st = LOCK['stars']
        a = np.zeros((H, W), dtype=np.float32)
        for k, cm in enumerate(self.stars):
            a += cm * (0.35 + 0.65 * (0.5 + 0.5 * math.sin(2 * math.pi * t / st['period'] + k * 1.7)))
        arr = np.asarray(im).astype(np.float32)
        arr = 255 - (255 - arr) * (1 - np.clip(a, 0, 1)[..., None] * st['gain'])
        out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
        # لازم RGB قبل ما الفريم يتبعت لـffmpeg: البايب معرّف rgb24 (٣ بايت للبكسل).
        # RGBA (٤ بايت) كان بيطلّع فيديو مشوّه.
        return out.convert('RGB') if out.mode != 'RGB' else out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--clip', required=True)
    ap.add_argument('--count', type=int, required=True, help='أيام باقية على رمضان (رقم العدّاد)')
    ap.add_argument('--out', default='viv.mp4')
    ap.add_argument('--plate', default=os.path.join(HERE, 'plate.png'))
    ap.add_argument('--logo', default=os.path.join(REPO, 'brand/assets/logo/master-2048.png'))
    ap.add_argument('--font-badge', default=os.path.join(REPO, 'fonts/Tajawal/Tajawal-ExtraBold.ttf'))
    ap.add_argument('--font-num', default=os.path.join(REPO, 'brand/assets/fonts/Lalezar-Regular.ttf'))
    ap.add_argument('--work', default=None)
    ap.add_argument('--stills', default=None, help='أرقام فريمات للفحص السريع')
    ap.add_argument('--chunk', nargs=2, type=int, default=None)
    ap.add_argument('--sources', default=None,
                    help='ملف JSON فيه مصدر كل لقطة ورخصتها — من غيره مفيش سطر حقوق')
    a = ap.parse_args()

    # سطر الحقوق من بيانات المصدر — ومن غيرها مفيش سطر خالص.
    global CREDIT
    if a.sources:
        with open(a.sources, encoding='utf-8') as fh:
            data = json.load(fh)
        items = data.get('sources') if isinstance(data, dict) else data
        CREDIT = credit_line(items)
        if not CREDIT:
            print('تحذير: ملف المصادر موجود ومفيهوش ولا مصدر — مفيش سطر حقوق', file=sys.stderr)
    else:
        print('تحذير: مفيش --sources — مفيش سطر حقوق على الريل', file=sys.stderr)

    work = a.work or tempfile.mkdtemp(prefix='viv-')
    R = Renderer(a.clip, a.count, a.plate, a.logo, work, a.font_badge, a.font_num)
    if a.stills:
        for k in [int(x) for x in a.stills.split(',')]:
            R.frame(k).save('/tmp/viv_%03d.png' % k)
        print('stills ok')
        return
    if a.chunk:
        d = os.path.join(work, 'out')
        os.makedirs(d, exist_ok=True)
        for i in range(a.chunk[0], a.chunk[1]):
            R.frame(i).save(os.path.join(d, 'f%04d.png' % i))
        print('chunk %d-%d ok -> %s' % (a.chunk[0], a.chunk[1], d))
        return
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
                          '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
                          '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', a.out],
                         stdin=subprocess.PIPE)
    for i in range(R.nf):
        p.stdin.write(R.frame(i).tobytes())
    p.stdin.close()
    p.wait()
    print(json.dumps({'out': a.out, 'frames': R.nf, 'duration': round(R.dur, 3)}, ensure_ascii=False))


if __name__ == '__main__':
    main()
