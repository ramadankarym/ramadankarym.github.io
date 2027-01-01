# -*- coding: utf-8 -*-
"""مقارنة ريلين فريم بفريم — بوابتين Hyperframes: SSIM + القطعات + إزاحة الصوت.

الفكرة: «الريل النهاردة أهو» مش دعوى، دي قياس. لو ريل جديد المفروض يطلع زي
المرجع (نفس الكروت ونفس التوقيتات)، SSIM بيرجّع رقم، والقطعات بتتقارن بالثانية،
وإزاحة الصوت بتتقاس بالمللي ثانية. أي فرق برّه الحد = التسليم موقوف.

usage:
  python3 tools/pipeline/compare_frames.py --a <reference.mp4> --b <candidate.mp4>
        [--min-ssim 0.90] [--max-cut-shift 0.10] [--max-audio-shift-ms 80] [--json]
"""
import argparse
import json
import re
import struct
import subprocess
import sys


def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)


def ssim(a, b):
    """متوسط SSIM على كل الفريمات المشتركة."""
    out = run(['ffmpeg', '-hide_banner', '-nostats', '-i', a, '-i', b,
               '-lavfi', '[0:v][1:v]ssim=stats_file=-', '-f', 'null', '-'])
    text = (out.stdout or '') + (out.stderr or '')
    # stats_file=- بيكتب سطر لكل فريم على stdout، والملخص على stderr
    per_frame = re.findall(r'n:\s*\d+\s+Y:.*?All:([0-9.]+)', text)
    values = [float(v) for v in per_frame] or [float(m) for m in re.findall(r'All:([0-9.]+)', text)]
    if not values:
        raise SystemExit('SSIM مارجّعش نتيجة: %s' % text[-400:])
    return sum(values) / len(values), len(values)


def cuts(path, threshold=0.30):
    """أوقات القطعات (تغيّر مشهد) بالثانية."""
    out = run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-vf',
               "select='gt(scene,%s)',showinfo" % threshold, '-an', '-f', 'null', '-'])
    return [round(float(t), 3) for t in re.findall(r'pts_time:([0-9.]+)', out.stderr)]


def envelope(path, rate=8000, win=0.01):
    """مغلّف الطاقة (نافذة ١٠ مللي) من الصوت — للمقارنة مش للجودة."""
    out = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(rate),
                          '-f', 's16le', '-'], capture_output=True)
    raw = out.stdout
    step = int(rate * win) * 2
    env = []
    for i in range(0, len(raw) - step, step):
        chunk = raw[i:i + step]
        total = 0
        for (v,) in struct.iter_unpack('<h', chunk):
            total += v * v
        env.append((total / (step // 2)) ** 0.5)
    return env, win


def audio_shift_ms(a, b, max_ms=500):
    """أفضل إزاحة لصوت b بالنسبة لـa (موجب = b متأخر)."""
    ea, win = envelope(a)
    eb, _ = envelope(b)
    n = min(len(ea), len(eb))
    if n < 20:
        return None
    ea, eb = ea[:n], eb[:n]
    mean_a = sum(ea) / n
    ea = [v - mean_a for v in ea]
    mean_b = sum(eb) / n
    eb = [v - mean_b for v in eb]
    max_lag = int((max_ms / 1000.0) / win)
    best, best_lag = -2.0, 0
    for lag in range(-max_lag, max_lag + 1):
        lo = max(0, lag)
        hi = min(n, n + lag)
        if hi - lo < n // 2:
            continue
        dot = sum(ea[i] * eb[i - lag] for i in range(lo, hi))
        norm = (sum(ea[i] ** 2 for i in range(lo, hi)) ** 0.5) * (sum(eb[i - lag] ** 2 for i in range(lo, hi)) ** 0.5)
        if norm == 0:
            continue
        score = dot / norm
        if score > best:
            best, best_lag = score, lag
    return {'shift_ms': round(best_lag * win * 1000, 1), 'correlation': round(best, 3)}


def cut_shift(ca, cb):
    """أكبر فرق بين قطعة وقطعتها — بيقيس التزامن مش العدد بس."""
    if not ca or not cb:
        return {'count_a': len(ca), 'count_b': len(cb), 'max_shift_s': None}
    pairs = min(len(ca), len(cb))
    shifts = [abs(ca[i] - cb[i]) for i in range(pairs)]
    return {'count_a': len(ca), 'count_b': len(cb), 'max_shift_s': round(max(shifts), 3) if shifts else None}


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument('--a', required=True, help='المرجع')
    ap.add_argument('--b', required=True, help='المرشّح')
    ap.add_argument('--min-ssim', type=float, default=0.97)
    ap.add_argument('--max-cut-shift', type=float, default=0.10, help='ثانية')
    ap.add_argument('--max-audio-shift-ms', type=float, default=80.0)
    ap.add_argument('--json', action='store_true')
    args = ap.parse_args(argv)

    score, frames = ssim(args.a, args.b)
    ca, cb = cuts(args.a), cuts(args.b)
    shifts = cut_shift(ca, cb)
    audio = audio_shift_ms(args.a, args.b)

    errors = []
    if score < args.min_ssim:
        errors.append('SSIM %.3f أقل من %.3f على %d فريم' % (score, args.min_ssim, frames))
    # بوابة القطعات: لو المرجع نفسه مفيهوش قطعات (ريل كارت واحد) البوابة **بتتخطى
    # وتقول كده** — مش بتعدّي بصمت. ريل فيه كروت متعددة لازم يتقاس.
    if shifts['count_a'] == 0 and shifts['count_b'] == 0:
        shifts['skipped'] = 'المرجع مفيهوش قطعات — بوابة القطعات متخطّاة (مفيش حاجة تتقاس)'
    else:
        if shifts['count_b'] != shifts['count_a']:
            errors.append('عدد القطعات مختلف: المرجع %d والمرشّح %d' % (shifts['count_a'], shifts['count_b']))
        if shifts['max_shift_s'] is not None and shifts['max_shift_s'] > args.max_cut_shift:
            errors.append('قطعة متأخرة %.3f ث عن المرجع (الحد %.3f)' % (shifts['max_shift_s'], args.max_cut_shift))
    if audio is None:
        errors.append('مقدرتش أقيس إزاحة الصوت — واحد من الملفين مفيهوش صوت كفاية')
    elif abs(audio['shift_ms']) > args.max_audio_shift_ms:
        errors.append('الصوت متزحزح %.1f مللي (الحد %.0f)' % (audio['shift_ms'], args.max_audio_shift_ms))

    result = {'ssim': round(score, 4), 'frames': frames, 'cuts': shifts, 'audio': audio, 'errors': errors}
    if args.json:
        print(json.dumps(result, ensure_ascii=False))
    else:
        print('SSIM %.4f على %d فريم · قطعات %d/%d · أقصى فرق قطعة %s ث · إزاحة صوت %s مللي' % (
            score, frames, shifts['count_b'], shifts['count_a'],
            shifts['max_shift_s'], (audio or {}).get('shift_ms')))
        if shifts.get('skipped'):
            print('! %s' % shifts['skipped'])
        for e in errors:
            print('✗ %s' % e, file=sys.stderr)
    return 1 if errors else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
