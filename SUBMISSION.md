# Devpost submission, ready to paste

> Every number below is copied from `experiment/results/summary.json`.

## Title
The Grandmaster Test

## Tagline
I ran the 1973 chess-memory experiment that discovered "chunking" on AI vision models. Do they remember like a grandmaster's brain?

## Description (Inspiration, What it does, How I built it)

**Inspiration.** In 1973 Chase and Simon showed chess positions to a master, a club player and a beginner for five seconds. The master rebuilt about 90% of the pieces; the beginner about a third. Then they scrambled the same pieces across the board and the master dropped to the beginner's level. That one control condition proved that expert memory is made of learned patterns, "chunks", not a bigger memory. Fifty years later, AI vision models have seen millions of images, chess diagrams included. I wanted to know whether they carry the same signature.

**What it does.** The Grandmaster Test re-runs the experiment on AI with the design unchanged: 60 real Lichess middle-game positions, each paired with a scrambled twin of the same pieces, rendered at three levels of blur (my stand-in for a shorter glance) and shown to vision-language models that have to reconstruct the board. I measure the *chunking gap* (real minus scrambled), whether it grows with blur, and whether mistakes on scrambled boards drift toward typical squares, which is the normalization bias people show. Two baselines that never see the image show what chess knowledge alone can do. The website lets anyone take the same five-second test and see where they land against the AI and the published human results.

**How I built it.** A Python pipeline (python-chess, Pillow, SciPy): Lichess open-database download with a recorded SHA-256 and filters, matched random controls, deterministic rendering, model calls with disk caching and polite retries, paired bootstrap statistics, charts and JSON export. The website is Vite, React, Tailwind and Framer Motion, with a drag-and-drop and keyboard board, Recharts charts with data tables, light and dark modes, a side panel that answers questions from the page's own data, and a clean axe-core pass at WCAG AA. One command reproduces everything.

## Neuroscience and AI connection
Chunking is one of the foundations of cognitive neuroscience. It explains how a fixed short-term memory of about seven items can hold about 25 pieces, it underlies later theories of templates and long-term working memory, and it has been replicated across many kinds of expertise. Its behavioural signature, a real-versus-random advantage that depends on viewing conditions, is a clean probe that can be pointed at any system. Here it becomes an evaluation for AI: a model that leans on learned patterns will show the gap and the normalization bias; a model that reads pixels one by one will not.

## Methodology
- 60 real positions (both players rated 1800 or above, 16 to 26 pieces) plus 60 matched scrambled twins; a square-frequency map from 1,500 separate games.
- Three image conditions: clear; medium (160 px up to 512 px, blur 1.0); heavy (96 px up to 512 px, blur 2.0).
- Models (all free tier): Gemini 3.5 Flash-Lite in full; Gemini 3 Flash (the full-size model) as a growing pilot, because its free tier allows 20 images a day. Same prompt, temperature 0, no hidden reasoning.
- Baselines: typical squares (piece list only, no image) and random placement.
- Score: the percentage of pieces on exactly the right square. 95% bootstrap CIs, paired Wilcoxon tests.

## Results
- Typical-squares baseline (no vision): 36.2% real against 7.3% scrambled, gap +28.9 pp (95% CI +25.2 to +32.7). Random placement: about 6% on both. So chess knowledge alone is worth roughly novice level on real boards and nothing on scrambled ones.
- Gemini 3.5 Flash-Lite: 78.6% real and 62.3% scrambled on clear images; gap +16.3 pp clear and +15.3 pp heavy (change -1.0 pp, 95% CI -9.7 to +7.7, so the gap does not grow with blur). Normalization on clear images: error typicality 0.61 against 0.56 by chance (p < 0.001; 37% of errors on top-quartile squares against 25% by chance), fading to null under heavy blur (0.57, p = 0.44).
- Chunks (Flash-Lite, real boards, clear): guarded pieces recalled 79.1% against lone pieces 73.5% (+6.3 pp, CI -3.6 to +16.1, null); coherence +11.6 pp (CI +2.1 to +22.2), so partners are forgotten together, but less so than for the no-vision baseline (+26 pp).
- Gemini 3 Flash (pilot, 4 boards so far): 100% real and 89% scrambled on clear images, 81% and 70% under heavy blur. Too few boards to conclude anything yet; the count grows daily.
- Human reference (quoted): masters 92.3% and 21.1%, experts 64.5% and 17.7% (Gobet & Simon 1996); novices about 33%, everyone about 3 or 4 pieces on random boards (Simon & Chase 1973).

## Impact
A fifty-year-old experiment turns into a reusable AI evaluation: does a model report what is in the image, or fill in what it expects? That question matters wherever AI reads images of things with strong priors, such as radiology, documents and maps, where "normalizing" an unusual input is exactly the dangerous mistake. The method is cheap and reproducible, and the human baselines are already published.

## Links
- Demo: https://cherryontop-17.github.io/GrandmasterTest-NeuroAI/
- Code: https://github.com/Cherryontop-17/GrandmasterTest-NeuroAI

---

## 2-minute video script (with screen directions)

| # | Voiceover (about 20 s each) | On screen |
|---|---|---|
| 1 | "In 1973, two psychologists showed chess masters a position for five seconds. Masters rebuilt it almost perfectly. Beginners got a third." | Website hero: pieces appear, the 5-second ring runs, pieces vanish. |
| 2 | "Then they scrambled the same pieces. The masters fell to the beginners' level. That experiment discovered chunking: experts remember patterns, not pieces." | Scroll so the hero board shatters; land on the Science section with chunks lighting up. |
| 3 | "So I asked: do AI vision models chunk like a brain? I rebuilt the experiment. Sixty real positions, sixty scrambled twins with identical pieces, three levels of blur as the AI's version of a shorter glance." | Methods section: the three sample images, then the diagram from the README. |
| 4 | "Before any AI, two baselines. A model that only knows the piece list and puts each piece where it usually goes scores 36% on real boards, novice level, and 7% on scrambled ones. That is the ceiling for pure chess knowledge." | Results: accuracy chart on Clear with the baseline bars; hover the tooltip. |
| 5 | "Gemini read 79% of a real board and 62% of a scrambled one. A real chunking gap, but one that did not grow with blur. Its mistakes drifted toward typical squares on clear images, like a person's, and vanished into noise under heavy blur." | Results: flip the tabs Clear, Medium, Heavy; the gap chart; the normalization heatmap for the white king. |
| 6 | "Side by side: the brain and the AI." (One sentence on where they match and where they do not.) | Brain vs. AI card. |
| 7 | "You can try it yourself. Five seconds. Rebuild the board. See where you land against the AI and the masters." | Brain test: start a real board, drag two or three pieces, hit Check, show the comparison bars. |
| 8 | "Everything is reproducible with one command, every model answer is cached, and the limits are spelled out: sixty positions, one prompt, and a matching pattern is not a matching mechanism. Thanks for watching." | Terminal running `python run_all.py --until score`; then the Limitations section; end on the title. |
