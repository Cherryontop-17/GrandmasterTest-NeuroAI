# The Grandmaster Test: does AI remember like a human brain?

*A NeuroAI Hackathon project. One config file drives everything: [`project_config.json`](project_config.json).*

## Abstract

In 1973 Chase and Simon showed that chess masters can rebuild a briefly seen position far better than beginners, but only when the position comes from a real game. Put the same pieces on random squares and most of the master's advantage disappears. That result is the classic evidence that expert memory is built out of learned patterns, which they called chunks. I re-ran that experiment on AI vision models. Sixty real Lichess middle-game positions are each paired with a scrambled twin made of the same pieces, rendered at three levels of image degradation (my stand-in for a shorter glance), and shown to vision-language models that have to reconstruct the board as a FEN string. I measure recall accuracy, the **chunking gap** (real minus scrambled) and how it changes with degradation, and **normalization errors** (do mistakes on scrambled boards drift toward squares that are typical in real games?). Two baselines that never see the image show what chess knowledge alone can do. All statistics use paired bootstrap confidence intervals, and the whole pipeline reruns with one command.

## The question

Do AI vision models chunk the way a human brain does? If they read real-game boards much better than scrambled ones, and the gap grows as the image degrades, they are relying on learned patterns the way a grandmaster does. If their errors on scrambled boards land on typical squares, they share a human memory bias. Either answer tells us something.

## Method

```mermaid
flowchart LR
  A[Lichess open DB<br/>2013-01, CC0] -->|filter: both 1800+ Elo,<br/>no bullet, ply 30 to 70,<br/>16 to 26 pieces| B[60 real positions]
  B -->|same pieces,<br/>random squares| C[60 scrambled twins]
  A -->|1,500 other games| F[Square-frequency map]
  B & C --> D[Render 512px boards<br/>clear / medium / heavy blur]
  D --> E[Vision models<br/>same prompt, T=0,<br/>disk cache]
  F --> G[No-vision baseline:<br/>typical squares]
  B & C --> H[Random placement baseline]
  E & G & H --> I[Score: % pieces on exact square]
  I --> J[Chunking gap, trend with blur,<br/>normalization typicality,<br/>bootstrap CIs + Wilcoxon]
  J --> K[Charts, FINDINGS.md,<br/>web/src/data/*.json]
```

**Positions.** The downloaded file, its SHA-256 and every filter are recorded under `provenance` in `experiment/data/positions.json`. Scrambled controls keep the two kings apart and put no pawns on the first or eighth rank.

**Glance conditions** (`experiment/results/render_settings.json`): clear; medium = downscale to 160 px, back up to 512 px, Gaussian blur 1.0, contrast 0.9; heavy = 96 px, blur 2.0, contrast 0.75.

| Clear | Medium | Heavy |
|---|---|---|
| ![](web/public/samples/real_clear.png) | ![](web/public/samples/real_medium.png) | ![](web/public/samples/real_heavy.png) |

**Models.** Set in `project_config.json`, all on Google's free tier. Full run: Gemini 3.5 Flash-Lite. Pilot: Gemini 3 Flash, the full-size model. Its free tier allows 20 requests a day, so it is marked `pilot_only` and grows by 20 images every time `python run_all.py --pilot` is run; the charts label it with the number of boards covered so far. Slots for Gemini 3.1 Flash-Lite, Claude, GPT and Llama exist and run when a key is present in `experiment/.env`. Every model gets the same prompt at temperature 0, every response is cached under `experiment/cache/` by content hash, and the client backs off politely on 429 and 5xx errors.

**Baselines.** *Typical squares*: knows only the piece list and assigns each piece to the square where it most often stands in real games (Hungarian assignment). *Random placement*: 50 random draws per board.

**Metrics.** Recall is the share of target pieces whose exact square holds the same piece. The chunking gap is real minus scrambled, paired by position. The gap trend is the heavy gap minus the clear gap. Normalization is the mean typicality percentile of wrong placements on scrambled boards, compared with the scrambled boards' own typicality (about 0.5). I use 95% bootstrap confidence intervals (4,000 resamples), Wilcoxon signed-rank tests for paired differences and a one-sample t-test for normalization. **Chunk analysis**: each piece on a real board counts as *chunked* if it guards, or is guarded by, a piece of its own colour, otherwise *isolated*. I compare recall for the two groups and measure *coherence*, the probability that a piece's partner is recalled when the piece is recalled minus the same probability when the piece is missed. Coherence is large when chunks are remembered as units (`experiment/src/grandmaster/chunks.py`).

## Results

| Model | Condition | Real | Scrambled | Gap (95% CI) |
|---|---|---|---|---|
| Gemini 3.5 Flash-Lite | clear | 78.6% | 62.3% | +16.3 pp (+9.1, +23.6) |
| Gemini 3.5 Flash-Lite | medium | 78.6% | 65.3% | +13.3 pp (+5.5, +21.4) |
| Gemini 3.5 Flash-Lite | heavy | 74.5% | 59.2% | +15.3 pp (+9.0, +21.6) |
| Gemini 3 Flash (pilot, 4 boards so far) | clear | 100% | 89% | +6.3 pp (too few boards for a CI worth quoting) |
| Typical-squares baseline (no vision) | all | 36.2% | 7.3% | +28.9 pp (+25.2, +32.7) |
| Random placement | all | 5.9% | 6.0% | -0.1 pp (-0.3, +0.1) |

![accuracy](experiment/results/charts/accuracy_by_condition.png)
![gap](experiment/results/charts/chunking_gap.png)
![chunks](experiment/results/charts/chunk_recall.png)
![human](experiment/results/charts/human_reference.png)

Gemini 3.5 Flash-Lite shows a clear real-board advantage that does **not** grow with blur (heavy minus clear = -1.0 pp, CI -9.7 to +7.7). It pushes its errors toward typical squares on clear images (p < 0.001) but not under heavy blur, and it recalls chunk partners together only weakly (coherence +11.6 pp, CI +2.1 to +22.2). The plain-language version is in [FINDINGS.md](FINDINGS.md).

**Human comparison** (quoted in `experiment/data/human_reference.json`): masters about 92 to 93% on game positions and about 21% on random ones; experts 64.5% and 17.7%; novices about 33% on game positions; everyone about 3 or 4 pieces on random boards (Simon & Chase 1973; Gobet & Simon 1996).

## Human study (optional, free)

The brain test can submit anonymous scores (board id, board type, score, optional rating bracket) to a Supabase free-tier table. It is opt-in only. To switch it on: create a free project at supabase.com, paste `supabase/schema.sql` into its SQL editor and run it, then put the project URL and anon key in `web/.env` (see `web/.env.example`). For the hosted site, add them as the repository variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Settings, then Secrets and variables, then Actions, then Variables). Without them the study UI stays hidden. The anon key only allows inserts and reading aggregates.

## Reproduce

```bash
cd experiment
pip install -r requirements.txt
cp .env.example .env          # add any keys you have (optional)
python -m pytest -q tests     # FEN parsing and scoring tests
python run_all.py --pilot     # 10 positions through the models first
python run_all.py             # full run: data, render, models, score, charts, export
cd ../web && npm install && npm run dev   # http://localhost:5173
```

`make all`, `make pilot` and `make test` do the same things. The Lichess download falls back to `curl` if Python's SSL store is incomplete.

## Repository layout

```
project_config.json      title, seed, filters, conditions, models, prompt
experiment/
  run_all.py             one-command pipeline
  src/grandmaster/       data, randomize, render, baselines, models, scoring, analysis, stats, charts, export_web
  tests/                 pytest (FEN parsing, scoring, placement constraints)
  data/                  positions.json, square_frequency.json, human_reference.json, raw/
  images/{clear,medium,heavy}/   360 PNGs
  results/               scores.csv, summary.json, charts/, run_log.json
web/                     Vite + React + Tailwind + Framer Motion one-page site
FINDINGS.md  SUBMISSION.md
```

## Website

Walnut and ivory theme with a light mode, Fraunces display type. Sections: a welcome screen for first-time visitors, the hero (a five-second board that shatters as you scroll), a "start here" grid, *Test your brain vs. AI* (drag-and-drop or keyboard, scored against the AI and published humans, nothing stored), the chunking explainer, results with a data table under every chart, a brain-versus-AI card, methods, impact and limitations. A side panel answers questions about the project from the page's own data, with no API key needed. It respects `prefers-reduced-motion`, and an axe-core audit found 0 violations at WCAG 2.1 AA. Hosted free on GitHub Pages at https://cherryontop-17.github.io/GrandmasterTest-NeuroAI/ (built by `.github/workflows/pages.yml` on every push).

## Sources

- Chase, W. G., & Simon, H. A. (1973). Perception in chess. *Cognitive Psychology*, 4, 55-81. I could not get the exact first-trial counts from this paper, so I quote the companion article below.
- Simon, H. A., & Chase, W. G. (1973). Skill in chess. *American Scientist*, 61(4), 394-403.
- Gobet, F., & Simon, H. A. (1996). Templates in chess memory. *Cognitive Psychology*, 31, 1-40.
- Gobet, F., & Simon, H. A. (1996). Recall of rapidly presented random chess positions is a function of skill. *Psychonomic Bulletin & Review*, 3(2), 159-163. I could not read Table 1 directly, so its values are not quoted.
- Lichess open database, https://database.lichess.org (CC0).

## Limitations

Sixty pairs is a small sample. There is one prompt and one rendering style. Hosted models change over time. Image degradation stands in for a brief glance but is not the same thing. The human numbers come from other studies with their own stimuli. Null results are reported as null results.

## Future work

Chess-specific networks (Leela or AlphaZero style) under the same protocol; a timed human study using the website's test; photographs of physical boards; prompt-sensitivity sweeps; an analysis of which squares models get right first.

## Licence

Code MIT. Data CC0 (Lichess). DejaVu Sans font under its own free licence.
