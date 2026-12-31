#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""يخلي الغلاف المعتمد أول فريم في الفيديو (لتيك توك ومنصات بتاخد أول فريم).

الطريقة: فريم واحد (١/٣٠ ث) من صورة الغلاف بيتحط قبل الفيديو الأصلي، والصوت
بيتنقل زي ما هو (copy). الناتج بيخرج بنفس مدة الأصل ونفس عدد الفريمات بالظبط
(بيقصّ على -frames:v بعد الدمج، وبيتحقق بـffprobe)، لكن **الصورة بتتأخر فريم
واحد (٣٣ms عند ٣٠fps) عن الصوت** لأن الغلاف واخد مكان الفريم الأول. الإزاحة دي
مقاسة ومقصودة، مش صفر.

الفريم الزيادة مش باين للمشاهد لكن المنصة بتقراه كأول فريم.

ليه: TikTok publishing API مبياخدش صورة غلاف — بياخد فريم بزمن
(`thumbnailOffset`). فبدل ما الغلاف يضيع، الفيديو نفسه بيبدأ بالغلاف
و`thumbnailOffset` بيفضل ٠.

الاستخدام:
    python3 cover_first.py reel.mp4 cover.png out.mp4
"""
import json
import os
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

    # الخطوة ١: فيديو بس — فريم الغلاف + الأصل، مقصوص على نفس عدد فريمات الأصل.
    tmp_video = out + '.video.mp4'
    cmd = [
        'ffmpeg', '-y', '-i', cover, '-i', video,
        '-filter_complex',
        (f"[0:v]scale={src['w']}:{src['h']}:force_original_aspect_ratio=increase,"
         f"crop={src['w']}:{src['h']},setsar=1,fps={src['fps']},trim=end_frame=1,setpts=PTS-STARTPTS[c];"
         f"[1:v]setsar=1[v];[c][v]concat=n=2:v=1:a=0[vout]"),
        '-map', '[vout]', '-an',
        '-frames:v', str(src['frames']),
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
        tmp_video,
    ]
    subprocess.run(cmd, check=True)

    # الخطوة ٢: نركّب صوت الأصل زي ما هو (copy) — كده الصوت ما بيتقصّش ومدة
    # الحاوية بتفضل مدة الأصل (الصوت في الريل أطول من الفيديو: ١٧٫٦٠٠ مقابل ١٧٫٥٣٣).
    mux = ['ffmpeg', '-y', '-i', tmp_video, '-i', video,
           '-map', '0:v:0', '-map', '1:a?', '-c', 'copy', '-movflags', '+faststart', out]
    subprocess.run(mux, check=True)
    os.remove(tmp_video)

    got = probe(out)
    print(f"الناتج: {got['frames']} فريم · {got['duration']:.3f} ث")
    if got['frames'] != src['frames']:
        sys.exit(f"فشل: عدد الفريمات مختلف ({got['frames']} بدل {src['frames']})")
    if abs(got['duration'] - src['duration']) > 0.001:
        sys.exit(f"فشل: المدة اختلفت ({got['duration']:.3f} بدل {src['duration']:.3f})")
    print('الغلاف بقى أول فريم — نفس المدة ونفس عدد الفريمات')

if __name__ == '__main__':
    if len(sys.argv) != 4:
        sys.exit('الاستخدام: cover_first.py <video> <cover.png> <out.mp4>')
    main(*sys.argv[1:])
