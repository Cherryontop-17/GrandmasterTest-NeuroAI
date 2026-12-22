# FINDINGS: the plain-language summary

> Status (22 Dec 2026): pipeline, positions, images, baselines, statistics and website are complete. Gemini 3.5 Flash-Lite has run on all 60 positions. Gemini 3 Flash is a growing pilot (4 boards so far, limited by a free quota of 20 images a day). Every number below comes from `experiment/results/summary.json`; nothing is typed in by hand.

## 1. The question

Chess masters remember real positions far better than beginners, but on scrambled positions they are almost as bad as everyone else. That is the classic proof that expert memory is built from learned patterns ("chunks"), not from a bigger memory. I asked: **do AI vision models show the same signature?**

## 2. What I built

- **60 real middle-game positions** from the Lichess open database (January 2013 file, CC0), both players rated 1800 or above, 16 to 26 pieces each.
- **60 scrambled twins**: the same pieces as each real position, placed at random (kings not adjacent, no pawns on the back ranks). This is the matched control Chase and Simon used.
- **Three "glance" levels**: clear, medium blur, heavy blur. Blur is my stand-in for a shorter look.
- **Two baselines that never see the image**:
  - *Typical squares*: knows only the list of pieces and puts each one on the square where that piece most often stands in 1,500 other Lichess games.
  - *Random placement*: the same pieces, random squares.
- **Scoring**: a piece counts only if the same piece sits on exactly the same square. Statistics: 95% bootstrap confidence intervals and paired tests (real against scrambled for the same position).

## 3. What the baselines show before any AI is involved

| Baseline | Real boards | Scrambled boards | Gap |
|---|---|---|---|
| Typical squares (piece list only) | 36.2% | 7.3% | +28.9 pp (95% CI +25.2 to +32.7) |
| Random placement | 5.9% | 6.0% | about 0 |

This table is the key to reading the AI numbers:

- **Knowing where pieces usually go buys 36% on real boards and nothing on scrambled ones.** That is what pure chess knowledge looks like with no vision at all, and it is roughly novice level in the human studies (about 33%).
- Random placement scores about 6%, not 1.6% (1 in 64), because pawns are interchangeable: any of eight pawns landing on a pawn square counts.
- So for an AI model three numbers matter: how far **above 36%** it gets on real boards (that part needs actual vision), how far **above 7%** it gets on scrambled boards (that part is pure vision, since no prior can help), and whether the **gap between them grows as the image blurs** (the chunking signature).

## 4. What Gemini 3.5 Flash-Lite did (60 positions, 2 boards each, 3 blur levels)

- **Chunking gap: yes, but flat.** 78.6% on real boards against 62.3% on scrambled ones with clear images, a gap of +16.3 pp (95% CI +9.1 to +23.6). Under heavy blur the gap was +15.3 pp. The change of -1.0 pp (CI -9.7 to +7.7) is a null result. The model has a real-board advantage, but it does not grow when information is taken away the way a master's does.
- **Normalization: yes on clear images, gone under blur.** Wrong placements on scrambled boards landed on more typical squares than the boards themselves (0.61 against 0.56, p < 0.001; 37% in the top quarter against 25% by chance). Under heavy blur this fell to 0.57 (p = 0.44).
- **Chunks: weak unit behaviour.** Guarded pieces were recalled 79% of the time against 74% for lone pieces (+6.3 pp, CI -3.6 to +16.1, null). Coherence, how much more often a piece's partner is recalled when the piece itself is, was +11.6 pp (CI +2.1 to +22.2). That is real but small, and well below the no-vision baseline's +26 pp. The model mostly reads pieces one at a time and leans on chess knowledge only at the edges.

## 4a. The other models

- **Gemini 3 Flash (full-size model, pilot).** Four boards so far: 100% on real and 89% on scrambled with clear images, 81% and 70% under heavy blur. The gap grew from +6.3 pp to +8.6 pp as the image degraded, which is the direction a human expert shows. Four boards are far too few to draw a conclusion; the pilot grows by 20 images each day the pipeline runs, and the site labels it with the current count.
- **Gemini 3.1 Flash-Lite, Claude, GPT, Llama.** Slots exist in `project_config.json` and run when a key is present. They are not in the current results.

If the bigger model keeps a larger gap, a gap that grows with blur, or higher coherence, then scale buys something expert-like. If its numbers converge on the small model's, it does not.

## 4b. How to read a new run

Run `python experiment/run_all.py` with a key in `experiment/.env`. Then look at:

1. **Chunking gap** (real minus scrambled). If it is clearly positive and *grows* from clear to heavy blur (the confidence interval of the heavy-minus-clear change excludes zero), the model leans on learned patterns the way a master does when the glimpse is short. If real and scrambled fall together, the model reads pieces one by one, like a beginner, and does not chunk.
2. **Normalization.** On scrambled boards, look at the typicality of wrong placements. The scrambled boards themselves sit at about 0.5 by construction. If the model's errors average clearly above that, and the share in the top quarter of typical squares is clearly above 25%, the model is pulling random boards toward real-game squares, the same bias people show.
3. **Inside the chunks.** On real boards, pieces that guard or are guarded by a friendly piece should be recalled more often than lone pieces, and a recalled piece's partner should be recalled more often than a missed piece's partner. Big positive numbers mean the model treats a chunk as a unit, like a person. Numbers near zero mean it reads the pieces one by one. Comparing the small and large Gemini models is my novice-versus-expert axis.
4. **Honesty check.** If the confidence intervals straddle zero, say so. With 60 positions a null result is a legitimate finding, and two of my headline tests are null. The site, README and charts update automatically from `results/summary.json`.

## 5. The human results I compare against (quoted exactly)

- Simon & Chase (1973, *American Scientist* 61: 394-403): "Grandmasters and masters were able to reproduce, with almost perfect accuracy (about 93% correct), positions containing about 25 pieces... experts... (about 72%). Good amateurs (Class A players...) could replace only about half the pieces... novice players... about eight pieces (about 33%)." On random positions: "all players, from master to novice, recalled only about three or four pieces on the average".
- Gobet & Simon (1996, *Cognitive Psychology* 31: 1-40), 5-second exposure: masters 92.3% on game positions against 21.1% on random; experts 64.5% against 17.7%; Class A 12% on random.
- Gobet & Simon (1996, *Psychonomic Bulletin & Review* 3: 159-163) argue that strong players keep a *small* advantage on random boards. I could not read their Table 1, so I do not quote its numbers.

## 6. Ten questions a judge might ask, with short answers

1. **Why chess?** It is the best-studied case of expert memory, the human data are already published, and a board can be scored exactly. That let me run a fifty-year-old experiment on AI without changing the design.
2. **What is a chunk?** A familiar pattern stored as one unit in memory, like a castled king with its three pawns. Experts have tens of thousands of them, which is how about seven memory slots can hold about 25 pieces.
3. **Why do random boards matter?** They have the same pieces but no familiar patterns. If performance collapses on them, the skill was pattern recognition, not raw memory. That control is what makes the experiment an experiment.
4. **Why blur the images?** Humans got five seconds. A model gets the whole image at once, so I degrade the image instead. The prediction is the same: less information should hurt the pattern-free scrambled boards more if the model relies on patterns.
5. **What does the no-vision baseline prove?** It is the ceiling for guessing like a chess player without seeing anything: 36% real, 7% scrambled. Every model result has to be read against it.
6. **Isn't the AI just reading the pixels?** On clear images, probably mostly yes, and that is fine. The interesting case is degraded images, where pixels alone are not enough and priors show up as a real-versus-scrambled gap and as normalization errors.
7. **How is this neuroscience?** The chunking account comes from Chase and Simon's cognitive psychology and underpins later work on expert perception, templates and long-term working memory. I use its behavioural signature as a probe and compare directly against its published human numbers.
8. **What are the limitations?** Sixty positions, one prompt, one rendering style, hosted models that change over time, and a matching result pattern does not prove a matching mechanism. I report confidence intervals and nulls.
9. **Could someone reproduce it?** Yes. One command re-downloads the data, regenerates positions and images, re-queries the models (with a disk cache), re-scores and rebuilds every chart and the site's data files. Every raw model response is kept.
10. **What would you do next?** Test chess-specific networks (a Leela or AlphaZero-style net) for the same gap, add a time-limited human study using the website's test, try photographs of real boards, and vary the prompt to measure how sensitive the result is to wording.
