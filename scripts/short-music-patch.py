import sys

p = 'tool.js'
s = open(p, encoding='utf-8').read()

old = "    audio.musicLoading = Promise.all([0, 1, 2, 3, 4].map((i) => fetch(`/music-0${i}.b64`).then((r) => r.text())))"
new = "    audio.musicLoading = Promise.all(['/music-loop.b64'].map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error('music'); return r.text(); })))"

if old not in s:
    sys.exit('loadMusic block not found; nothing changed')

s = s.replace(old, new)
open(p, 'w', encoding='utf-8').write(s)
print('tool.js patched')
