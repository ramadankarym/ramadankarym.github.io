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
- loudnorm=I=-14:TP=-1.5:LRA=11 زي كل ريلات المشروع (كان −١٥ — اتوحّد مع المولّد).
- بعد الخلط بيتشغّل gates.py على الملف الناتج (جهارة + مقاس/ترميز + صوت ساكت).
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
LUFS_TARGET = -14


def duration(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                          '-of', 'csv=p=0', path], capture_output=True, text=True)
    return float(out.stdout.strip())


def mix(video, voice, out, rain=RAIN_GAIN, use_rain=True, rain_file=None,
        total=None, tail=None, tail_at=None, voice_at=None):
    """total: طول الصوت الناتج (افتراضي = طول الفويس). لو الفيديو أطول من الفويس
    (فنش مركّب جوّاه)، مرّر total=طول الفيديو و tail=صوت الفنش و tail_at=بدايته."""
    total = float(total) if total else duration(voice)
    FADE_END = 0.06          # خفوت قصير في آخر الملف
    FO = max(0.0, total - FADE_END)
    if tail:
        if not os.path.exists(tail):
            raise SystemExit('خطأ: ملف صوت الذيل مش موجود: %s' % tail)
        t_at = float(tail_at or 0.0)
        v_at = int(float(voice_at or 0.0) * 1000)
        v_chain = (f"[1:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,"
                   f"volume={VOICE_GAIN}," + (f"adelay={v_at}|{v_at}," if v_at else "") + "apad[v];")
        # فرع المطر ووصلة الخلط بيتبنوا حسب --no-rain: من غير مطر بنشيل سلسلة
        # [2:a]...→[r] خالص وبنوصّل [vm] على طول، وإلا [vm] و[r] بيفضلوا
        # مش متوصلين وffmpeg بيرفض الفلترجراف.
        rain_chain = (f"[2:a]volume={rain},atrim=0:{total:.3f},aresample=48000,"
                      f"aformat=sample_fmts=fltp:channel_layouts=stereo[r];") if use_rain else ""
        mix_link = ("[vm][r]amix=inputs=2:duration=longest:normalize=0,"
                    if use_rain else "[vm]")
        fc = (v_chain +
              f"[3:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,"
              f"adelay={int(t_at*1000)}|{int(t_at*1000)}[t];"
              f"[v][t]amix=inputs=2:duration=longest:normalize=0,atrim=0:{total:.3f}[vm];"
              + rain_chain + mix_link +
              f"atrim=0:{total:.3f},afade=t=out:st={FO:.3f}:d={FADE_END}[a]")
        rf = rain_file or os.environ.get('RAIN_FILE') or RAIN
        if not os.path.exists(rf):
            raise SystemExit('خطأ: ملف المطر مش موجود: %s' % rf)
        cmd = ['ffmpeg', '-y', '-i', video, '-i', voice, '-stream_loop', '-1', '-i', rf,
               '-i', tail, '-filter_complex', fc, '-map', '0:v', '-map', '[a]',
               '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
               '-ar', '48000', '-ac', '2', '-t', f'{total:.3f}', out]
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode:
            print(r.stderr[-1500:])
            raise SystemExit('mix failed')
        stats = subprocess.run(['ffmpeg', '-i', out, '-af',
                                'astats=measure_perchannel=none:measure_overall=Noise_floor+RMS_level',
                                '-f', 'null', '-'], capture_output=True, text=True)
        floor = [l.split('Noise floor dB:')[-1].strip() for l in stats.stderr.splitlines() if 'Noise floor dB' in l]
        rms = [l.split('RMS level dB:')[-1].strip() for l in stats.stderr.splitlines() if 'RMS level dB' in l]
        res = {'out': out, 'seconds': round(total, 3), 'rain': use_rain,
               'tail': tail, 'tail_at': t_at, 'voice_at': float(voice_at or 0.0),
               'noise_floor_db': floor[-1] if floor else None,
               'rms_db': rms[-1] if rms else None}
        print(json.dumps(res, ensure_ascii=False))
        return res
    if use_rain:
        fc = (f"[1:a]volume={VOICE_GAIN},apad[v];"
              f"[2:a]volume={rain},atrim=0:{total:.3f}[r];"
              f"[v][r]amix=inputs=2:duration=longest:normalize=0,"
              f"atrim=0:{total:.3f},afade=t=out:st={FO:.3f}:d={FADE_END}[a]")
        rf = rain_file or os.environ.get('RAIN_FILE') or RAIN
        if not os.path.exists(rf):
            raise SystemExit('خطأ: ملف المطر مش موجود: %s — حطّه أو مرّر RAIN_FILE' % rf)
        cmd = ['ffmpeg', '-y', '-i', video, '-i', voice, '-stream_loop', '-1', '-i', rf,
               '-filter_complex', fc, '-map', '0:v', '-map', '[a]',
               '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
               '-ar', '48000', '-ac', '2', '-t', f'{total:.3f}', out]
    else:
        fc = (f"[1:a]apad,atrim=0:{total:.3f},afade=t=out:st={FO:.3f}:d={FADE_END}[a]")
        cmd = ['ffmpeg', '-y', '-i', video, '-i', voice,
               '-filter_complex', fc, '-map', '0:v', '-map', '[a]',
               '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
               '-ar', '48000', '-ac', '2', '-t', f'{total:.3f}', out]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        print(r.stderr[-1500:])
        raise SystemExit('mix failed')
    normalize(out)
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


def measure(path, target=LUFS_TARGET):
    """قياس loudnorm على الملف كله — الباس الأولى من التطبيع على مرحلتين."""
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af',
                        'loudnorm=I=%s:TP=-1.5:LRA=11:print_format=json' % target, '-f', 'null', '-'],
                       capture_output=True, text=True)
    text = r.stderr
    start, end = text.rfind('{'), text.rfind('}')
    if start < 0 or end < 0:
        raise SystemExit('loudnorm مارجّعش قياس: %s' % text[-400:])
    return json.loads(text[start:end + 1])


def normalize(path, target=LUFS_TARGET):
    """تطبيع على مرحلتين (قياس ثم linear=true) — الباس الواحدة بتقدّر غلط بـ١+ dB."""
    m = measure(path, target)
    tmp = path + '.norm.mp4'
    af = ('loudnorm=I=%s:TP=-1.5:LRA=11:measured_I=%s:measured_TP=%s:measured_LRA=%s:'
          'measured_thresh=%s:offset=%s:linear=true'
          % (target, m['input_i'], m['input_tp'], m['input_lra'], m['input_thresh'], m['target_offset']))
    r = subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', path, '-map', '0:v', '-map', '0:a',
                        '-c:v', 'copy', '-af', af, '-ar', '48000', '-ac', '2',
                        '-c:a', 'aac', '-b:a', '192k', tmp], capture_output=True, text=True)
    if r.returncode:
        print(r.stderr[-800:])
        raise SystemExit('التطبيع على مرحلتين فشل')
    os.replace(tmp, path)
    after = measure(path, target)
    print('تطبيع: %s → %s LUFS (ذروة %s dBTP)' % (m['input_i'], after['input_i'], after['input_tp']))
    return after


def verify(out):
    """بوابات gates.py على الملف الناتج — الخلط مش بيسلّم ملف مش عدّى."""
    import importlib.util
    spec = importlib.util.spec_from_file_location('gates', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gates.py'))
    gates = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(gates)
    errors = gates.check_video(out) + gates.check_loudness(out)[0] + gates.check_silent(out)[0]
    if errors:
        for e in errors:
            print('✗ %s' % e, file=sys.stderr)
        raise SystemExit('الملف الناتج ما عدّاش البوابات (%d خطأ) — متسلّمهوش.' % len(errors))
    return True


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
    kw = {}
    for flag, key, cast in (('--total', 'total', float), ('--tail', 'tail', str),
                            ('--tail-at', 'tail_at', float), ('--voice-at', 'voice_at', float)):
        if flag in a:
            i = a.index(flag)
            kw[key] = cast(a[i + 1])
            del a[i:i + 2]
    res = mix(a[0], a[1], a[2], rain=rain, use_rain=use_rain, **kw)
    if '--no-verify' not in a:
        verify(a[2])
        print('✓ عدّى بوابات gates.py')
