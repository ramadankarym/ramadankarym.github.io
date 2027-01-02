# -*- coding: utf-8 -*-
"""بوابات المسار اليدوي — نفس اللي المولّد بيعدّي عليها، قبل أي تسليم.

المولّد (`Video_Automation/remotion/reels`) عنده harakah-check بيفحص cmap الخط،
وffprobe على المخرج، و−14 LUFS. المسار اليدوي (anim.py + mix_reel.py) كان
بيعدّي من غيرهم، وده اللي خلّى تراكب ﷺ في Tajawal يوصل لريل شغّال.

usage:
  python3 tools/pipeline/gates.py caption <caption.txt> [--role reel-display|reel-verse]
  python3 tools/pipeline/gates.py video <file.mp4>
  python3 tools/pipeline/gates.py loudness <file.mp4>
  python3 tools/pipeline/gates.py silent <file.mp4>
  python3 tools/pipeline/gates.py brand            # الخطوط كلها من brand/tokens.json
  python3 tools/pipeline/gates.py all <file.mp4> [--caption <caption.txt>]
  python3 tools/pipeline/gates.py --self-test

كل بوابة بترجّع 0 لو عدّت، و1 لو وقعت، و2 لو المدخل ناقص.
"""
import json
import os
import struct
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TOKENS = ROOT / 'brand' / 'tokens.json'

LUFS_TARGET = -14.0
LUFS_TOL = 0.7          # المسموح حول −١٤
TRUE_PEAK_MAX = -1.0    # TP أعلى من كده = قرّب من القص
SILENT_MEAN_DB = -45.0  # أهدى من كده = الصوت ساكت فعليًا
SILENT_MAX_DB = -30.0

SPEC = {
    'width': 1080,
    'height': 1920,
    'fps': '30/1',
    'vcodec': 'h264',
    'pix_fmt': 'yuv420p',
    'acodec': 'aac',
    'sample_rate': 48000,
}


# ---------------------------------------------------------------- cmap الخطوط
def read_cmap(path):
    """كل الحروف اللي الخط بيرسمها فعلًا (format 4 و12، منصات يونيكود)."""
    buf = Path(path).read_bytes()
    num_tables = struct.unpack('>H', buf[4:6])[0]
    cmap_offset = None
    for i in range(num_tables):
        o = 12 + i * 16
        if buf[o:o + 4] == b'cmap':
            cmap_offset = struct.unpack('>I', buf[o + 8:o + 12])[0]
            break
    if cmap_offset is None:
        raise SystemExit('cmap مش موجود في %s' % path)
    subtables = struct.unpack('>H', buf[cmap_offset + 2:cmap_offset + 4])[0]
    covered = set()
    for i in range(subtables):
        rec = cmap_offset + 4 + i * 8
        platform, encoding = struct.unpack('>HH', buf[rec:rec + 4])
        sub = cmap_offset + struct.unpack('>I', buf[rec + 4:rec + 8])[0]
        if not (platform == 0 or (platform == 3 and encoding in (1, 10))):
            continue
        fmt = struct.unpack('>H', buf[sub:sub + 2])[0]
        if fmt == 4:
            seg_x2 = struct.unpack('>H', buf[sub + 6:sub + 8])[0]
            segs = seg_x2 // 2
            end_base = sub + 14
            start_base = end_base + seg_x2 + 2
            delta_base = start_base + seg_x2
            range_base = delta_base + seg_x2
            for s in range(segs):
                end = struct.unpack('>H', buf[end_base + s * 2:end_base + s * 2 + 2])[0]
                start = struct.unpack('>H', buf[start_base + s * 2:start_base + s * 2 + 2])[0]
                delta = struct.unpack('>h', buf[delta_base + s * 2:delta_base + s * 2 + 2])[0]
                range_offset = struct.unpack('>H', buf[range_base + s * 2:range_base + s * 2 + 2])[0]
                if start == 0xffff:
                    continue
                for code in range(start, min(end, 0xfffe) + 1):
                    if range_offset == 0:
                        glyph = (code + delta) & 0xffff
                    else:
                        gi = range_base + s * 2 + range_offset + (code - start) * 2
                        if gi + 1 >= len(buf):
                            continue
                        glyph = struct.unpack('>H', buf[gi:gi + 2])[0]
                        if glyph:
                            glyph = (glyph + delta) & 0xffff
                    if glyph:
                        covered.add(code)
        elif fmt == 12:
            groups = struct.unpack('>I', buf[sub + 12:sub + 16])[0]
            for g in range(groups):
                base = sub + 16 + g * 12
                start, end = struct.unpack('>II', buf[base:base + 8])
                for code in range(start, min(end, start + 70000) + 1):
                    covered.add(code)
    return covered


def tokens_data():
    return json.loads(TOKENS.read_text(encoding='utf-8'))


def brand_fonts():
    """{role: Path} — كل خطوط الريل من brand/tokens.json، مفيش مسار برّه brand/."""
    data = tokens_data()
    block = data.get('reel') or {}
    out = {}
    for role, spec in block.items():
        if not isinstance(spec, dict):
            continue
        rel = spec.get('file')
        if not rel:
            continue
        path = ROOT / rel
        if not path.exists():
            raise SystemExit('الخط %s (role %s) مش موجود: %s' % (spec.get('family'), role, rel))
        out[role] = path
    return out


def font_for(role):
    fonts = brand_fonts()
    if role not in fonts:
        raise SystemExit('role غير معروف: %s — المتاح: %s' % (role, '، '.join(sorted(fonts))))
    return fonts[role]


# ---------------------------------------------------------------- الكابشن
def check_caption(caption_path, role='reel-display', font_path=None):
    path = Path(caption_path)
    if not path.exists():
        raise SystemExit('مفيش كابشن: %s' % path)
    font = Path(font_path) if font_path else font_for(role)
    covered = read_cmap(font)
    lines = [l.strip() for l in path.read_text(encoding='utf-8').splitlines() if l.strip()]
    errors = []
    if not lines:
        errors.append('الملف فاضي — مفيش ولا سطر.')
    for i, raw in enumerate(lines, 1):
        # «~» = آية (خط المصحف)، «-» = سطر للتزامن بس
        verse = raw.startswith('~')
        body = raw.lstrip('~-').strip()
        text = ' '.join(part.strip() for part in body.split('|') if part.strip())
        target = read_cmap(font_for('reel-verse')) if verse else covered
        missing = sorted({ch for ch in text if ch.strip() and ord(ch) not in target})
        if missing:
            codes = '، '.join('U+%04X (%s)' % (ord(c), c) for c in missing)
            errors.append('سطر %d: حروف/رموز مش في الخط (%s) وهتطلع مربعات أو تراكب: %s'
                          % (i, font.name, codes))
    return errors


# ---------------------------------------------------------------- المخرج
def probe(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(path)],
                         capture_output=True, text=True)
    if out.returncode:
        raise SystemExit('ffprobe فشل على %s: %s' % (path, out.stderr.strip()[-400:]))
    return json.loads(out.stdout)


def check_video(path):
    info = probe(path)
    video = next((s for s in info['streams'] if s.get('codec_type') == 'video'), None)
    audio = next((s for s in info['streams'] if s.get('codec_type') == 'audio'), None)
    errors = []
    if not video:
        return ['مفيش مسار فيديو في الملف.']
    for key, got, want in (
        ('width', video.get('width'), SPEC['width']),
        ('height', video.get('height'), SPEC['height']),
        ('r_frame_rate', str(video.get('r_frame_rate')), SPEC['fps']),
        ('codec_name', video.get('codec_name'), SPEC['vcodec']),
        ('pix_fmt', video.get('pix_fmt'), SPEC['pix_fmt']),
    ):
        if got != want:
            errors.append('الفيديو: %s = %s، المطلوب %s' % (key, got, want))
    if not audio:
        errors.append('مفيش مسار صوت — الريل لازم يطلع بصوت.')
    else:
        if audio.get('codec_name') != SPEC['acodec']:
            errors.append('الصوت: %s، المطلوب %s' % (audio.get('codec_name'), SPEC['acodec']))
        if int(audio.get('sample_rate') or 0) != SPEC['sample_rate']:
            errors.append('الصوت: %s Hz، المطلوب %s Hz' % (audio.get('sample_rate'), SPEC['sample_rate']))
    return errors


def loudness(path):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-af',
                          'loudnorm=I=%s:TP=-1.5:print_format=json' % LUFS_TARGET, '-f', 'null', '-'],
                         capture_output=True, text=True)
    text = out.stderr
    start = text.rfind('{')
    end = text.rfind('}')
    if start < 0 or end < 0:
        raise SystemExit('loudnorm مارجّعش قياس: %s' % text[-400:])
    data = json.loads(text[start:end + 1])
    return {'integrated': float(data['input_i']), 'true_peak': float(data['input_tp']),
            'lra': float(data['input_lra'])}


def check_loudness(path):
    measured = loudness(path)
    errors = []
    if abs(measured['integrated'] - LUFS_TARGET) > LUFS_TOL:
        errors.append('الجهارة %.1f LUFS، المطلوب %.0f ±%.1f (خلط بـmix_reel.py مش ffmpeg بإيد)'
                      % (measured['integrated'], LUFS_TARGET, LUFS_TOL))
    if measured['true_peak'] > TRUE_PEAK_MAX:
        errors.append('الذروة %.1f dBTP، لازم ≤ %.1f' % (measured['true_peak'], TRUE_PEAK_MAX))
    return errors, measured


def check_silent(path):
    """صوت ساكت = الملف بيبان سليم ومفيش كلام. الحالة اللي Hyperframes مسكها."""
    out = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-af',
                          'volumedetect', '-f', 'null', '-'], capture_output=True, text=True)
    stats = {}
    for line in out.stderr.splitlines():
        for key in ('mean_volume', 'max_volume'):
            if '[Parsed_volumedetect_0 @ ' in line and key + ':' in line:
                stats[key] = float(line.split(key + ':')[1].split('dB')[0].strip())
    if 'mean_volume' not in stats:
        return ['مقدرتش أقيس مستوى الصوت — الملف مفيهوش صوت؟'], stats
    errors = []
    if stats['mean_volume'] < SILENT_MEAN_DB:
        errors.append('متوسط الصوت %.1f dB — ساكت (الحد %.0f)' % (stats['mean_volume'], SILENT_MEAN_DB))
    if stats['max_volume'] < SILENT_MAX_DB:
        errors.append('أعلى صوت %.1f dB — مفيش كلام مسموع (الحد %.0f)' % (stats['max_volume'], SILENT_MAX_DB))
    return errors, stats


def check_brand(extra_files=None):
    """مفيش خط في المسار اليدوي من برّه brand/tokens.json — أي مسار، مش /downloads بس."""
    errors = []
    fonts = brand_fonts()
    if not fonts:
        return ['brand/tokens.json مفيهوش بلوك "reel" — الخطوط مش معرّفة.']
    allowed = {p.resolve() for p in fonts.values()}
    scripts = sorted((ROOT / 'tools' / 'pipeline').glob('*.py')) + [ROOT / 'reel' / 'anim.py']
    for script in list(scripts) + [Path(f) for f in (extra_files or [])]:
        if not script.exists() or script.resolve() == Path(__file__).resolve():
            continue
        for num, line in enumerate(script.read_text(encoding='utf-8').splitlines(), 1):
            if '.ttf' not in line and '.otf' not in line:
                continue
            if line.strip().startswith('#'):
                continue
            for token in line.replace('"', ' ').replace("'", ' ').replace(',', ' ').replace(')', ' ').replace('(', ' ').split():
                if not token.endswith(('.ttf', '.otf')) or token in ('.ttf', '.otf'):
                    continue
                # أي مسار — نسبي للريبو أو مطلق — لازم يوصل لملف معرّف في tokens
                candidate = Path(token) if token.startswith('/') else (ROOT / token.lstrip('./'))
                if candidate.resolve() not in allowed:
                    errors.append('%s:%d: خط من برّه brand/tokens.json: %s'
                                  % (script.relative_to(ROOT) if ROOT in script.resolve().parents else script.name, num, token))
    return errors


# ---------------------------------------------------------------- CLI
def report(title, errors, ok_note):
    if errors:
        for e in errors:
            print('✗ %s' % e, file=sys.stderr)
        print('\n%s: %d خطأ — التسليم موقوف.' % (title, len(errors)), file=sys.stderr)
        return 1
    print('✓ %s — %s' % (title, ok_note))
    return 0


def self_test():
    """اختبار حقيقي على ملفات الخطوط: لازم يمسك ﷺ في Tajawal ويسيبه في Naskh."""
    problems = []
    taj = ROOT / 'reel' / 'assets' / 'fonts' / 'Tajawal-ExtraBold.ttf'
    naskh = ROOT / 'reel' / 'assets' / 'fonts' / 'NotoNaskhArabic-Bold.ttf'
    if taj.exists():
        covered = read_cmap(taj)
        if 0x627 not in covered:
            problems.append('قارئ cmap مش لاقي الألف في Tajawal — القارئ نفسه بايظ')
        if 0xFDFA in covered:
            problems.append('Tajawal فيه ﷺ — الاختبار مبني على إنه مش فيه، راجع الملف')
    if naskh.exists():
        covered = read_cmap(naskh)
        if 0xFDFA not in covered:
            problems.append('Naskh مش فيه ﷺ — الاختبار مبني على إنه فيه')
    # الكابشن: ﷺ في Tajawal لازم يقع
    import tempfile
    with tempfile.NamedTemporaryFile('w', suffix='.txt', delete=False, encoding='utf-8') as fh:
        fh.write('صلى الله عليه وسلم ﷺ\n')
        tmp = fh.name
    try:
        errors = check_caption(tmp, role='reel-display')
        if not errors:
            problems.append('بوابة الكابشن ما مسكتش ﷺ في Tajawal')
        errors = check_caption(tmp, role='reel-verse')
        if errors:
            problems.append('بوابة الكابشن رفضت ﷺ في Naskh وهو موجود فيه: %s' % errors)
    finally:
        os.unlink(tmp)
    # اختبار سلبي لكل بوابة: نولّد ملف بايظ ونتأكد إن البوابة بترفضه
    import subprocess as sp
    import tempfile
    work = tempfile.mkdtemp(prefix='gates-test-')
    def gen(name, args):
        path = os.path.join(work, name)
        r = sp.run(['ffmpeg', '-y', '-v', 'error'] + args + [path], capture_output=True, text=True)
        return path if r.returncode == 0 else None
    try:
        # فيديو ٦٤٠×٤٨٠ بصوت ساكت تمامًا
        small = gen('small.mp4', ['-f', 'lavfi', '-i', 'color=c=black:s=640x480:r=25:d=2',
                                  '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-shortest',
                                  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac'])
        if small:
            if not check_video(small):
                problems.append('بوابة المخرج ما رفضتش 640×480 h264/aac 44.1k')
            silent_errors, _ = check_silent(small)
            if not silent_errors:
                problems.append('بوابة الصوت الساكت ما رفضتش ملف بصوت ساكت')
        # ملف صوته عالي جدًا (نغمة كاملة) — بوابة الجهارة لازم ترفضه
        loud = gen('loud.m4a', ['-f', 'lavfi', '-i', 'sine=frequency=440:duration=2',
                                '-af', 'volume=0dB', '-c:a', 'aac'])
        if loud:
            errors, _ = check_loudness(loud)
            if not errors:
                problems.append('بوابة الجهارة ما رفضتش ملف مش مطبّع (نغمة كاملة)')
        # بوابة الخطوط: أي مسار خط مش في tokens
        bad = os.path.join(work, 'bad.py')
        open(bad, 'w', encoding='utf-8').write('a = "/tmp/somefont.ttf"\nb = "reel/assets/fonts/SomeOther.ttf"\n')
        if len(check_brand(extra_files=[bad])) < 2:
            problems.append('بوابة الخطوط ما مسكتش مسارين برّه brand/tokens.json')
    finally:
        import shutil
        shutil.rmtree(work, ignore_errors=True)
    return problems


def main(argv):
    if not argv or argv[0] in ('-h', '--help'):
        print(__doc__)
        return 0 if argv else 2
    cmd = argv[0]
    if cmd == '--self-test':
        problems = self_test()
        if problems:
            for p in problems:
                print('✗ %s' % p, file=sys.stderr)
            print('\nالاختبار وقع: %d' % len(problems), file=sys.stderr)
            return 1
        print('✓ الاختبار عدّى — البوابات بتشوف اللي المفروض تشوفه')
        return 0
    rest = argv[1:]
    caption = None
    if '--caption' in rest:
        i = rest.index('--caption')
        caption = rest[i + 1]
        del rest[i:i + 2]
    role = 'reel-display'
    if '--role' in rest:
        i = rest.index('--role')
        role = rest[i + 1]
        del rest[i:i + 2]
    if cmd == 'brand':
        return report('خطوط المسار اليدوي', check_brand(), 'كلها من brand/tokens.json')
    if cmd == 'caption':
        if not rest:
            raise SystemExit(__doc__)
        return report('بوابة الخط (cmap)', check_caption(rest[0], role=role),
                      'كل حرف موجود في الخط')
    if not rest:
        raise SystemExit(__doc__)
    target = rest[0]
    if cmd == 'video':
        return report('بوابة المخرج (ffprobe)', check_video(target), '1080×1920 · 30fps · h264/yuv420p · aac 48kHz')
    if cmd == 'loudness':
        errors, m = check_loudness(target)
        return report('بوابة الجهارة', errors, '%.1f LUFS · ذروة %.1f dBTP' % (m['integrated'], m['true_peak']))
    if cmd == 'silent':
        errors, s = check_silent(target)
        return report('بوابة الصوت الساكت', errors,
                      'متوسط %.1f dB · أعلى %.1f dB' % (s.get('mean_volume', 0), s.get('max_volume', 0)))
    if cmd == 'all':
        errors = []
        if caption:
            errors += check_caption(caption, role=role)
        errors += check_video(target)
        loud_errors, m = check_loudness(target)
        errors += loud_errors
        silent_errors, s = check_silent(target)
        errors += silent_errors
        errors += check_brand()
        return report('بوابات المسار اليدوي', errors,
                      'الكابشن والمخرج والجهارة والصوت والخطوط عدّوا (%.1f LUFS)' % m['integrated'])
    raise SystemExit(__doc__)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
