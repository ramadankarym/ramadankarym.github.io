#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""يخلي الغلاف المعتمد أول فريم في الفيديو (لتيك توك ومنصات بتاخد أول فريم).

الطريقة: فريم واحد (١/٣٠ ث) من صورة الغلاف بيتحط قبل الفيديو الأصلي، والصوت
بيتنقل زي ما هو (copy) فالتزامن ما بيتغيّرش. الفريم الواحد مش باين للمشاهد
لكن المنصة بتقراه كأول فريم.

ليه: TikTok publishing API مبياخدش صورة غلاف — بياخد فريم بزمن
(`thumbnailOffset`). فبدل ما الغلاف يضيع، الفيديو نفسه بيبدأ بالغلاف
و`thumbnailOffset` بيفضل ٠.

الاستخدام:
    python3 cover_first.py reel.mp4 cover.png out.mp4
"""
import json
import subprocess
import sys

def probe(path):
    """مقاس الفيديو + معدل الفريمات + عدد الفريمات + المدة — بالملي."""
    out = subprocess.run(
        ['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_frames',
         '-show_entries', 'stream=width,height,r_frame_rate,nb_read_frames',
         '-show_entries', 'format=duration', '-of', 'json', path],
        capture_output=True, text=True, check=True).stdout
    j = json.loads(out)
    st = j['streams'][0]
    num, den = st['r_frame_rate'].split('/')
    return {
        'w': st['width'], 'h': st['height'], 'fps': f'{num}/{den}',
        'frames': int(st.get('nb_read_frames') or 0),
        'duration': float(j['format']['duration']),
    }

def main(video, cover, out):
    src = probe(video)
    print(f"الأصل: {src['w']}x{src['h']} @ {src['fps']} · {src['frames']} فريم · {src['duration']:.3f} ث")

    # الفريم الزيادة (الغلاف) + الأصل، وبعدها بنقصّ على نفس عدد فريمات الأصل
    # بالظبط — عشان المدة والتزامن ما يتغيّروش ولا فريم.
    cmd = [
        'ffmpeg', '-y', '-i', cover, '-i', video,
        '-filter_complex',
        (f"[0:v]scale={src['w']}:{src['h']}:force_original_aspect_ratio=increase,"
         f"crop={src['w']}:{src['h']},setsar=1,fps={src['fps']},trim=end_frame=1,setpts=PTS-STARTPTS[c];"
         f"[1:v]setsar=1[v];[c][v]concat=n=2:v=1:a=0[vout]"),
        '-map', '[vout]', '-map', '1:a?',
        # نفس عدد فريمات الأصل بالظبط → نفس المدة بالظبط
        '-frames:v', str(src['frames']),
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
        '-c:a', 'copy', '-movflags', '+faststart', out,
    ]
    subprocess.run(cmd, check=True)

    got = probe(out)
    print(f"الناتج: {got['frames']} فريم · {got['duration']:.3f} ث")
    if got['frames'] != src['frames'] or abs(got['duration'] - src['duration']) > 0.001:
        sys.exit(f"فشل: الناتج مختلف عن الأصل ({got['frames']} فريم/{got['duration']:.3f} ث "
                 f"بدل {src['frames']}/{src['duration']:.3f} ث)")
    print('الغلاف بقى أول فريم — نفس المدة ونفس عدد الفريمات')

if __name__ == '__main__':
    if len(sys.argv) != 4:
        sys.exit('الاستخدام: cover_first.py <video> <cover.png> <out.mp4>')
    main(*sys.argv[1:])
