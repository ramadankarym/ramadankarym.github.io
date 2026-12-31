# -*- coding: utf-8 -*-
"""إلحاق كليب النهاية (المدفع) بآخر أي ريل — خطوة واحدة في البايبلاين.

usage:
  python3 sting_append.py <reel.mp4> <out.mp4> [--fade 0.35] [--cut-at 15.7]

  --fade     مدة خفوت صوت الريل قبل اللحام (ثانية، افتراضي 0.35)
  --cut-at   تقص الريل عند الزمن ده قبل ما يلتحم الكليب (لإحلال كارت النهاية)
  --sting    مسار كليب النهاية (افتراضي: cannon_sting_v3.mp4 جنب السكربت)
  --no-seam  من غير لحام مخلوط (أسرع، بس اللحام ممكن يبان)
  --xfade    تبديل متداخل بدل القص المباشر (ثانية)

الكليب الافتراضي: reel/sting/cannon_sting_v3.mp4 (1080x1920, 30fps, 4.4s, AAC 48k stereo)
الناتج: بنفس مقاس الريل, 30fps, h264 crf 18, AAC 48k stereo, faststart.
البوم بيقع عند (نهاية الريل + 1.15s) بالظبط، ومفيش صوت من الريل بعد اللحام.

الأخطاء كلها بتطلع كرسالة عربي على stderr و exit code 2 — مفيش تراسيباك.
"""
import json, os, subprocess, sys, tempfile
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
STING = os.path.join(HERE, 'cannon_sting_v3.mp4')
FFMPEG = 'ffmpeg'
FFPROBE = 'ffprobe'
BOOM_OFFSET = 1.15
SEAM = 4          # فريمات اللحام اللي بتتخلط مع آخر فريم من الريل (٤ فريم = ٠٫١٣٣ ث)
ASPECT_TOL = 0.02  # سماحية نسبة ٩:١٦


class StingError(Exception):
    """خطأ مفهوم للمستخدم — بيتطبع من غير تراسيباك."""


def fail(msg):
    sys.stderr.write('خطأ: ' + msg + '\n')
    sys.exit(2)


def run(cmd, what):
    """بيشغّل أمر ويرجّع الـstdout، وبيرمي StingError برسالة مفهومة لو فشل."""
    try:
        p = subprocess.run(cmd, capture_output=True, text=True)
    except FileNotFoundError:
        raise StingError('%s: الأداة "%s" مش متسطّبة على الجهاز' % (what, cmd[0]))
    except OSError as e:
        raise StingError('%s: مش قادر أشغّل "%s" (%s)' % (what, cmd[0], e))
    if p.returncode != 0:
        lines = [l.strip() for l in (p.stderr or p.stdout or '').splitlines() if l.strip()]
        tail = ' | '.join(lines[-3:]) if lines else 'من غير رسالة'
        raise StingError('%s فشل (كود %d): %s' % (what, p.returncode, tail))
    return p.stdout


def probe(path, what):
    """بيقرا خصائص ملف ميديا. بيرمي StingError لو الملف ناقص أو مش فيديو سليم."""
    if not path:
        raise StingError('%s: مفيش مسار' % what)
    if not os.path.exists(path):
        raise StingError('%s: الملف مش موجود: %s' % (what, path))
    if os.path.isdir(path):
        raise StingError('%s: المسار ده فولدر مش ملف: %s' % (what, path))
    out = run([FFPROBE, '-v', 'error', '-print_format', 'json',
               '-show_streams', '-show_format', path], 'قراءة %s (%s)' % (what, os.path.basename(path)))
    try:
        d = json.loads(out)
        v = next(s for s in d['streams'] if s['codec_type'] == 'video')
        a = next((s for s in d['streams'] if s['codec_type'] == 'audio'), None)
        fmt_dur = float(d['format']['duration'])
        return {
            'v_dur': float(v.get('duration') or fmt_dur),
            'a_dur': float(a['duration']) if a and a.get('duration') else None,
            'fps': v.get('r_frame_rate'),
            'w': int(v['width']), 'h': int(v['height']),
            'has_audio': a is not None,
            'fmt_dur': fmt_dur,
        }
    except StingError:
        raise
    except Exception as e:
        raise StingError('%s: ffprobe رجّع حاجة مش مفهومة (%s) — اتأكد إنه فيديو سليم: %s'
                         % (what, e, path))


def check_geometry(r, what):
    """الفنش مبني على ٩:١٦. بنقبل أي مقاس ٩:١٦ (ونصغّر الفنش عليه)، ونرفض غيره برسالة واضحة."""
    if r['w'] <= 0 or r['h'] <= 0:
        raise StingError('%s: مقاس غلط %dx%d' % (what, r['w'], r['h']))
    if r['w'] % 2 or r['h'] % 2:
        raise StingError('%s: المقاس %dx%d فيه بُعد فردي — h264 بيحتاج أبعاد زوجية'
                         % (what, r['w'], r['h']))
    ratio = r['w'] / float(r['h'])
    if abs(ratio - 9.0 / 16.0) > ASPECT_TOL:
        raise StingError('%s: المقاس %dx%d مش ٩:١٦ (النسبة %.3f) — الفنش مبني على ٩:١٦، '
                         'وتصغيره على نسبة تانية هيشوّه الصورة. اصدّر الريل ٩:١٦ الأول.'
                         % (what, r['w'], r['h'], ratio))


def build_seam_sting(sting_path, reel_path, cut, out_path, size, n=SEAM):
    """يعمل نسخة من الفنش أول n فريم منها مخلوط مع آخر فريم حقيقي من الريل.

    كده اللحام بيتولد لكل ريل لوحده، والكليب الأصلي بيفضل نضيف.
    `size` = مقاس الريل (w, h) — الفنش بيتصغّر عليه في الفريمات وفي الباقي،
    عشان الـconcat مايلاقيش مقاسين مختلفين.
    """
    w, h = size
    tmp = tempfile.mkdtemp(prefix='seam-')
    last_png = os.path.join(tmp, 'last.png')
    # ffmpeg بيرجع 0 من غير ما يكتب فريم لو الـseek وقع على آخر فريم بالظبط،
    # فبنجرّب نقط أقرب للخلف لحد ما الفريم يطلع فعلًا.
    got = False
    for t_last in (max(0.0, cut - 1.0 / 30.0), max(0.0, cut - 0.2), max(0.0, cut - 0.5)):
        if os.path.exists(last_png):
            os.remove(last_png)
        run([FFMPEG, '-v', 'error', '-y', '-ss', '%.4f' % t_last, '-i', reel_path,
             '-frames:v', '1', last_png], 'سحب آخر فريم من الريل عند %.2f ث' % t_last)
        if os.path.exists(last_png):
            got = True
            break
    if not got:
        raise StingError('مش قادر أسحب فريم من الريل عند %.2f ث — اتأكد إن الملف سليم '
                         'وإن نقطة القص جوّه الريل' % cut)
    run([FFMPEG, '-v', 'error', '-y', '-i', sting_path, '-frames:v', str(n),
         os.path.join(tmp, 'h%04d.png')], 'سحب أول فريمات الفنش')
    for i in range(1, n + 1):
        if not os.path.exists(os.path.join(tmp, 'h%04d.png' % i)):
            raise StingError('الفنش قصير أوي: مش قادر أسحب %d فريم منه — لازم %d فريم على الأقل'
                             % (i, n))
    last = Image.open(last_png).convert('RGB')
    for i in range(1, n + 1):
        f = Image.open(os.path.join(tmp, 'h%04d.png' % i)).convert('RGB')
        if f.size != last.size:
            f = f.resize(last.size, Image.LANCZOS)
        Image.blend(last, f, i / float(n)).save(os.path.join(tmp, 'o%04d.png' % i))
    seam = n / 30.0
    fc = ('[0:v]fps=30,setsar=1,format=yuv420p[v0];'
          '[1:v]fps=30,scale=%d:%d,setsar=1,format=yuv420p[v1];'
          '[v0][v1]concat=n=2:v=1:a=0[v];'
          '[1:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,'
          'adelay=%d|%d[a]' % (w, h, int(seam * 1000), int(seam * 1000)))
    run([FFMPEG, '-v', 'error', '-y',
         '-framerate', '30', '-i', os.path.join(tmp, 'o%04d.png'),
         '-ss', '%.4f' % seam, '-i', sting_path,
         '-filter_complex', fc, '-map', '[v]', '-map', '[a]',
         '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
         '-r', '30', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2',
         '-movflags', '+faststart', out_path], 'تركيب لحام الفنش')
    return out_path


def parse_args(argv):
    src, dst = argv[0], argv[1]
    opts = {'fade': 0.35, 'cut_at': None, 'xfade': 0.0, 'no_seam': False, 'sting': STING}
    args = argv[2:]
    i = 0
    while i < len(args):
        a = args[i]
        if a in ('--fade', '--cut-at', '--xfade', '--sting'):
            if i + 1 >= len(args):
                raise StingError('الخيار %s محتاج قيمة بعده' % a)
            v = args[i + 1]
            if a == '--sting':
                opts['sting'] = v
            else:
                try:
                    opts[a[2:].replace('-', '_')] = float(v)
                except ValueError:
                    raise StingError('الخيار %s محتاج رقم، اتلقى "%s"' % (a, v))
            i += 2
        elif a == '--no-seam':
            opts['no_seam'] = True
            i += 1
        else:
            raise StingError('خيار مش معروف: %s' % a)
    if opts['fade'] < 0:
        raise StingError('--fade لازم يكون صفر أو أكبر')
    if opts['xfade'] < 0:
        raise StingError('--xfade لازم يكون صفر أو أكبر')
    return src, dst, opts


def main():
    if len(sys.argv) < 3:
        sys.stdout.write(__doc__)
        sys.exit(2)
    try:
        src, dst, o = parse_args(sys.argv[1:])
        fade, cut_at, xfade, no_seam = o['fade'], o['cut_at'], o['xfade'], o['no_seam']

        # ١) الريل الأول — من غيره مفيش أي حاجة تتقيس
        r = probe(src, 'الريل')
        check_geometry(r, 'الريل')

        # ٢) نقطة القص قبل أي بناء (كانت بتتقيس بعد build_seam_sting → FileNotFoundError)
        reel_end = r['v_dur']
        if cut_at is not None:
            if cut_at <= 0:
                raise StingError('نقطة القص %.2f ث لازم تكون أكبر من صفر' % cut_at)
            if cut_at > r['v_dur'] + 0.01:
                raise StingError('نقطة القص %.2f ث أكبر من طول الريل %.2f ث — '
                                 'اختار رقم جوّه الريل' % (cut_at, r['v_dur']))
            reel_end = cut_at
        if xfade > 0 and xfade > reel_end:
            raise StingError('--xfade %.2f أكبر من طول الجزء المستخدم من الريل %.2f ث'
                             % (xfade, reel_end))

        # ٣) الفنش
        sting_path = o['sting']
        s = probe(sting_path, 'الفنش')
        check_geometry(s, 'الفنش')
        if not s['has_audio']:
            raise StingError('الفنش مالوش صوت: %s — الضربة مش هتتسمع' % sting_path)

        # ٤) اللحام (بعد كل الفحوص)
        if not no_seam and cut_at is not None:
            seam_dir = tempfile.mkdtemp(prefix='seamout-')
            sting_path = build_seam_sting(sting_path, src, reel_end,
                                          os.path.join(seam_dir, 'sting_seam.mp4'),
                                          (r['w'], r['h']))
            s = probe(sting_path, 'الفنش بعد اللحام')

        if not r['has_audio']:
            sys.stderr.write('تنبيه: الريل مالوش صوت — الفنش هيتحط بصوته لوحده '
                             'والضربة هتقع عند %.2f ث\n' % (reel_end + BOOM_OFFSET))

        fade = min(fade, reel_end / 4)
        sting_start = reel_end - xfade

        fc = []
        fc.append('[0:v]trim=0:%.4f,setpts=PTS-STARTPTS,fps=30,scale=%d:%d,setsar=1,format=yuv420p[v0]'
                  % (reel_end, r['w'], r['h']))
        fc.append('[1:v]trim=0:%.4f,setpts=PTS-STARTPTS,fps=30,scale=%d:%d,setsar=1,format=yuv420p[v1]'
                  % (s['v_dur'], r['w'], r['h']))
        if xfade > 0:
            fc.append('[v0][v1]xfade=transition=fade:duration=%.4f:offset=%.4f[v]'
                      % (xfade, reel_end - xfade))
        else:
            fc.append('[v0][v1]concat=n=2:v=1:a=0[v]')

        # صوت الفنش لازم يتأخر لحد نقطة اللحام — من غير كده الضربة بتقع عند ١٫١٥ ث
        delay = int(round(max(0.0, sting_start) * 1000))
        if r['has_audio']:
            fc.append('[0:a]atrim=0:%.4f,asetpts=PTS-STARTPTS,aresample=48000,'
                      'aformat=sample_fmts=fltp:channel_layouts=stereo,'
                      'afade=t=out:st=%.4f:d=%.4f[a0]' % (reel_end, max(0.0, reel_end - fade), fade))
            # مفيش adelay هنا: concat/acrossfade هما اللي بيحطوا صوت الفنش بعد صوت الريل.
            # (adelay + concat = الصوت بيتأخر مرتين والملف يطلع أطول من الفيديو)
            fc.append('[1:a]atrim=0:%.4f,asetpts=PTS-STARTPTS,aresample=48000,'
                      'aformat=sample_fmts=fltp:channel_layouts=stereo[a1]' % s['a_dur'])
            if xfade > 0:
                fc.append('[a0][a1]acrossfade=d=%.4f:c1=tri:c2=tri[a]' % xfade)
            else:
                fc.append('[a0][a1]concat=n=2:v=0:a=1[a]')
        else:
            fc.append('[1:a]atrim=0:%.4f,asetpts=PTS-STARTPTS,aresample=48000,'
                      'aformat=sample_fmts=fltp:channel_layouts=stereo,'
                      'adelay=%d|%d[a]' % (s['a_dur'], delay, delay))

        cmd = [FFMPEG, '-v', 'error', '-y', '-i', src, '-i', sting_path,
               '-filter_complex', ';'.join(fc), '-map', '[v]', '-map', '[a]',
               '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
               '-r', '30', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2',
               '-movflags', '+faststart', dst]
        run(cmd, 'تركيب الريل مع الفنش')

        out = probe(dst, 'الناتج')
        sys.stdout.write(json.dumps({
            'out': dst,
            'reel_end': round(reel_end, 3),
            'sting': round(s['v_dur'], 3),
            'sting_start': round(sting_start, 3),
            'out_duration': round(out['fmt_dur'], 3),
            'expected': round(reel_end + s['v_dur'] - xfade, 3),
            'boom_at': round(sting_start + BOOM_OFFSET, 3),
            'out_size': '%dx%d' % (out['w'], out['h']),
            'reel_has_audio': r['has_audio'],
            'fade_out': round(fade, 3),
            'xfade': xfade,
            'seam_blend': (not no_seam and cut_at is not None),
        }, ensure_ascii=False, indent=2) + '\n')
    except StingError as e:
        fail(str(e))
    except KeyboardInterrupt:
        fail('اتلغى')


if __name__ == '__main__':
    main()
