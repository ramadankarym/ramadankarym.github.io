# -*- coding: utf-8 -*-
"""خلط الريل: صوت + مطر هادي تحته + loudnorm — نفس خلطة ٢٤/٢٥ ديسمبر اللي اتسابت.

الخلفية: من ٢٦ ديسمبر سكربتات الرندر بقت تعرّف RAIN وتنساه، فالمطر اختفى من
الريلز خمس أيام والحد ما حمادة سأل (٣١ ديسمبر). السكربت ده هو المسار الوحيد
المسموح لخلط صوت الريل: بيقرا الفيديو (من غير صوت) والفويس، بيحط المطر،
وبيطبّع الصوت.

usage: python3 mix_reel.py <video.mp4> <voice.wav> <out.mp4> [--rain 0.06] [--no-rain]

قواعد ثابتة:
- المطر بيتحط على الريل النهائي بس. `voice.wav` اللي البوابة بتقيس السرعة عليه
  يفضل من غير مطر (زي ٢٤/٢٥ ديسمبر) عشان القياس ما يتلوّثش.
- loudnorm=I=-15:TP=-1.5 زي كل ريلات المشروع.
"""
import json
import os
import subprocess
import sys
from pathlib import Path

# المطر: مقطع ٦٠ ث من نفس تراك المشروع (Pixabay · DRAGON-STUDIO · Pixabay License).
# الأصل ١٩ ميجا مش في الريبو؛ ده نفس الصوت مقصوص، والريل أقصاه ٢٠ ث.
RAIN = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
                    'reel', 'assets', 'rain.mp3')
VOICE_GAIN = 0.84
RAIN_GAIN = 0.06
LOUDNORM = 'loudnorm=I=-15:TP=-1.5'


def duration(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                          '-of', 'csv=p=0', path], capture_output=True, text=True)
    return float(out.stdout.strip())


def mix(video, voice, out, rain=RAIN_GAIN, use_rain=True, rain_file=None):
    total = duration(voice)
    if use_rain:
        fc = (f"[1:a]volume={VOICE_GAIN},apad[v];"
              f"[2:a]volume={rain},atrim=0:{total:.3f}[r];"
              f"[v][r]amix=inputs=2:duration=longest:normalize=0,"
              f"{LOUDNORM},atrim=0:{total:.3f}[a]")
        rf = rain_file or os.environ.get('RAIN_FILE') or RAIN
        if not os.path.exists(rf):
            raise SystemExit('خطأ: ملف المطر مش موجود: %s — حطّه أو مرّر RAIN_FILE' % rf)
        cmd = ['ffmpeg', '-y', '-i', video, '-i', voice, '-stream_loop', '-1', '-i', rf,
               '-filter_complex', fc, '-map', '0:v', '-map', '[a]',
               '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
               '-ar', '48000', '-ac', '2', '-t', f'{total:.3f}', out]
    else:
        fc = (f"[1:a]apad,{LOUDNORM},atrim=0:{total:.3f}[a]")
        cmd = ['ffmpeg', '-y', '-i', video, '-i', voice,
               '-filter_complex', fc, '-map', '0:v', '-map', '[a]',
               '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
               '-ar', '48000', '-ac', '2', '-t', f'{total:.3f}', out]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        print(r.stderr[-1500:])
        raise SystemExit('mix failed')
    # تحقق على الملف الناتج نفسه: أرضية الضجيج لازم تبقى مسموعة (مفيش صمت رقمي)
    stats = subprocess.run(['ffmpeg', '-i', out, '-af',
                            'astats=measure_perchannel=none:measure_overall=Noise_floor+RMS_level',
                            '-f', 'null', '-'], capture_output=True, text=True)
    floor = [l.split('Noise floor dB:')[-1].strip() for l in stats.stderr.splitlines() if 'Noise floor dB' in l]
    rms = [l.split('RMS level dB:')[-1].strip() for l in stats.stderr.splitlines() if 'RMS level dB' in l]
    res = {'out': out, 'seconds': round(total, 3), 'rain': use_rain, 'noise_floor_db': floor[-1] if floor else None,
           'rms_db': rms[-1] if rms else None}
    print(json.dumps(res, ensure_ascii=False))
    return res


if __name__ == '__main__':
    a = sys.argv[1:]
    if len(a) < 3:
        raise SystemExit(__doc__)
    rain = RAIN_GAIN
    use_rain = True
    if '--no-rain' in a:
        use_rain = False
        a.remove('--no-rain')
    if '--rain' in a:
        i = a.index('--rain')
        rain = float(a[i + 1])
        del a[i:i + 2]
    mix(a[0], a[1], a[2], rain=rain, use_rain=use_rain)
