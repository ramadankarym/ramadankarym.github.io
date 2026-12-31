# -*- coding: utf-8 -*-
"""يبني times.json (٥ سطور + ختام) من فويس واحد بكشف السكوت.

usage: python3 make_times.py <wav> <out.json> [n_lines]
  n_lines افتراضي ٥ — يعني ٦ مقاطع (٥ سطور + ختام).

الطريقة: كشف سكوت، تحويله لمقاطع كلام، دمج المقاطع اللي بينها سكوت أقل من ٠٫٤٥ ث
(الوقفات جوه الجملة)، وبعدين دمج أصغر الفواصل لحد ما يبقى عدد المقاطع = n_lines + ١.
"""
import json, re, subprocess, sys


def silences(wav, noise='-25dB', d=0.28):
    p = subprocess.run(['ffmpeg', '-hide_banner', '-i', wav,
                        '-af', f'silencedetect=noise={noise}:d={d}', '-f', 'null', '-'],
                       capture_output=True, text=True)
    txt = p.stderr
    starts = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', txt)]
    ends = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', txt)]
    out = []
    for i, s in enumerate(starts):
        e = ends[i] if i < len(ends) else None
        if e is not None:
            out.append((s, e))
    return out


def duration(wav):
    p = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                        '-of', 'csv=p=0', wav], capture_output=True, text=True)
    return float(p.stdout.strip())


def speech_segments(wav):
    dur = duration(wav)
    sil = silences(wav)
    segs, t = [], 0.0
    for s, e in sil:
        if s - t > 0.05:
            segs.append([t, s])
        t = e
    if dur - t > 0.05:
        segs.append([t, dur])
    return segs


def merge_to(segs, target):
    segs = [list(s) for s in segs]
    while len(segs) > target:
        gaps = [(segs[i + 1][0] - segs[i][1], i) for i in range(len(segs) - 1)]
        gaps.sort()
        _, i = gaps[0]
        segs[i][1] = segs[i + 1][1]
        del segs[i + 1]
    return segs


def main():
    if len(sys.argv) < 3:
        sys.stdout.write(__doc__)
        sys.stderr.write('خطأ: محتاج وسيطين على الأقل: <wav> <out.json> [n_lines]\n')
        sys.exit(2)
    wav, out = sys.argv[1], sys.argv[2]
    n_lines = int(sys.argv[3]) if len(sys.argv) > 3 else 5
    segs = speech_segments(wav)
    print('مقاطع خام:', len(segs), [round(s[1] - s[0], 2) for s in segs])
    segs = merge_to(segs, n_lines + 1)
    lines = [[round(s[0], 3), round(s[1], 3)] for s in segs[:n_lines]]
    signoff = [round(segs[n_lines][0], 3), round(segs[n_lines][1], 3)]
    times = {"lines": lines, "signoff": signoff}
    json.dump(times, open(out, 'w'), ensure_ascii=False, indent=1)
    print('سطور:', [round(b - a, 2) for a, b in lines], '· ختام:', round(signoff[1] - signoff[0], 2))
    print('مدة الصوت:', round(duration(wav), 2))


if __name__ == '__main__':
    main()
