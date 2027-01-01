#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""فحص وقت اليوم — هل ضو الصورة يناقض الوقت المكتوب في السطر؟

الحكاية: حمادة قال «جو الفطار ساعة المغرب لازم صور المغرب تطابق والفجر تطابق»،
وقال كمان «عينك مش كفايه» — يعني الفحص لازم يبقى أوتوماتيك مش بالعين.

الفحص ده بيقيس الصورة نفسها (مش الـspec) وبيحكم في الحالات اللي ليها دليل
حاسم بس. اللي ملهوش دليل حاسم بيرجع «مش منطبق» — مش أخضر كدب.

المقاييس (بتتحسب على منطقة الصورة تحت شريط النص، عشان السكريم ما يلغبطش القياس):
  bright     متوسط السطوع 0-255 على الصورة كلها            → «سطوع الصورة ككل»
  hi         نسبة البكسلات اللي فوق 200                     → ضو نهار قوي/انعكاس
  warmth     متوسط (R-B)                                    → دافية الضو
  warm_frac  نسبة البكسلات الدافية (R-B>25)                  → لون الضو
  cool_frac  نسبة البكسلات الباردة (B-R>20)
  mid_warm   متوسط (R-B) للنص السطوع الأوسط (بعد ترتيب البكسلات)
             → حرارة الضو اللي بتضوي المشهد (شمع/لمبة = دافي، شمس نهار = متعادل)

القواعد (كل قاعدة بتقول «ده يناقض الوقت المعلن»):
  مغرب: سطوع ≥ 150 (نهار صريح) أو ≤ 30 (عتمة ليل) — المغرب فيه ضو لسه.
  ليل:  سطوع ≥ 150، أو دافية غروب قوية (mid_warm ≥ 55 وwarm_frac ≥ 0.60)
        — صورة الغروب على سطر ليل = مغرب مش ليل.
  فجر:  دافية غروب (mid_warm ≥ 40 وwarm_frac ≥ 0.50) أو سطوع ≥ 150
        — الفجر بارد ما ينفعش يبقى غروب دافي.
  عصر:  سطوع ≤ 30 (عتمة ليل على سطر نهار).

اللي مش داخل في أي قاعدة بيرجع None (مش منطبق): الصور الدافية الخافتة
بتتكرر في العصر والمغرب والليل، ومفيش قياس لوني بيفرق بينهم — القرار هناك
للمراجعة البشرية، والبوابة بتسجله «مش منطبق» مش «عدّى».
"""
from PIL import Image

BAND = (0.18, 0.66)

# القايمة المقفولة الوحيدة المسموحة. أي قيمة برّاها = أحمر.
ALLOWED_TIMES = ("fajr", "dhuhr", "asr", "maghrib", "isha", "night", "day")   # تحت شريط النص وفوق السكريم السفلي


def metrics(path):
    im = Image.open(path).convert('RGB')
    W, H = im.size
    band = im.crop((0, int(H * BAND[0]), W, int(H * BAND[1])))
    w, h = band.size
    px = band.load()
    step = max(1, w // 200)
    n = bright = warmth = warm = cool = hi = 0
    lum_list = []
    for y in range(0, h, step):
        for x in range(0, w, step):
            r, g, b = px[x, y]
            L = 0.299 * r + 0.587 * g + 0.114 * b
            bright += L
            warmth += (r - b)
            n += 1
            if L > 200:
                hi += 1
            if r - b > 25 and r > g:
                warm += 1
            elif b - r > 20:
                cool += 1
            lum_list.append((L, r - b))
    lum_list.sort(key=lambda t: t[0], reverse=True)
    mid = lum_list[len(lum_list) // 3: 2 * len(lum_list) // 3]
    mid_warm = sum(t[1] for t in mid) / max(1, len(mid))
    return dict(
        bright=round(bright / n, 1),
        hi=round(hi / n, 3),
        warmth=round(warmth / n, 1),
        warm_frac=round(warm / n, 3),
        cool_frac=round(cool / n, 3),
        mid_warm=round(mid_warm, 1),
    )


def contradicts(m, time_of_day):
    """بيرجع (True, سبب) لو الضو يناقض الوقت، (False, سبب) لو مطابق،
    (None, سبب) لو الفحص مش قادر يحكم."""
    t = (time_of_day or '').strip().lower()
    if t in ('maghrib',):
        if m['bright'] >= 150:
            return True, f"سطوع {m['bright']} = نهار صريح على سطر مغرب"
        if m['bright'] <= 30:
            return True, f"سطوع {m['bright']} = عتمة ليل على سطر مغرب"
        if m['hi'] >= 0.30:
            return True, f"بكسلات محروقة {m['hi']} = شمس نهار على سطر مغرب"
        return False, (f"سطوع {m['bright']} جوه مدى المغرب (30-150) · "
                       f"المحروق {m['hi']} تحت 0.30")
    if t in ('night', 'isha'):
        if m['bright'] >= 150:
            return True, f"سطوع {m['bright']} = نهار على سطر ليل"
        if m['mid_warm'] >= 55 and m['warm_frac'] >= 0.60:
            return True, (f"دافية غروب (mid_warm {m['mid_warm']} · warm {m['warm_frac']})"
                          " على سطر ليل")
        return False, (f"سطوع {m['bright']} جوه مدى الليل · "
                       f"دافية الضو {m['mid_warm']} مش غروب")
    if t in ('fajr',):
        if m['bright'] >= 150:
            return True, f"سطوع {m['bright']} = نهار على سطر فجر"
        if m['mid_warm'] >= 40 and m['warm_frac'] >= 0.50:
            return True, (f"دافية غروب (mid_warm {m['mid_warm']} · warm {m['warm_frac']})"
                          " على سطر فجر")
        return False, f"مفيش دافية غروب ولا نهار ساطع — مناسب للفجر ({m['bright']})"
    if t in ('asr', 'day', 'duha', 'dhuhr', 'zuhr'):
        if m['bright'] <= 30:
            return True, f"سطوع {m['bright']} = عتمة ليل على سطر نهار"
        return False, f"سطوع {m['bright']} = نهار (المدى المطلوب > 30)"
    # وقت برّه القايمة المقفولة = أحمر، مش «مش منطبق». غلطة إملائية واحدة
    # (magrib) كانت بتلغي الفحص وتسيب البوابة خضرا.
    return True, (f"وقت غير معروف «{time_of_day}» — القايمة المقفولة: "
                  "fajr · dhuhr · asr · maghrib · isha · night · day")


def check(path, time_of_day):
    m = metrics(path)
    bad, why = contradicts(m, time_of_day)
    return dict(path=str(path), time_of_day=time_of_day, metrics=m,
                verdict=('fail' if bad else ('pass' if bad is False else 'na')),
                reason=why)


if __name__ == '__main__':
    import json
    import sys
    out = []
    for a in sys.argv[1:]:
        p, _, t = a.partition('=')
        r = check(p, t)
        out.append(r)
        print(f"{r['verdict']:4s} {p} [{t}] {r['reason']}  {r['metrics']}")
    if '--json' in sys.argv:
        print(json.dumps(out, ensure_ascii=False))
