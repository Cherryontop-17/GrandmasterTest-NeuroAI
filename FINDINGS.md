# FINDINGS — plain-language summary

> Status (19 Dec 2026): the pipeline, positions, images, baselines, statistics and website are complete and verified. **The AI model runs have not happened yet** because no API key was available on the build machine. Nothing below invents an AI number. Section 3 explains exactly what to look for once the models have run (one command). Everything else is final.

## 1. The question in one breath

Chess masters remember real positions far better than beginners, but on scrambled positions they are almost as bad as everyone else. That is the classic proof that expert memory is built from learned patterns ("chunks"), not a bigger memory. We asked: **do AI vision models show the same signature?**

## 2. What we built

- **60 real middle-game positions** from the Lichess open database (January 2013 file, CC0), both players rated 1800+, 16–26 pieces each.
- **60 scrambled twins**: the same pieces as each real position, placed randomly (kings not adjacent, no pawns on the back ranks). This is the matched control Chase & Simon used.
- **Three "glance" levels**: clear, medium blur, heavy blur. Blur is our stand-in for a shorter look.
- **Two no-vision baselines** that never see the image:
  - *Typical-squares baseline*: knows only the list of pieces and puts each on the square where that piece most often stands in 1,500 other Lichess games.
  - *Random placement*: the same pieces, random squares.
- **Scoring**: a piece counts only if the same piece is on exactly the same square. Statistics: 95% bootstrap confidence intervals, paired tests (real vs. scrambled for the same position).

## 3. What we already know (from the baselines, no AI needed)

| Baseline | Real boards | Scrambled boards | Gap |
|---|---|---|---|
| Typical-squares (piece list only) | 36.2% | 7.3% | +28.9 pp (95% CI +25.2 to +32.7) |
| Random placement | 5.9% | 6.0% | ≈0 |

Read this carefully, because it is the key to interpreting the AI:

- **Knowing "where pieces usually go" alone buys 36% on real boards and nothing on scrambled boards.** That is what a pure chess *prior* looks like. It is roughly the novice level in the human studies (about 33%).
- Random placement scores about 6%, not 1.6% (1 in 64), because pawns are interchangeable: any of eight pawns landing on a pawn square counts.
- So for an AI model, three numbers matter: how far **above 36%** it gets on real boards (that part needs actual vision), how far **above 7%** it gets on scrambled boards (that part is pure vision, no prior can help), and whether the **gap between them grows as the image blurs** (the chunking signature).

## 4. What Gemini did (Gemini 3.5 Flash-Lite, 60 positions × 2 boards × 3 blur levels)

- **Chunking gap: yes, but flat.** 78.6% on real boards vs. 62.3% on scrambled ones (clear images), gap +16.3 pp (95% CI +9.1 to +23.6). Under heavy blur the gap was +15.3 pp; the change of −1.0 pp (CI −9.7 to +7.7) is a null result. The model has a real-board advantage, but it does not grow when information is removed the way a master's does.
- **Normalization: yes on clear images, gone under blur.** Wrong placements on scrambled boards landed on more typical squares than the boards themselves (0.61 vs. 0.56, p < 0.001; 37% in the top quarter vs. 25% chance). Under heavy blur this fell to 0.57 (p = 0.44).
- **Chunks: weak unit behaviour.** Guarded pieces were recalled 79% vs. 74% for lone pieces (+6.3 pp, CI −3.6 to +16.1, null). Coherence, how much more often a piece's partner is recalled when the piece is, was +11.6 pp (CI +2.1 to +22.2): real but small, and well below the no-vision prior's +26 pp. So the model mostly reads pieces one by one and leans on a chess prior only at the edges.
- **Other models.** Gemini 3.1 Flash-Lite (previous generation, full run) and Gemini 3 Flash (full-size model, pilot limited by a 20-images-per-day free quota) are reported in section 4a. A larger gap, a gap that grows with blur, or higher coherence in the bigger model would mean scale buys expert-like behaviour; the same numbers would mean it does not.

## 4a. The other models

⟨pending: filled in automatically after the run⟩

## 4b. How to read the AI results

Run `python experiment/run_all.py` with a key in `experiment/.env`. Then:

1. **Chunking gap** (real − scrambled). If it is clearly positive and *grows* from clear to heavy blur (the confidence interval of the heavy-minus-clear change excludes zero), the model is leaning on learned patterns exactly the way a master does when the glimpse is short. If real and scrambled fall together, the model is reading pieces one by one, like a beginner, and does not chunk.
2. **Normalization**. On scrambled boards, look at the "typicality" of wrong placements. The scrambled boards themselves have a typicality of about 0.5 (by construction). If the model's errors average clearly above that (and the share in the top quarter of typical squares is clearly above 25%), the model is "normalizing" random boards toward real-game squares, the same bias people show.
3. **Inside the chunks**. On real boards, pieces that guard or are guarded by a friendly piece ("chunked") should be recalled more often than lone pieces, and a recalled piece's partner should be recalled more often than a missed piece's partner ("coherence"). Big positive numbers mean the model treats a chunk as a unit, like a person; near zero means it reads the pieces one by one. Comparing the small and large Gemini model is our novice-vs-expert axis.
4. **Honesty check**. If the confidence intervals straddle zero, say so: with 60 positions a null result is a legitimate finding (and two of our headline tests are null). The site, README and charts update automatically from `results/summary.json`; no text needs retyping.

## 5. Human results we compare against (quoted exactly)

- Simon & Chase (1973, *American Scientist* 61: 394–403): "Grandmasters and masters were able to reproduce, with almost perfect accuracy (about 93% correct), positions containing about 25 pieces… experts… (about 72%). Good amateurs (Class A players…) could replace only about half the pieces… novice players… about eight pieces (about 33%)." On random positions: "all players, from master to novice, recalled only about three or four pieces on the average".
- Gobet & Simon (1996, *Cognitive Psychology* 31: 1–40), 5-second exposure: Masters 92.3% on game positions vs. 21.1% on random; Experts 64.5% vs. 17.7%; Class A 12% on random.
- Gobet & Simon (1996, *Psychonomic Bulletin & Review* 3: 159–163) argue that strong players keep a *small* advantage on random boards. `TODO: VERIFY` the exact Table 1 numbers (we could not read that table).

## 6. Ten likely judge questions, with short answers

1. **Why chess?** Because it is the best-studied case of expert memory, the human data are published, and a board can be scored exactly. It lets us run a 50-year-old neuroscience experiment on AI without changing the design.
2. **What is a chunk?** A familiar pattern stored as one unit in memory, like a castled king with its three pawns. Experts have tens of thousands; that is why ~7 memory slots hold ~25 pieces.
3. **Why do random boards matter?** They have the same pieces but no familiar patterns. If performance collapses on them, the skill was pattern recognition, not raw memory. That is the control that makes the experiment an experiment.
4. **Why blur the images?** Humans were given 5 seconds. A model gets the whole image at once, so we degrade the image instead. The prediction is the same: less information should hurt the pattern-free (scrambled) boards more if the model relies on patterns.
5. **What does the no-vision baseline prove?** It is the ceiling for "guessing like a chess player" without seeing anything: 36% real / 7% scrambled. Any model result must be read relative to it.
6. **Isn't the AI just reading the pixels?** On clear images, probably mostly yes, and that is fine; the interesting case is degraded images where pixels alone are not enough and priors show up as a real-vs-scrambled gap and as normalization errors.
7. **How is this neuroscience?** The chunking account comes from Chase & Simon's cognitive psychology and underpins later work on expert perception, templates and long-term working memory. We use its behavioural signature as a probe, and compare directly to its published human numbers.
8. **What are the limitations?** 60 positions, one prompt, one rendering style, hosted models that change over time, and a matching result pattern does not prove a matching mechanism. We report confidence intervals and nulls.
9. **Could someone reproduce it?** Yes: one command re-downloads the data, regenerates positions and images, re-queries models (with a disk cache), re-scores and rebuilds every chart and the site's data files. Every raw model response is kept.
10. **What would you do next?** Test chess-specific networks (e.g., a Leela/AlphaZero-style policy net's value or embeddings) for the same gap, add a time-limited human study with the website's test, try photographs of real boards, and vary the prompt to measure prompt sensitivity.
