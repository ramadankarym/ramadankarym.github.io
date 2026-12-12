# حلقة ١ — صفحة المخطوطة (manuscript frame)

Scripts that build the episode-one frame and its motion clip.
Python 3 + Pillow only. No network, no other dependencies.

## Run

    python3 render_still.py      # -> out/ep1-manuscript-still.jpg
    python3 build_variant.py     # -> out/ep1-manuscript-variant-lowerthird.jpg
    python3 render_clip.py       # -> out/clipframes/*.png  (200 frames, ~45s)
    ffmpeg -framerate 25 -i out/clipframes/f%04d.png -c:v libx264 -pix_fmt yuv420p \
           -crf 18 -movflags +faststart out/ep1-manuscript-motion.mp4

Optional: `build_ep1_word.py` (hero-word still), `build_ep1_fonts.py` (the three
typeface stills), `build_ep1_alt.py` (the two superseded layout directions).
Those write into `out/` as well.

Fonts and the logo resolve relative to this folder (`fonts/`, `logo320.png`),
so the set runs from a clean checkout with no edits. Override with
`EP1_FONTS` / `EP1_OUT` if the fonts live elsewhere.

## Fonts and licences

`fonts/` holds only the families these scripts use, each with its own
unmodified `OFL.txt` from the project that publishes it. See `FONTS.md`.

## Notes

- `build2.py` is the shared text/colour helper module. Its `__main__` block
  points at a sample photo that is not part of this set; import it, do not run it.
- No music or audio anywhere: the clip is silent by design.
