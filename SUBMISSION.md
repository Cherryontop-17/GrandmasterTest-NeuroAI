# Devpost submission — ready to paste

> Every number below is copied from `experiment/results/summary.json`.

## Title
The Grandmaster Test

## Tagline
We ran the 1973 chess-memory experiment that discovered "chunking" on AI vision models. Do they remember like a grandmaster's brain?

## Description (Inspiration · What it does · How we built it)

**Inspiration.** In 1973 Chase and Simon showed chess positions to a master, a club player and a beginner for five seconds. The master rebuilt about 90% of the pieces; the beginner about a third. Then they scrambled the same pieces across the board and the master collapsed to the beginner's level. That one control condition proved that expert memory is made of learned patterns, "chunks", not a bigger memory. Fifty years later, AI vision models have seen millions of images, chess diagrams included. I wanted to know whether they carry the same signature.

**What it does.** The Grandmaster Test re-runs the experiment on AI, unchanged in spirit: 60 real Lichess middle-game positions, each paired with a scrambled twin of the same pieces, rendered at three levels of blur (our stand-in for a shorter glance), shown to vision-language models that must reconstruct the board. We measure the *chunking gap* (real − scrambled), whether it grows with blur, and whether mistakes on scrambled boards drift toward "typical" squares, the normalization bias people show. Two no-vision baselines bound what a chess prior alone can do. The website lets anyone take the same five-second test and see where they land against the AI and the published human results.

**How we built it.** Python pipeline (python-chess, Pillow, SciPy): Lichess open-database download with recorded SHA-256 and filters, matched random controls, deterministic rendering, model calls with disk caching and polite retries, paired bootstrap statistics, charts, and JSON export. Website in Vite + React + Tailwind + Framer Motion with a drag-and-drop/keyboard board, Recharts charts with data tables, and an axe-clean WCAG AA pass. One command reproduces everything.

## Neuroscience + AI connection
Chunking is a cornerstone of cognitive neuroscience: it explains how a fixed short-term memory (~7 items) holds ~25 pieces, underlies later theories of templates and long-term working memory, and has been replicated across expertise domains. Its behavioural signature, real-vs-random advantage that depends on viewing conditions, is a clean probe we can point at any system. Here it becomes an evaluation for AI: a model that leans on learned patterns will show the gap and the normalization bias; a model that reads pixels one by one will not.

## Methodology
- 60 real positions (both players ≥1800, 16–26 pieces) + 60 matched scrambled twins; square-frequency map from 1,500 separate games.
- Three image conditions: clear; medium (160 px → 512 px, blur 1.0); heavy (96 px → 512 px, blur 2.0).
- Models (all free tier): Gemini 3.5 Flash-Lite and Gemini 3.1 Flash-Lite in full; Gemini 3 Flash (full-size) as a growing pilot, because its free tier allows 20 images a day. Same prompt, temperature 0, no hidden reasoning.
- Baselines: typical-squares (piece list only, no image) and random placement.
- Score: % of pieces on exactly the right square. 95% bootstrap CIs, paired Wilcoxon tests.

## Results
- Typical-squares baseline (no vision): 36.2% real vs. 7.3% scrambled, gap +28.9 pp (95% CI +25.2 to +32.7). Random placement: ≈6% on both. So a chess prior alone is worth roughly novice level on real boards and nothing on scrambled ones.
- Gemini 3.5 Flash-Lite: 78.6% real / 62.3% scrambled on clear images; gap +16.3 pp clear → +15.3 pp heavy (change −1.0 pp, 95% CI −9.7 to +7.7: the gap does not grow with blur). Normalization on clear images: error typicality 0.61 vs. 0.56 chance (p < 0.001; 37% of errors on top-quartile squares vs. 25% chance), fading to null under heavy blur (0.57, p = 0.44).
- Chunks (Flash-Lite, real boards, clear): guarded pieces recalled 79.1% vs. lone pieces 73.5% (+6.3 pp, CI −3.6 to +16.1, null); coherence +11.6 pp (CI +2.1 to +22.2), so partners are forgotten together, but less so than for the no-vision prior (+26 pp). Gemini 3 Flash: run in progress.
- Human reference (quoted): Masters 92.3% / 21.1%, Experts 64.5% / 17.7% (Gobet & Simon 1996); novices ≈33%, everyone ≈3–4 pieces on random boards (Simon & Chase 1973).

## Impact
A fifty-year-old experiment turns into a reusable AI evaluation: does a model generalize from what is in the image, or fill in from what it expects? That question matters wherever AI reads images of things with strong priors, radiology, documents, maps, where "normalizing" an unusual input is exactly the dangerous error. The method is cheap, reproducible, and comes with human baselines already published.

## Links
- Demo: https://cherryontop-17.github.io/GrandmasterTest-NeuroAI/
- Code: https://github.com/Cherryontop-17/GrandmasterTest-NeuroAI

---

## 2-minute video script (with screen directions)

| # | Voiceover (≈ 20 s each) | On screen |
|---|---|---|
| 1 | "In 1973, two psychologists showed chess masters a position for five seconds. Masters rebuilt it almost perfectly. Beginners got a third." | Website hero: pieces appear, 5-second ring, pieces vanish. |
| 2 | "Then they scrambled the same pieces. The masters collapsed to the beginners' level. That experiment discovered chunking: experts remember patterns, not pieces." | Scroll so the hero board shatters; land on the Science section, chunks lighting up. |
| 3 | "So I asked: do AI vision models chunk like a brain? I rebuilt the experiment: sixty real positions, sixty scrambled twins with identical pieces, three levels of blur as the AI's version of a shorter glance." | Methods section: the three sample images; the Mermaid diagram from the README. |
| 4 | "Before any AI, two baselines. A model that only knows the piece list and puts each piece where it usually goes scores 36% on real boards, novice level, and 7% on scrambled ones. That is the ceiling for pure chess prior." | Results: accuracy chart on Clear with baseline bars; hover the tooltip. |
| 5 | "Gemini read 79% of a real board and 62% of a scrambled one: a real chunking gap, but one that did not grow with blur. Its mistakes drifted toward typical squares on clear images, like a person’s, and vanished into noise under heavy blur." | Results: flip the tabs Clear → Medium → Heavy; the gap chart; the normalization heatmap for the white king. |
| 6 | "Side by side: the brain and the AI." (One sentence on match or mismatch.) | Brain vs. AI card. |
| 7 | "You can try it yourself. Five seconds. Rebuild the board. See where you land against the AI and the masters." | Brain test: start a real board, drag two or three pieces, hit Check, show the comparison bars. |
| 8 | "Everything is reproducible with one command, every model answer is cached, and the limits are spelled out: sixty positions, one prompt, and a matching pattern is not a matching mechanism. Thanks for watching." | Terminal running `python run_all.py --until score`; then the Limitations section; end on the title. |
