# مولّد تصاميم «رمضان كريم» — template generator

One code-based design system that produces every size the project needs, from
one design. No template is drawn twice, and no size drifts from another: the
same plan renders at 1080×1350, 1080×1080, 1080×1920, 1200×630, the two page
covers, the thumbnail and the channel banner.

Python 3 + Pillow only. No network, no npm, no build step. Fonts come from
`fonts/` (the repo's own OFL set), the logo is the owner's original file used
exactly as drawn.

## Run

    python3 gen/render.py --all                      # every family, variant and canvas
    python3 gen/render.py --family night --variant A --canvas post
    python3 gen/check.py                             # cross-size checks
    python3 gen/sheet.py                             # contact sheets -> out/sheets/

Output: `out/<family>-<variant>-<canvas>.png` plus `out/manifest/<same>.json`,
which records every block's position, type size in `u` and how much it had to
shrink to fit.

## The five families

| key | family | character |
|---|---|---|
| `night` | ليل | gradient night sky, star field, hairline frame; the crescent is the hero |
| `lantern` | فانوس | hanging lanterns with warm light pools, mihrab arch around the text |
| `khayamiya` | خيامية | appliqué bands of eight-point stars, corner medallions, inner panel |
| `manuscript` | مخطوطة | dark paper grain, gold flourishes, double rule frame |
| `geometric` | هندسي | disc and concentric arcs, counter inside a ring, corner brackets |

Each family carries four variants across the same four axes: **background**,
**crescent and ornament**, **typography** (El Messiri / Cairo / Amiri / Noto
Naskh for the headline and the eyebrow) and **colour** (four green-and-gold
palettes, never a second accent). The brand wordmark is outside those axes: it
is Lalezar in every family, every variant and every size.
5 families × 4 variants × `--seed` is the pool the 60 days of posts draw from.

## The brand lockup

The name is set on two lines, both in Lalezar: «رمضان» on top, «كريم» directly
under it at **80%** of its size, the two centred on each other. The owner's
logo sits beside the lockup, on the same optical centre, never above it, so the
pair reads as one brand block and leaves the vertical room to the crescent and
the headline. The size and the gap live in `families.py` as `brand_ratio` and
`brand_gap`; `compose.b_brand` draws it and records the shape.

`check.py` holds that shape on every render, and not only as a config value:
it fails when the wordmark is not Lalezar, when the manifest does not say two
lines, when «كريم» is not 0.80 of «رمضان», and when the rendered pixels do not
show two separate bands of ink inside the brand box (that last one caught a
lantern hanging over the wordmark in the banner).

## The six size families

| canvas | size | where |
|---|---|---|
| `post` | 1080×1350 | page post, group post, Instagram feed |
| `square` | 1080×1080 | groups, WhatsApp |
| `story` | 1080×1920 | story, reel cover, TikTok cover, Short, highlight |
| `og` | 1200×630 | link preview (WhatsApp, Telegram, Facebook) |
| `cover_desktop` / `cover_mobile` | 1640×856 / 820×312 | Facebook page cover |
| `thumb` / `banner` | 1280×720 / 2048×1152 | YouTube thumbnail, channel banner |

Safe areas are declared per canvas in `gen/canvases.py`: the page cover's
profile-photo block, the banner's 1546×423 mobile/TV band, the thumbnail's
duration badge.

## One design, every size

Everything is measured in `u` = 1/100 of the canvas short side. `gen/plan.py`
places the blocks in `u`, so type, logo, ornament and frame keep the same
proportions everywhere; only the arrangement changes with aspect ratio. The
mode tables in `tokens.SCALE` and `plan.RHYTHM` are the only place a size is
allowed to differ.

`gen/check.py` proves it on every render: counter always larger than the
headline, nothing shrunk below 90% to fit, every block inside its safe area,
no two blocks in one column colliding, and identical palette / type set /
ornament / logo size in `u` at all eight sizes.

## The crescent

`assets/crescent.svg` is the approved artwork and the only crescent source:
the generator never draws one. It carries its own gradient, so nothing adds a
fill or opacity to it, and it is never placed below 90 px. It is rasterised
once into `assets/crescent-448.png` so the generator stays Pillow-only:

    python3 assets/rasterize_svg.py assets/crescent.svg 448 assets/crescent-448.png

Run that again only if the SVG changes.

## Files

    gen/tokens.py      colour, type, scale — the design DNA
    gen/canvases.py    the eight canvases and their safe areas
    gen/plan.py        layout planner: blocks and geometry in `u`
    gen/compose.py     shared block renderer (brand, headline, counter, url…)
    gen/families.py    the five families and their variants
    gen/paint.py       gradients, glows, stars, lanterns, arches, gold type
    gen/assets.py      the canonical crescent loader
    gen/content.py     placeholder copy for the sheets
    gen/render.py      CLI
    gen/check.py       cross-size checks
    gen/sheet.py       contact sheets

## Rules this follows

Green background, gold foreground, no second accent; the logo untouched;
Arabic-Indic digits; every number matches the live counter (the number in
`content.py` is a placeholder); nothing here publishes or posts anything.
