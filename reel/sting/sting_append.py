# -*- coding: utf-8 -*-
"""إلحاق كليب النهاية (المدفع) بآخر أي ريل — خطوة واحدة في البايبلاين.

usage:
  python3 sting_append.py <reel.mp4> <out.mp4> [--fade 0.35] [--cut-at 15.7]

  --fade     مدة خفوت صوت الريل قبل اللحام (ثانية، افتراضي 0.35)
  --cut-at   تقص الريل عند الزمن ده قبل ما يلتحم الكليب (لإحلال كارت النهاية)

الكليب الافتراضي: reel/sting/cannon_sting_v3.mp4 (1080x1920, 30fps, 4.4s, AAC 48k stereo)
الناتج: 1080x1920, 30fps, h264 crf 18, AAC 48k stereo, faststart.
البوم بيقع عند (نهاية الريل + 1.15s) بالظبط، ومفيش صوت من الريل بعد اللحام.
"""
import json, os, subprocess, sys, tempfile
from PIL import Image

STING = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cannon_sting_v3.mp4')
FFMPEG = 'ffmpeg'
FFPROBE = 'ffprobe'
BOOM_OFFSET = 1.15
SEAM = 4          # فريمات اللحام اللي بتتخلط مع آخر فريم من الريل (٤ فريم = ٠٫١٣٣ ث)


def probe(path):
    out = subprocess.run(
        [FFPROBE, '-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', path],
        capture_output=True, text=True, check=True).stdout
    d = json.loads(out)
    v = next(s for s in d['streams'] if s['codec_type'] == 'video')
    a = next((s for s in d['streams'] if s['codec_type'] == 'audio'), None)
    return {
        'v_dur': float(v.get('duration') or d['format']['duration']),
        'a_dur': float(a['duration']) if a else None,
        'fps': v.get('r_frame_rate'),
        'w': int(v['width']), 'h': int(v['height']),
        'has_audio': a is not None,
        'fmt_dur': float(d['format']['duration']),
    }


def build_seam_sting(sting_path, reel_path, cut, out_path, n=SEAM):
    """يعمل نسخة من الفنش أول n فريم منها مخلوطة مع آخر فريم حقيقي من الريل.

    كده اللحام بيتولد لكل ريل لوحده، والكليب الأصلي بيفضل نضيف.
    """
    tmp = tempfile.mkdtemp(prefix='seam-')
    last_png = os.path.join(tmp, 'last.png')
    t_last = max(0.0, cut - 1.0 / 30.0)
    subprocess.run([FFMPEG, '-v', 'error', '-y', '-ss', '%.4f' % t_last, '-i', reel_path,
                    '-frames:v', '1', last_png], check=True)
    subprocess.run([FFMPEG, '-v', 'error', '-y', '-i', sting_path, '-frames:v', str(n),
                    os.path.join(tmp, 'h%04d.png')], check=True)
    last = Image.open(last_png).convert('RGB')
    for i in range(1, n + 1):
        f = Image.open(os.path.join(tmp, 'h%04d.png' % i)).convert('RGB')
        if f.size != last.size:
            f = f.resize(last.size, Image.LANCZOS)
        Image.blend(last, f, i / float(n)).save(os.path.join(tmp, 'o%04d.png' % i))
    seam = n / 30.0
    fc = ('[0:v]fps=30,setsar=1,format=yuv420p[v0];'
          '[1:v]fps=30,setsar=1,format=yuv420p[v1];'
          '[v0][v1]concat=n=2:v=1:a=0[v];'
          '[1:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,'
          'adelay=%d|%d[a]' % (int(seam * 1000), int(seam * 1000)))
    subprocess.run([FFMPEG, '-v', 'error', '-y',
                    '-framerate', '30', '-i', os.path.join(tmp, 'o%04d.png'),
                    '-ss', '%.4f' % seam, '-i', sting_path,
                    '-filter_complex', fc, '-map', '[v]', '-map', '[a]',
                    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
                    '-r', '30', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2',
                    '-movflags', '+faststart', out_path], check=True)
    return out_path


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(2)
    src, dst = sys.argv[1], sys.argv[2]
    fade = 0.35
    cut_at = None
    xfade = 0.0
    no_seam = False
    args = sys.argv[3:]
    i = 0
    while i < len(args):
        if args[i] == '--fade':
            fade = float(args[i + 1]); i += 2
        elif args[i] == '--cut-at':
            cut_at = float(args[i + 1]); i += 2
        elif args[i] == '--xfade':
            xfade = float(args[i + 1]); i += 2
        elif args[i] == '--no-seam':
            no_seam = True; i += 1
        elif args[i] == '--sting':
            global STING
            STING = args[i + 1]; i += 2
        else:
            print('unknown arg', args[i]); sys.exit(2)

    r = probe(src)
    sting_path = STING
    if not no_seam and cut_at:
        sting_path = build_seam_sting(STING, src, cut_at,
                                      os.path.join(tempfile.mkdtemp(prefix='seamout-'), 'sting_seam.mp4'))
    s = probe(sting_path)
    if not r['has_audio']:
        print('الريل مالوش صوت — الكليب هيتحط بصوت لوحده')
    reel_end = cut_at if cut_at else r['v_dur']
    if cut_at and cut_at > r['v_dur']:
        print('cut-at أكبر من طول الريل'); sys.exit(2)

    fade = min(fade, reel_end / 4)

    fc = []
    fc.append('[0:v]trim=0:%.4f,setpts=PTS-STARTPTS,fps=30,scale=%d:%d,setsar=1,format=yuv420p[v0]'
              % (reel_end, s['w'], s['h']))
    fc.append('[1:v]trim=0:%.4f,setpts=PTS-STARTPTS,fps=30,scale=%d:%d,setsar=1,format=yuv420p[v1]'
              % (s['v_dur'], s['w'], s['h']))
    if xfade > 0:
        fc.append('[v0][v1]xfade=transition=fade:duration=%.4f:offset=%.4f[v]'
                  % (xfade, reel_end - xfade))
    else:
        fc.append('[v0][v1]concat=n=2:v=1:a=0[v]')
    if r['has_audio']:
        fc.append('[0:a]atrim=0:%.4f,asetpts=PTS-STARTPTS,aresample=48000,'
                  'aformat=sample_fmts=fltp:channel_layouts=stereo,'
                  'afade=t=out:st=%.4f:d=%.4f[a0]' % (reel_end, reel_end - fade, fade))
        fc.append('[1:a]atrim=0:%.4f,asetpts=PTS-STARTPTS,aresample=48000,'
                  'aformat=sample_fmts=fltp:channel_layouts=stereo[a1]' % s['a_dur'])
        if xfade > 0:
            fc.append('[a0][a1]acrossfade=d=%.4f:c1=tri:c2=tri[a]' % xfade)
        else:
            fc.append('[a0][a1]concat=n=2:v=0:a=1[a]')
        amap = ['-map', '[a]']
    else:
        fc.append('[1:a]atrim=0:%.4f,asetpts=PTS-STARTPTS,aresample=48000,'
                  'aformat=sample_fmts=fltp:channel_layouts=stereo[a]' % s['a_dur'])
        amap = ['-map', '[a]']

    cmd = [FFMPEG, '-v', 'error', '-y', '-i', src, '-i', sting_path,
           '-filter_complex', ';'.join(fc), '-map', '[v]'] + amap + [
           '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
           '-r', '30', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2',
           '-movflags', '+faststart', dst]
    subprocess.run(cmd, check=True)

    o = probe(dst)
    print(json.dumps({
        'out': dst,
        'reel_end': round(reel_end, 3),
        'sting': round(s['v_dur'], 3),
        'out_duration': round(o['fmt_dur'], 3),
        'expected': round(reel_end + s['v_dur'] - xfade, 3),
        'boom_at_expected': round(reel_end + BOOM_OFFSET - xfade, 3),
        'fade_out': fade,
        'xfade': xfade,
    }, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
