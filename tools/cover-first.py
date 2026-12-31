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
    out = subprocess.run(
        ['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
         'stream=width,height,r_frame_rate', '-of', 'json', path],
        capture_output=True, text=True, check=True).stdout
    st = json.loads(out)['streams'][0]
    num, den = st['r_frame_rate'].split('/')
    return st['width'], st['height'], f'{num}/{den}'

def main(video, cover, out):
    w, h, fps = probe(video)
    print(f'الفيديو {w}x{h} @ {fps}')
    cmd = [
        'ffmpeg', '-y', '-i', cover, '-i', video,
        '-filter_complex',
        (f'[0:v]scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},setsar=1,fps={fps},trim=end_frame=1,setpts=PTS-STARTPTS[c];'
         f'[1:v]setsar=1[v];[c][v]concat=n=2:v=1:a=0[vout]'),
        '-map', '[vout]', '-map', '1:a?',
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
        '-c:a', 'copy', '-movflags', '+faststart', out,
    ]
    subprocess.run(cmd, check=True)
    print('اتكتب', out)

if __name__ == '__main__':
    if len(sys.argv) != 4:
        sys.exit('الاستخدام: cover_first.py <video> <cover.png> <out.mp4>')
    main(*sys.argv[1:])
