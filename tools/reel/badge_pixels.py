# -*- coding: utf-8 -*-
"""كشف العدّاد كبادج ثابت من البكسلات نفسها — مش من scenes.json ولا من drawn_text.json.

قرار Main (٢ يناير ٢٠٢٧، ٧:١٣ م): البادج اللي حمادة رفضه ظاهر في الفيديو نفسه،
فالكشف من الفريمات هو اللي بيمسكه على أي ريل مهما كانت بياناته.

السؤال: **فيه عنصر ثابت فيه تفاصيل، فوق بلوك النص، أكبر من خانته في القالب؟**
- في ريل فوتاج الصورة بتتحرك؛ اللي بيفضل ثابت وله حواف/نص هو طبقة مركّبة فوقها.
- القالب (reel/template-lock.md) بيحدد خانات النص: اللوجو ٦٠–١٤٥، شارة ١٥٠–٢٠٠
  (أقصى ارتفاع ٧٢px = ٣٫٧٥٪ من الطول)، كابشن ٢١٥–٢٦٠.
- شارة القالب نص رفيع جوه خانتها. بادج العدّاد اللي حمادة رفضه كان بلاطة أعرض
  وأطول من خانتها (١١٤px في v7 مقابل ٧٢px للخانة) — وده اللي الفحص بيمسكه.

الاستخدام:
  python3 tools/reel/badge_pixels.py --reel deliveries/<day>/reel.mp4
  python3 tools/reel/badge_pixels.py --reel <mp4> --json
  python3 tools/reel/badge_pixels.py --self-test     # اختبار سالب + موجب

أكواد الخروج: 0 سليم · 1 فيه عيب · 2 الاستخدام غلط.
"""
import json
import os
import subprocess
import sys
import tempfile
from collections import deque

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# خانات القالب (نسبة من طول ١٩٢٠) — reel/template-lock.md
SLOTS = {
    'top': (0.000, 0.045),       # خط الإطار العلوي
    'logo': (0.060, 0.145),      # 130–262
    'badge': (0.150, 0.200),     # 304–376 · أقصى ارتفاع ٧٢px = ٣٫٧٥٪
    'caption': (0.215, 0.260),   # 429–491
    'text': (0.300, 0.660),      # 620–1180
    'link': (0.860, 1.000),      # 1742–1771 + خط الإطار السفلي
    'star': (0.700, 0.780),      # نجمة الزخرفة الوسطى
}
BADGE_MAX_H = 0.042              # ٧٢px + هامش
UPPER_BAND = (0.000, 0.300)      # فوق بلوك النص — هنا ممنوع أي بلاكة زيادة
SKIP_INTRO = 0.20                # مقدمة اللوجو
END_CARD_FROM = 0.62             # بعد كده كارت الختام
STATIC_TOL = 8.0                 # فرق灰度 أقل من كده = البكسل ثابت
STATIC_SHARE = 0.90              # نسبة الفريمات اللي البكسل ثابت فيها
DETAIL_MIN = 10.0                # لازم حواف/نص — اللون السادة مش عنصر
ROW_DENSITY = 0.02            # نسبة عرض الفريم اللي لازم تكون ثابتة في الصف
PLATE_RUN = 0.22              # امتداد أفقي متصل ≥ ٢٢٪ من العرض = بلاطة مش نص
MIN_AREA = 0.004                 # أصغر بلاكة نعتبرها (نسبة من مساحة الفريم)
MAX_AREA = 0.12
MIN_W_SHARE = 0.10
MIN_H_SHARE = 0.015


def static_bands(frames):
    """شرايط أفقية ثابتة فيها تفاصيل، وقياس أطول امتداد أفقي متصل في كل شريط.

    الفكرة: شارة القالب نص — أطول امتداد متصل فيها بعرض كلمة. البلاطة/الشريحة
    (زي بادج العدّاد اللي حمادة رفضه) خلفيتها سادة فامتدادها بياخد عرض الفريم.
    """
    if len(frames) < 4:
        return []
    st = np.stack([np.asarray(f.convert('L'), dtype=np.float32) for f in frames])
    med = np.median(st, axis=0)
    stable = (np.abs(st - med) < STATIC_TOL).mean(axis=0) >= STATIC_SHARE
    gx = np.abs(np.diff(med, axis=1, prepend=med[:, :1]))
    gy = np.abs(np.diff(med, axis=0, prepend=med[:1, :]))
    mask = stable & ((gx + gy) > DETAIL_MIN)
    if not mask.any():
        return []
    h, w = mask.shape
    dens = mask.sum(axis=1) / float(w)
    hot = dens >= ROW_DENSITY
    bands = []
    r = 0
    while r < h:
        if not hot[r]:
            r += 1
            continue
        r0 = r
        while r + 1 < h and (hot[r + 1] or (r + 2 < h and hot[r + 2])):
            r += 1
        r1 = r
        r += 1
        if (r1 - r0 + 1) < MIN_H_SHARE * h:
            continue
        band = mask[r0:r1 + 1]
        solid_band = stable[r0:r1 + 1]
        cols = np.where(band.any(axis=0))[0]
        if len(cols) < 2:
            continue
        x0, x1 = int(cols.min()), int(cols.max()) + 1
        best = 0
        for row in solid_band:
            run = 0
            for v in row:
                run = run + 1 if v else 0
                if run > best:
                    best = run
        bands.append({'box': [x0, int(r0), int(x1 - x0), int(r1 - r0 + 1)],
                      'area': round(float(band.sum()) / (h * w), 4),
                      'h_share': round((r1 - r0 + 1) / float(h), 4),
                      'run_share': round(best / float(w), 3),
                      'cy': round((r0 + r1 + 1) / 2.0 / h, 3)})
    return bands


def allowed(region):
    """مسموح: اللوجو، شارة بارتفاع خانتها، سطر اللينك، النجمة، وبلوك النص (سطور منطوقة)."""
    cy = region['cy']
    if SLOTS['logo'][0] - 0.015 <= cy <= SLOTS['logo'][1] + 0.015:
        return True
    if (SLOTS['badge'][0] - 0.015 <= cy <= SLOTS['badge'][1] + 0.015
            and region['h_share'] <= BADGE_MAX_H):
        return True
    for name in ('top', 'text', 'caption', 'link', 'star'):
        lo, hi = SLOTS[name]
        if lo - 0.015 <= cy <= hi + 0.015:
            return True
    return False


def analyse(frames):
    n = len(frames)
    body = frames[int(n * SKIP_INTRO):max(4, int(n * END_CARD_FROM))]
    regions = static_bands(body)
    stray = [r for r in regions
             if UPPER_BAND[0] <= r['cy'] <= UPPER_BAND[1]
             and not allowed(r) and r['run_share'] >= PLATE_RUN]
    res = {'frames': n, 'body_frames': len(body), 'regions': regions,
           'stray': stray, 'verdict': None, 'reason': None}
    if stray:
        r = max(stray, key=lambda x: x['area'])
        res['verdict'] = 'badge'
        res['reason'] = ('فيه عنصر ثابت فيه نص فوق بلوك الكلام (y≈%.0f%% من الطول، '
                         'ارتفاعه %.1f%% من الفريم، مساحته %.1f%%) وأكبر من خانته في '
                         'القالب — ده بادج مركّب مش جزء من سطر منطوق.'
                         % (r['cy'] * 100, r['h_share'] * 100, r['area'] * 100))
    else:
        res['verdict'] = 'clean'
        res['reason'] = 'مفيش عنصر ثابت فوق بلوك الكلام بره خانات القالب — مفيش بادج.'
    return res


def sample_video(reel, count=12, max_share=0.95, width=1080):
    dur = float(subprocess.run(
        ['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', reel],
        capture_output=True, text=True).stdout.strip())
    frames = []
    tmp = tempfile.mkdtemp(prefix='badgepix-')
    for i in range(count):
        t = dur * max_share * i / max(1, count - 1)
        p = os.path.join(tmp, 'f%02d.png' % i)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '%.3f' % t, '-i', reel,
                        '-frames:v', '1', '-vf', 'scale=%d:-1' % width, p],
                       capture_output=True)
        if os.path.exists(p):
            frames.append(Image.open(p).convert('RGB'))
    return frames, dur


def self_test():
    from PIL import ImageDraw
    ok = bad = 0

    def t(label, cond, extra=''):
        nonlocal ok, bad
        if cond:
            ok += 1
            print('✓ %s' % label)
        else:
            bad += 1
            print('✗ %s %s' % (label, extra))

    W, H = 540, 960

    def moving_frame(i, extra=None):
        a = np.zeros((H, W, 3), np.uint8)
        a[:, :] = (40 + (i * 7) % 60, 60 + (i * 11) % 50, 50 + (i * 5) % 40)
        im = Image.fromarray(a)
        d = ImageDraw.Draw(im)
        d.rectangle([0, 20, W, 34], fill=(200, 180, 120))            # خط الإطار — مسموح
        d.rectangle([240, 70, 300, 130], fill=(30, 90, 70))          # اللوجو — مسموح
        d.text((40, 205), 'نزرع · يوم ٦ من ١٤', fill=(235, 225, 180))  # شارة القالب — مسموح
        d.text((120, 500 + (i % 3) * 40), 'سطر رقم %d' % i, fill=(240, 235, 210))
        if extra:
            extra(d, i)
        return im

    clean = [moving_frame(i, lambda d, i: d.text((150, 420), 'باقي ٣٥ يوم',
                                                 fill=(240, 235, 210)) if 4 <= i <= 7 else None)
             for i in range(12)]
    r1 = analyse(clean)
    t('العدّاد في سطر متغيّر + شارة القالب = سليم', r1['verdict'] == 'clean', r1['reason'])

    def pill(d, i):
        d.rectangle([110, 175, 430, 235], fill=(31, 60, 48))
        d.text((150, 195), 'باقي ٣٥ يوم', fill=(235, 225, 180))
    dirty = [moving_frame(i, pill) for i in range(12)]
    r2 = analyse(dirty)
    t('بلاطة العدّاد فوق خانتها = عيب', r2['verdict'] == 'badge', r2['reason'])
    t('سبب العيب بيقول «بادج»', 'بادج' in (r2['reason'] or ''), r2['reason'])

    plain = [moving_frame(i) for i in range(12)]
    r3 = analyse(plain)
    t('لوجو + شارة + إطار بس = سليم', r3['verdict'] == 'clean', r3['reason'])

    print('%d/%d' % (ok, ok + bad))
    return 0 if bad == 0 else 1


def main(argv):
    args = argv[1:]
    if '--self-test' in args:
        return self_test()
    reel = None
    as_json = '--json' in args
    for i, a in enumerate(args):
        if a == '--reel':
            reel = args[i + 1]
    if not reel:
        print(__doc__)
        return 2
    frames, dur = sample_video(reel)
    if len(frames) < 6:
        print('✗ مش قادر أطلع فريمات من الريل')
        return 2
    res = analyse(frames)
    res['reel'] = reel
    res['duration'] = round(dur, 2)
    if as_json:
        print(json.dumps(res, ensure_ascii=False))
    else:
        print('%s %s' % ('✓' if res['verdict'] == 'clean' else '✗', res['reason']))
        for r in res['regions'][:6]:
            print('   ثابت: y=%.0f%% ارتفاع %.1f%% مساحة %.1f%% %s'
                  % (r['cy'] * 100, r['h_share'] * 100, r['area'] * 100,
                     'مسموح' if allowed(r) else 'مش مسموح'))
    return 0 if res['verdict'] == 'clean' else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))

# ---------------------------------------------------------------- ملاحظات للرن الجاي
#
# المحاولات اللي فشلت على v7 (كلها متقاسة، مش تخمين):
#   ١) مطابقة قوالب للرقم «٣٥» بخطوط الريبو عند عرض ٢٧٠ → أفضل درجة ٠٫٥٩، وكل
#      الفريمات بتدي نفس الدرجة تقريبًا (إيجابيات كاذبة على الصحون).
#   ٢) نفس المطابقة عند ٥٤٠ بكلمة «باقي» → أفضل ٠٫٦٢. عند ١٠٨٠ على قصاصة
#      البلاطة نفسها → أفضل ٠٫٦٥ (Lalezar ٥٠px). يعني خط البلاطة **مش موجود
#      في fonts/**، فالمطابقة بالخط مش هتوصل لعتبة موثوقة.
#   ٣) «بلاطة سادة» (تباين محلي ≈ ٠) → ٦٣٪ من الفريم بيتحسب سادة بسبب ضغط
#      الفيديو، فبتدمج كل حاجة في عنصر واحد.
#   ٤) لون البراند الغامق → البلاطة (٣١،٦٠،٤٨) بتتلقط، بس لون اللوجو قريب
#      منها وبيتلخبط معاه.
#
# اللي بيشتغل: ثابت + فيه حواف (STATIC_TOL/DETAIL_MIN) بيلاقي البلاطة عند
# y≈16% بارتفاع ٥٫٦٪ ومساحة ١٫٤٪. المشكلة إن التجميع (k=6 + dilate×2) بيسحبها
# جوّه عنصر اللوجو الكبير، فبتعدّي كأنها مسموحة.
#
# المحاولة الحالية (٥): تحليل شرايط أفقية — الصف اللي فيه نسبة ثابتة كفاية
# بيكوّن شريط، والقياس الفاصل هو «أطول امتداد أفقي متصل» (بلاطة = امتداد طويل،
# نص = عرض كلمة). الحالة الحالية: الشريط اللي بيتلقط عند y≈16٪ ارتفاعه ١٫٧٪ بس،
# والامتداد مش بيوصل العتبة، فبيلاقي البلاطة وبيعدّيها.
#
# اللي لسه: الشريط بيتقطّع لأن الماسك بيطلب «ثابت + فيه حواف»، وجوّه البلاطة
# سادة (مفيش حواف) فالصفوف بتطلع خفيفة. الحل: حساب كثافة الشريط على `stable`
# لوحده، والحواف تتطلب بس على حدود الشريط مش جوّه.
#
# الخطوة الصح للرن الجاي: من غير dilate خالص، وتجميع بالجوار (≤ ١٢px) بدل
# التمديد، وبعدها قرار على أساس: هل العنصر جوه خانة الشارة وارتفاعه ≤ ٧٢px
# (شارة القالب) ولا لأ. وشارة القالب نفسها مش بلاطة — مفيش ليها خلفية سادة.
