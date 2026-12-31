# -*- coding: utf-8 -*-
"""توقيتات الكلمات من الصوت نفسه (energy alignment) — مفيش توقيت مكتوب بالإيد.
usage: python3 word_timings.py <wav> <script> <out.json>
"""
import json, re, subprocess, sys

def silences(wav, noise='-30dB', d=0.10):
    p = subprocess.run(['ffmpeg','-hide_banner','-i',wav,'-af',
                        f'silencedetect=noise={noise}:d={d}','-f','null','-'],
                       capture_output=True, text=True)
    st=[float(x) for x in re.findall(r'silence_start: ([\d.]+)', p.stderr)]
    en=[float(x) for x in re.findall(r'silence_end: ([\d.]+)', p.stderr)]
    return list(zip(st,en))

def duration(wav):
    p=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',wav],
                     capture_output=True,text=True)
    return float(p.stdout.strip())

def speech(wav, noise='-30dB', d=0.10):
    dur=duration(wav); segs=[]; t=0.0
    for s,e in silences(wav, noise=noise, d=d):
        if s-t>0.04: segs.append((t,s))
        t=e
    if dur-t>0.04: segs.append((t,dur))
    return segs

def weight(w):
    # عدد الحروف من غير التشكيل + ١ (مدة نسبية)
    letters=[c for c in w if '\u0621'<=c<='\u064A' and c not in 'ًٌٍَُِّْـ']
    return max(1,len(letters))+1

SENT_CARDS=[1,2,3,4,5,6]

def long_spans(wav, min_gap=0.18):
    """المقاطع بين الوقفات الطويلة — كل مقطع جملة."""
    dur = duration(wav)
    gaps = [(s, e) for s, e in silences(wav, noise='-30dB', d=0.10) if e - s >= min_gap]
    spans, t = [], 0.0
    for s, e in gaps:
        if s - t > 0.08:
            spans.append((t, s))
        t = e
    if dur - t > 0.08:
        spans.append((t, dur))
    return spans


def speech_inside(wav, a, b):
    """مقاطع الكلام داخل [a,b] — بنستبعد السكوت القصير جوه الجملة."""
    out, t = [], a
    for s, e in silences(wav, noise='-30dB', d=0.06):
        if e <= a or s >= b:
            continue
        s2, e2 = max(a, s), min(b, e)
        if s2 - t > 0.03:
            out.append((t, s2))
        t = e2
    if b - t > 0.03:
        out.append((t, b))
    return out or [(a, b)]


def main():
    if len(sys.argv) < 5:
        sys.stdout.write(__doc__)
        sys.stderr.write('خطأ: محتاج ٤ وسائط: <wav> <script.txt> <out.json> <spans.json>\n')
        sys.exit(2)
    wav, out = sys.argv[1], sys.argv[3]
    script = open(sys.argv[2], encoding="utf-8").read()
    sents = [x.strip() for x in re.split(r'(?<=[.!؟])\s+', script.strip()) if x.strip()]
    segs = speech(wav)
    total = sum(e - s for s, e in segs)
    words = []
    for si, sent in enumerate(sents):
        card = SENT_CARDS[si] if si < len(SENT_CARDS) else SENT_CARDS[-1]
        for w in sent.split():
            words.append({'w': w, 'card': card})
    W = sum(weight(x['w']) for x in words)

    def to_wall(x):
        acc = 0.0
        for s, e in segs:
            if x <= acc + (e - s) + 1e-9:
                return s + max(0.0, x - acc)
            acc += e - s
        return segs[-1][1]

    # حدود السطور: من كشف السكوت على الصوت (make_times) — مش مكتوبة بالإيد
    spans = json.load(open(sys.argv[4], encoding='utf-8'))['spans']
    idx = 0
    sent_words = []
    for sent in sents:
        n = len(sent.split())
        sent_words.append(words[idx:idx + n])
        idx += n
    for sw, (a, b) in zip(sent_words, spans):
        segs_in = [(max(a, s0), min(b, e0)) for s0, e0 in segs if e0 > a and s0 < b]
        segs_in = [(s0, e0) for s0, e0 in segs_in if e0 - s0 > 0.02] or [(a, b)]
        tt = sum(e0 - s0 for s0, e0 in segs_in)
        WW = sum(weight(w['w']) for w in sw)
        cur, k = segs_in[0][0], 0
        for w in sw:
            d = tt * weight(w['w']) / WW
            while k < len(segs_in) and cur >= segs_in[k][1] - 0.001:
                k += 1
            if k >= len(segs_in):
                k = len(segs_in) - 1
            s0, e0 = segs_in[k]
            cur = max(cur, s0)
            d = min(d, max(0.05, e0 - cur))
            w['start'] = round(cur, 3); w['end'] = round(cur + d, 3)
            cur += d
    json.dump({'wav': wav.split('/')[-1], 'words': words}, open(out, 'w'), ensure_ascii=False, indent=1)
    print('| # | كلمة | بداية | نهاية | كارت |')
    print('|---|---|---|---|---|')
    for i, x in enumerate(words, 1):
        print('| %d | %s | %.2f | %.2f | %d |' % (i, x['w'], x['start'], x['end'], x['card']))
    first = {}
    for x in words:
        first.setdefault(x['card'], x['start'])
    print('\nأول كلمة في كل كارت:', json.dumps(first, ensure_ascii=False))
    print('بداية الكارت (أول كلمة − ٠٫٢):', json.dumps({k: round(v - 0.2, 3) for k, v in first.items()}, ensure_ascii=False))


if __name__ == '__main__':
    main()
