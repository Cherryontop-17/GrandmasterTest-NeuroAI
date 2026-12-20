# The Grandmaster Test — Does AI remember like a human brain?

*A NeuroAI Hackathon project. One config file drives everything: [`project_config.json`](project_config.json).*

## Abstract

In 1973 Chase and Simon showed that chess masters can rebuild a briefly seen position far better than novices, but only when the position comes from a real game; with the same pieces placed at random their advantage mostly disappears. This is the classic evidence that expert memory is built from learned patterns ("chunks"). We re-run that experiment on AI vision models. Sixty real Lichess middle-game positions are each paired with a scrambled twin made of the same pieces, rendered at three levels of image degradation (our analogue of a shorter glance), and shown to vision-language models that must reconstruct the board as FEN. We measure recall accuracy, the **chunking gap** (real − scrambled) and how it changes with degradation, and **normalization errors** (do mistakes on scrambled boards drift toward squares typical in real games?). Two no-vision baselines bound what a chess *prior* alone can achieve. All statistics use paired bootstrap confidence intervals, and the whole pipeline reruns with one command.

## The question

Do AI vision models chunk like the human brain? If they read real-game boards much better than scrambled ones, and the gap grows as the image degrades, they are relying on learned patterns like a grandmaster. If their errors on scrambled boards land on typical squares, they share a human memory bias. Either answer is informative.

## Method

```mermaid
flowchart LR
  A[Lichess open DB<br/>2013-01, CC0] -->|filter: both ≥1800 Elo,<br/>no bullet, ply 30–70,<br/>16–26 pieces| B[60 real positions]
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

**Positions.** Downloaded file, SHA-256 and every filter are recorded in `experiment/data/positions.json → provenance`. Scrambled controls keep both kings non-adjacent and no pawns on ranks 1/8.

**Glance conditions** (`experiment/results/render_settings.json`): clear; medium = downscale to 160 px, back to 512 px, Gaussian blur 1.0, contrast 0.9; heavy = 96 px, blur 2.0, contrast 0.75.

| Clear | Medium | Heavy |
|---|---|---|
| ![](web/public/samples/real_clear.png) | ![](web/public/samples/real_medium.png) | ![](web/public/samples/real_heavy.png) |

**Models.** Configured in `project_config.json`, all on Google's free tier. Full runs: Gemini 3.5 Flash-Lite and Gemini 3.1 Flash-Lite (one generation apart). Pilot: Gemini 3 Flash, the full-size model, whose free tier allows 20 requests per day, so it is marked `pilot_only` and grows by 20 images each time `python run_all.py --pilot` is run; charts label it with the number of boards covered. Claude, GPT and Llama slots exist and run if a key is present in `experiment/.env`. Same prompt for all, temperature 0, every response cached under `experiment/cache/` by content hash, polite retry with back-off on 429/5xx.

**Baselines.** *Typical squares*: knows only the piece list; assigns pieces to their most frequent real-game squares (Hungarian assignment). *Random placement*: 50 random draws per board.

**Metrics.** Recall = share of target pieces whose exact square holds the same piece. Chunking gap = real − scrambled, paired by position. Gap trend = heavy gap − clear gap. Normalization = mean typicality percentile of wrong placements on scrambled boards vs. the scrambled boards' own typicality (≈0.5). 95% bootstrap CIs (4,000 resamples), Wilcoxon signed-rank for paired differences, one-sample t-test for normalization. **Chunk analysis** (new): each piece on a real board is *chunked* if it is bound to a same-colour piece by a defence relation (it guards, or is guarded by, a piece of its colour), otherwise *isolated*; we compare recall of the two groups and measure *coherence*, P(partner recalled | piece recalled) − P(partner recalled | piece missed), which is large when chunks are remembered as units (`experiment/src/grandmaster/chunks.py`).

## Results

| Model | Condition | Real | Scrambled | Gap (95% CI) |
|---|---|---|---|---|
| Gemini 3.5 Flash-Lite | clear | 78.6% | 62.3% | +16.3 pp (+9.1, +23.6) |
| Gemini 3.5 Flash-Lite | medium | 78.6% | 65.3% | +13.3 pp (+5.5, +21.4) |
| Gemini 3.5 Flash-Lite | heavy | 74.5% | 59.2% | +15.3 pp (+9.0, +21.6) |
| Gemini 3 Flash | | *run in progress* | | |
| Typical-squares baseline (no vision) | all | 36.2% | 7.3% | +28.9 pp (+25.2, +32.7) |
| Random placement | all | 5.9% | 6.0% | −0.1 pp (−0.3, +0.1) |

![accuracy](experiment/results/charts/accuracy_by_condition.png)
![gap](experiment/results/charts/chunking_gap.png)
![chunks](experiment/results/charts/chunk_recall.png)
![human](experiment/results/charts/human_reference.png)

Gemini shows a clear real-board advantage that does **not** grow with blur (heavy − clear = −1.0 pp, CI −9.7 to +7.7), normalizes errors toward typical squares on clear images (p < 0.001) but not under heavy blur, and recalls chunk partners together only weakly (coherence +11.6 pp, CI +2.1 to +22.2). Plain-language reading in [FINDINGS.md](FINDINGS.md).

**Human comparison** (quoted in `experiment/data/human_reference.json`): Masters ≈92–93% on game positions vs. ≈21% on random; Experts 64.5% vs. 17.7%; novices ≈33% on game positions; everyone ≈3–4 pieces on random boards (Simon & Chase 1973; Gobet & Simon 1996).

## Human study (optional, free)

The brain test can submit anonymous scores (board id, board type, score, optional rating bracket) to a Supabase free-tier table, opt-in only. To switch it on: create a free project at supabase.com, paste `supabase/schema.sql` into its SQL editor and run it, then put the project URL and anon key in `web/.env` (see `web/.env.example`) or, for the hosted site, as repository variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Settings → Secrets and variables → Actions → Variables). Without them the study UI stays hidden. The anon key only permits inserts and reading aggregates.

## Reproduce

```bash
cd experiment
pip install -r requirements.txt
cp .env.example .env          # add any keys you have (optional)
python -m pytest -q tests     # FEN parsing + scoring tests
python run_all.py --pilot     # 10 positions through the models first
python run_all.py             # full run: data → render → models → score → charts → export
cd ../web && npm install && npm run dev   # http://localhost:5173
```

`make all`, `make pilot`, `make test` are equivalents. The Lichess download falls back to `curl` if Python's SSL store is incomplete.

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

Dark walnut/ivory theme, Fraunces display type. Sections: hero (5-second board that shatters on scroll), *Test your brain vs. AI* (drag-and-drop or keyboard, scored against AI and published humans, nothing stored), chunking explainer, results with data tables under every chart, brain-vs-AI card, methods, impact, limitations. Respects `prefers-reduced-motion`; axe-core audit: 0 violations at WCAG 2.1 AA. Hosted free on GitHub Pages: https://cherryontop-17.github.io/GrandmasterTest-NeuroAI/ (built by `.github/workflows/pages.yml` on every push).

## Sources

- Chase, W. G., & Simon, H. A. (1973). Perception in chess. *Cognitive Psychology*, 4, 55–81. (`TODO: VERIFY` exact first-trial counts; we quote the companion article below.)
- Simon, H. A., & Chase, W. G. (1973). Skill in chess. *American Scientist*, 61(4), 394–403.
- Gobet, F., & Simon, H. A. (1996). Templates in chess memory. *Cognitive Psychology*, 31, 1–40.
- Gobet, F., & Simon, H. A. (1996). Recall of rapidly presented random chess positions is a function of skill. *Psychonomic Bulletin & Review*, 3(2), 159–163. (`TODO: VERIFY` Table 1 values.)
- Lichess open database, https://database.lichess.org (CC0).

## Limitations

Small sample (60 pairs); one prompt and one rendering style; hosted models change over time; image degradation is an analogue of a brief glance, not the same thing; human numbers come from other studies with their own stimuli. We report nulls as nulls.

## Future work

Chess-specific networks (Leela/AlphaZero-style) under the same protocol; a timed human study using the website's test; photographs of physical boards; prompt-sensitivity sweeps; eye-tracking-style analysis of which squares models get right first.

## Licence

Code MIT. Data CC0 (Lichess). DejaVu Sans font under its own free licence.
