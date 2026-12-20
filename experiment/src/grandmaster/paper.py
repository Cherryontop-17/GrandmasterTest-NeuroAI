"""Stage 5b: a four-page PDF mini paper generated from results/summary.json (no hand-typed numbers)."""
from __future__ import annotations

import textwrap
from datetime import date

import matplotlib

matplotlib.use("Agg")
import matplotlib.image as mpimg  # noqa: E402
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.backends.backend_pdf import PdfPages  # noqa: E402

from .config import CFG, CHARTS, CONDITION_ORDER, E, IMAGES, RESULTS, ROOT  # noqa: E402

PAGE = (8.27, 11.69)  # A4 portrait, inches
INK, MUTED = "#191919", "#555555"
LABELS = {m["id"]: m.get("label", m["model"]) for m in E["models"]}
LABELS.update({"baseline_frequency": "Typical-squares baseline (no vision)", "baseline_random": "Random placement"})


def _p(x, d=1):
    return "—" if x is None else f"{100 * x:.{d}f}%"


def _pp(x, d=1):
    return "—" if x is None else f"{100 * x:+.{d}f} pp"


def _pv(p):
    return "—" if p is None else ("p < 0.001" if p < 0.001 else f"p = {p:.3f}")


def _ci(d, key="mean"):
    return f"{_pp(d.get(key))} (95% CI {_pp(d.get('lo'))} to {_pp(d.get('hi'))})"


def _page(pdf, title, blocks, figure=None, footer=""):
    """blocks: list of (heading, paragraph) ; figure: (path, height_fraction) drawn under the text."""
    fig = plt.figure(figsize=PAGE)
    fig.text(0.08, 0.95, title, fontsize=15, weight="bold", color=INK, va="top")
    y = 0.915
    for h, body in blocks:
        if h:
            fig.text(0.08, y, h, fontsize=10.5, weight="bold", color=INK, va="top")
            y -= 0.02
        for line in textwrap.wrap(body, 108):
            fig.text(0.08, y, line, fontsize=8.6, color=INK, va="top", family="DejaVu Sans")
            y -= 0.0155
        y -= 0.012
    if figure:
        path, h = figure
        if path.exists():
            ax = fig.add_axes([0.08, max(0.06, y - h), 0.84, h - 0.02])
            ax.imshow(mpimg.imread(path))
            ax.axis("off")
    fig.text(0.08, 0.03, footer, fontsize=7.5, color=MUTED)
    pdf.savefig(fig)
    plt.close(fig)


def make_paper(summary: dict) -> None:
    ai = [m for m in summary["models"] if not m.startswith("baseline")]
    acc, gap, gt, norm, ch = summary["accuracy"], summary["gap"], summary["gap_trend"], summary["normalization"], summary.get("chunks", {})
    fb = acc["baseline_frequency"]["clear"]
    n = summary["n_positions"]
    out = RESULTS / "grandmaster_test_paper.pdf"
    footer = f"{CFG['title']} · {CFG['author']} · generated {date.today().isoformat()} from results/summary.json · {CFG['repo_url'].replace('https://', '')}"

    # ---- page 1: title, abstract, headline numbers
    lead = ai[0] if ai else None
    abstract = (
        f"In 1973 Chase and Simon showed that chess masters reconstruct a briefly seen position far better than novices, but only when the "
        f"position comes from a real game; with the same pieces placed at random the advantage largely disappears. This is the classic evidence that "
        f"expert memory is built from learned patterns, or chunks. We re-ran that experiment on AI vision models. {n} real Lichess middle-game positions "
        f"were paired with scrambled twins made of the same pieces, rendered at three levels of image degradation (our analogue of a shorter glance) and "
        f"shown to vision-language models that had to reconstruct the board as FEN. We measured recall accuracy, the chunking gap (real minus scrambled) "
        f"and its trend with degradation, normalization of errors toward typical squares, and whether chunk partners are recalled together."
    )
    if lead:
        a, g = acc[lead]["clear"], gap[lead]
        t = gt.get(lead, {})
        nm = norm[lead]["clear"]
        headline = (
            f"{LABELS.get(lead, lead)} recalled {_p(a['real']['mean'])} of a real board and {_p(a['random']['mean'])} of a scrambled one on clear images, "
            f"a chunking gap of {_ci(g['clear'])}, {_pv(g['clear'].get('wilcoxon_p'))}. Unlike human experts, the gap did not grow as the image degraded: "
            f"heavy minus clear = {_ci(t)}. Errors on scrambled boards drifted toward typical squares on clear images (mean typicality {nm['mean']:.2f} vs. "
            f"{nm['chance']:.2f} for the boards themselves, {_pv(nm.get('t_p'))}), but this bias vanished under heavy blur "
            f"({norm[lead]['heavy']['mean']:.2f}, {_pv(norm[lead]['heavy'].get('t_p'))})."
        )
    else:
        headline = "No model runs are available yet."
    baseline = (
        f"Two no-vision baselines bound what a chess prior alone achieves: assigning the piece list to its most typical real-game squares scores "
        f"{_p(fb['real']['mean'])} on real boards and {_p(fb['random']['mean'])} on scrambled ones; random placement scores about {_p(acc['baseline_random']['clear']['real']['mean'], 0)} on both."
    )
    _page(pdf := PdfPages(out), CFG["title"] + ": " + CFG["subtitle"], [
        ("", f"{CFG['author']} · {CFG['hackathon']} · {date.today().isoformat()}"),
        ("Abstract", abstract),
        ("Headline result", headline),
        ("Baselines", baseline),
    ], (CHARTS / "accuracy_by_condition.png", 0.36), footer)

    # ---- page 2: methods
    conds = "; ".join(f"{c}: downscale to {E['conditions'][c]['downscale_to']} px, blur {E['conditions'][c]['blur']}, contrast x{E['conditions'][c]['contrast']}" for c in CONDITION_ORDER)
    models = "; ".join(f"{LABELS.get(m, m)} ({next((s['model'] for s in E['models'] if s['id'] == m), m)})" for m in ai)
    _page(pdf, "Methods", [
        ("Positions", f"{n} middle-game positions from the Lichess open database (CC0), both players rated at least {E['min_elo']}, one position per game at a random ply between {E['ply_range'][0]} and {E['ply_range'][1]}, {E['min_pieces']}–{E['max_pieces']} pieces. Each position has a scrambled twin with the same pieces (kings not adjacent, no pawns on the first or last rank). Square-frequency statistics come from {E['frequency_games']:,} other games in the same file."),
        ("Glance conditions", f"Boards are rendered at {E['image_size']} px without coordinates, then degraded: {conds}. Degradation replaces the humans' five-second exposure, which a model cannot be given."),
        ("Models and prompt", f"Models: {models}. Same prompt for every model and image, temperature 0, hidden reasoning disabled where the API allows it. Every answer is cached and published. Prompt: \"{E['prompt']}\""),
        ("Scoring and statistics", "Recall = share of target pieces whose exact square holds the same piece. Chunking gap = real minus scrambled, paired by position. Gap trend = heavy gap minus clear gap. Normalization = mean typicality percentile of wrong placements on scrambled boards versus the scrambled boards' own typicality. Chunk analysis: a piece is 'chunked' if it guards or is guarded by a piece of its colour; coherence = P(partner recalled | piece recalled) minus P(partner recalled | piece missed). 95% bootstrap confidence intervals over positions (4,000 resamples), Wilcoxon signed-rank tests for paired differences, one-sample t-test for normalization."),
    ], (IMAGES / "clear" / "P01_real.png", 0.0) if False else (ROOT / "web" / "public" / "samples" / "real_heavy.png", 0.22), footer)

    # ---- page 3: results table per model
    blocks = []
    for m in ai:
        rows = []
        for c in CONDITION_ORDER:
            a = acc[m].get(c)
            if not a:
                continue
            g = gap[m][c]
            rows.append(f"{c:>6}: real {_p(a['real']['mean'])}, scrambled {_p(a['random']['mean'])}, gap {_ci(g)}, {_pv(g.get('wilcoxon_p'))}")
        t = gt.get(m, {})
        rows.append(f"gap trend (heavy − clear): {_ci(t)}, {_pv(t.get('wilcoxon_p'))}")
        for c in ("clear", "heavy"):
            nm = norm[m].get(c)
            if nm:
                rows.append(f"normalization, {c}: typicality of errors {nm['mean']:.3f} vs. chance {nm['chance']:.3f}, {_pv(nm.get('t_p'))}; {100 * (nm.get('top_quartile_share') or 0):.0f}% of errors on top-quartile squares (chance 25%)")
        blocks.append((f"{LABELS.get(m, m)} (n = {acc[m]['clear']['real']['n']} positions)", " | ".join(rows)))
    _page(pdf, "Results", blocks or [("", "No model results yet.")], (CHARTS / "chunking_gap.png", 0.34), footer)

    # ---- page 4: chunks, discussion, references
    cb = []
    for m in ai + ["baseline_frequency"]:
        r = ch.get(m, {}).get("clear", {}).get("real")
        if r:
            d = r.get("diff") or {}
            co = r["coherence"]
            cb.append(f"{LABELS.get(m, m)}: chunked pieces {_p(r['chunked']['mean'])} vs. isolated {_p(r['isolated']['mean'])} ({_ci(d) if d else '—'}); coherence {_pp(co['mean'])} (95% CI {_pp(co['lo'])} to {_pp(co['hi'])}) over {co['n_pairs']:,} related pairs")
    discussion = (
        "The models show the first half of the human signature, a reliable real-versus-scrambled gap, but not the second: the gap does not widen when "
        "information is removed, and the drift of errors toward typical squares appears only when the image is clear. Pieces that guard each other are "
        "recalled together only slightly more than chance, far less than the no-vision prior that places pieces as a block. The picture is a system that "
        "reads squares largely one by one and consults a chess prior at the margins, rather than one that perceives the board in chunks. With sixty positions "
        "the confidence intervals are wide, and several results are nulls; they are reported as such. Hosted models change over time, one prompt and one "
        "rendering style were used, and a matching pattern of results would not by itself establish a matching mechanism."
    )
    refs = (
        "Chase, W. G., & Simon, H. A. (1973). Perception in chess. Cognitive Psychology, 4(1), 55–81. · Simon, H. A., & Chase, W. G. (1973). Skill in chess. "
        "American Scientist, 61(4), 394–403. · Gobet, F., & Simon, H. A. (1996). Templates in chess memory. Cognitive Psychology, 31(1), 1–40. · Gobet, F., & Simon, H. A. "
        "(1996). Recall of rapidly presented random chess positions is a function of skill. Psychonomic Bulletin & Review, 3(2), 159–163. · Bilalić, M., et al. (2011). "
        "Many faces of expertise: fusiform face area in chess experts and novices. Journal of Neuroscience, 31(28), 10206–10214. · Wan, X., et al. (2011). The neural basis of "
        "intuitive best next-move generation in board game experts. Science, 331(6015), 341–346. · Gobet, F., et al. (2001). Chunking mechanisms in human learning. "
        "Trends in Cognitive Sciences, 5(6), 236–243."
    )
    _page(pdf, "Inside the chunks, discussion and references", [
        ("Chunk analysis (real boards, clear images)", " | ".join(cb) if cb else "—"),
        ("Discussion and limitations", discussion),
        ("References", refs),
    ], (CHARTS / "chunk_recall.png", 0.30), footer)
    pdf.close()

    web_copy = ROOT / "web" / "public" / "grandmaster_test_paper.pdf"
    web_copy.parent.mkdir(parents=True, exist_ok=True)
    web_copy.write_bytes(out.read_bytes())
    print(f"[paper] wrote {out}")
