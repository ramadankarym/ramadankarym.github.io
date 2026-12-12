# حلقة ١ — كارت النهاية (closing card)

`build_endcard6.py` renders the approved Episode 1 closing card: «رمضان كريم» in
El Messiri at weight 700, gold gradient and glow, the URL centred, the production
credit beneath it, everything else as in the manuscript frame.

    python3 build_endcard6.py      # -> out/endcard-v6.png (1080x1920)

Every path resolves relative to this folder: fonts from `../fonts` (override with
`EP1_FONTS`), the logo from `../logo320.png`, output to `./out` (override with
`EP1_OUT`). It imports the shared helpers `manuscript.py` and `build2.py` from the
parent folder unchanged and does not modify them, so earlier renders still
reproduce.

`endcard-v6.png` is the approved still. Re-running the script reproduces it byte
for byte: SHA-256 `2a040a376fa45d77f04c8b22ec6a316795265ece0de1f27261e4037c8e00c587`.

`assemble5.py`, the ffmpeg assembly step used alongside this card, is deliberately
not committed: it reads a private work directory, a music track, a voice
recording and the rendered video, none of which belong in the repo.
