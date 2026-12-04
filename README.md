# The World Today v2 — Friday 4 December 2026

A hand-drawn front page of Friday 4 December 2026, afternoon edition.
Pure Node 22, standard library only — no assets, no network, no templates.

## What changed from v1

- New hero: **KYIV FALLS SILENT** — the city holds a day of mourning for the
  13 civilians killed in the Russian strikes of 2–3 December. Flags at
  half-mast, memorial candles, golden domes under a grey sky.
- Kim's return home moves to the second scene: **KIM HOME AT DAWN**, the train
  back to Pyongyang after his first state visit to China in 44 years (KCNA).
- Fresh 4 December news: the RBI's surprise 50bp hike to 6%, Sara Duterte
  taking the witness stand, the Reuters Hormuz feature (21 tanker attacks in
  50 days), the EU's €112bn weather bill, the Co-op Live evacuation, the
  Jurong silo fire, the Woolworths ruling, Sydney's 39°C heatwave, and
  Salvadoran troops taking the Haiti port.
- Dates corrected: the Nobel chair's ouster and Carney dropping the 2030 goal
  were first reported on 3 December, not the 4th. The Syrian navy chief's
  death is kept with its cause marked as disputed, as the reports disagree.
- A "still to come" strip lists the evening's due events in UTC (Falcon 9
  Chorus and NROL-132, the US jobs report, chess game 9, the Bolton sentence)
  instead of pretending they have happened.

## Layout

Masthead, Kyiv hero, Kim at dawn, a labelled world map, a UTC timeline of
the day, ten panels of dated briefs (30 stories), an ALSO strip, the
still-to-come strip, and an honest footer that names every story first
reported on 4 December and dates the rest 1–3 December.

## Run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Writes `out/entry.png` (1024×1024, under 1 MiB). Two runs write byte-identical
files — no clock, no randomness, no network.
