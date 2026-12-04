# The World Today — Friday 4 December 2026

A hand-drawn newspaper page that sums up the world's news of Friday
4 December 2026 in one image. Pure Node 22, no dependencies, no network.
`main.ts` draws a deterministic 1024×1024 PNG and writes it to
`$MAKEFUN_OUTPUT_DIR/entry.png`.

## What's on the page

- **Hero — KIM HEADS HOME.** North Korea's leader ends his first state
  visit to China in 44 years (Beijing and Tianjin, 1–3 Dec) and returns
  to Pyongyang by train early on 4 Dec (KCNA). Drawn as a night cruise
  on the Haihe River in Tianjin, with the Tianjin Eye ferris wheel.
- **World map** with the day's places marked: Beijing, Seoul, Kyiv, Gaza,
  Riyadh, Delhi, Geneva, Oslo, Mexico City, Ankara, Nairobi, Jakarta.
- **The day in UTC** — four day-parts, from the night in Asia to the
  evening in the Americas.
- **12 story panels, 36 dated briefs** — Ukraine, Gaza, the Middle East,
  India, Nvidia, markets, chess, climate, quakes, Nobel & law, science,
  the wider world. Every brief carries the date it was first reported.
- **Editor's note — honest dates.** Most stories were first reported on
  3 Dec, some on 1–2 Dec; each is dated in the image. Only Kim's return
  home was first reported on 4 Dec. Government and military claims are
  attributed, not endorsed.

43 stories · 12+ regions · 13 hand-drawn scenes · no photographs.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Two runs write byte-identical PNGs (34,087 bytes, 1024×1024, under 1 MiB).

## License

MIT — see LICENSE.
