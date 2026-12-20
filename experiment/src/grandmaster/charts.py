"""Stage 5: static charts (PNG) for the README and the Devpost page.

Palette follows the data-viz method: categorical hues assigned in a fixed,
CVD-validated order; a single-hue sequential ramp for heatmaps; recessive grid.
"""
from __future__ import annotations

import numpy as np
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.colors import LinearSegmentedColormap  # noqa: E402

from .config import CHARTS, CONDITION_ORDER, DATA, E, read_json  # noqa: E402

SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"]
TEXT, MUTED, GRID = "#191919", "#666666", "#e6e6e6"
COND_LABEL = {"clear": "Clear", "medium": "Medium blur", "heavy": "Heavy blur"}
SEQ = LinearSegmentedColormap.from_list("seq_blue", ["#ffffff", "#cce3fd", "#6aabf1", "#2370cd", "#0e3d7e"])

plt.rcParams.update(
    {
        "font.family": "DejaVu Sans",
        "axes.edgecolor": GRID,
        "axes.labelcolor": TEXT,
        "xtick.color": MUTED,
        "ytick.color": MUTED,
        "axes.grid": True,
        "grid.color": GRID,
        "grid.linewidth": 0.8,
        "axes.spines.top": False,
        "axes.spines.right": False,
        "figure.dpi": 160,
    }
)

LABELS = {m["id"]: m.get("label", m["model"]) for m in E["models"]}
LABELS.update({"baseline_frequency": "No-vision baseline (typical squares)", "baseline_random": "Random placement"})


def _label(m: str) -> str:
    return LABELS.get(m, m)


def _colors(models: list[str]) -> dict[str, str]:
    return {m: SERIES[i % len(SERIES)] for i, m in enumerate(models)}


def chart_accuracy(summary: dict) -> None:
    models = [m for m in summary["models"] if summary["accuracy"].get(m)]
    colors = _colors(models)
    fig, axes = plt.subplots(1, 3, figsize=(12, 4.2), sharey=True)
    for ax, cond in zip(axes, CONDITION_ORDER):
        x = np.arange(len(models))
        w = 0.38
        for j, board in enumerate(("real", "random")):
            means, err = [], [[], []]
            for m in models:
                a = summary["accuracy"][m].get(cond, {}).get(board)
                mu = a["mean"] * 100 if a else 0
                means.append(mu)
                err[0].append(mu - a["lo"] * 100 if a else 0)
                err[1].append(a["hi"] * 100 - mu if a else 0)
            bars = ax.bar(x + (j - 0.5) * (w + 0.02), means, w, color=[colors[m] for m in models], alpha=1.0 if board == "real" else 0.45, edgecolor="none", label=board)
            ax.errorbar(x + (j - 0.5) * (w + 0.02), means, yerr=err, fmt="none", ecolor=TEXT, elinewidth=1, capsize=2)
            if board == "random":
                for b in bars:
                    b.set_hatch("////")
                    b.set_edgecolor("white")
        ax.set_title(COND_LABEL[cond], color=TEXT, fontsize=11)
        ax.set_xticks(x)
        ax.set_xticklabels([_label(m).replace(" (", "\n(") for m in models], fontsize=7.5)
        ax.set_ylim(0, 100)
        ax.set_axisbelow(True)
    axes[0].set_ylabel("Pieces on the correct square (%)")
    fig.suptitle("Recall accuracy: real game boards (solid) vs matched random boards (hatched)", color=TEXT, fontsize=12)
    fig.text(0.5, -0.02, "Error bars: 95% bootstrap confidence intervals over positions", ha="center", color=MUTED, fontsize=8)
    fig.tight_layout()
    fig.savefig(CHARTS / "accuracy_by_condition.png", bbox_inches="tight")
    plt.close(fig)


def chart_gap(summary: dict) -> None:
    models = [m for m in summary["models"] if summary["gap"].get(m)]
    colors = _colors(models)
    fig, ax = plt.subplots(figsize=(7.5, 4.4))
    xs = np.arange(len(CONDITION_ORDER))
    for m in models:
        ys = [summary["gap"][m].get(c, {}).get("mean") for c in CONDITION_ORDER]
        lo = [summary["gap"][m].get(c, {}).get("lo") for c in CONDITION_ORDER]
        hi = [summary["gap"][m].get(c, {}).get("hi") for c in CONDITION_ORDER]
        if None in ys:
            continue
        ys, lo, hi = np.array(ys) * 100, np.array(lo) * 100, np.array(hi) * 100
        ax.plot(xs, ys, color=colors[m], lw=2, marker="o", ms=6)
        ax.fill_between(xs, lo, hi, color=colors[m], alpha=0.15, lw=0)
        ax.annotate(_label(m), (xs[-1], ys[-1]), xytext=(6, 0), textcoords="offset points", color=TEXT, fontsize=8, va="center")
    ax.axhline(0, color=MUTED, lw=1)
    ax.set_xticks(xs)
    ax.set_xticklabels([COND_LABEL[c] for c in CONDITION_ORDER])
    ax.set_ylabel("Chunking gap: real − random (percentage points)")
    ax.set_title("Does the real-board advantage grow as the image degrades?", color=TEXT, fontsize=12)
    ax.set_xlim(-0.2, 2.9)
    fig.text(0.01, -0.03, "Shaded bands: 95% bootstrap CI of the paired difference", color=MUTED, fontsize=8)
    fig.tight_layout()
    fig.savefig(CHARTS / "chunking_gap.png", bbox_inches="tight")
    plt.close(fig)


def _grid(v: list[float]) -> np.ndarray:
    a = np.asarray(v, dtype=float).reshape(8, 8)  # rank 1 .. rank 8 rows
    return a[::-1]  # rank 8 on top


def chart_heatmap(summary: dict) -> None:
    freq = summary["frequency_map"]
    models = list(summary["heatmaps"].keys())
    pieces = ["K", "Q", "R", "N", "P", "k"]
    names = {"K": "White king", "Q": "White queen", "R": "White rook", "N": "White knight", "P": "White pawn", "k": "Black king"}
    rows = 1 + len(models)
    fig, axes = plt.subplots(rows, len(pieces), figsize=(2.1 * len(pieces), 2.2 * rows + 0.6), squeeze=False)
    for j, p in enumerate(pieces):
        g = _grid(freq[p])
        axes[0, j].imshow(g / max(g.max(), 1), cmap=SEQ, vmin=0, vmax=1)
        axes[0, j].set_title(names[p], fontsize=9, color=TEXT)
        for i, m in enumerate(models, start=1):
            h = _grid(summary["heatmaps"][m][p])
            axes[i, j].imshow(h / max(h.max(), 1), cmap=SEQ, vmin=0, vmax=1)
    for i, lab in enumerate(["Real games:\nwhere the piece\nusually stands"] + [f"{_label(m)}:\nwrong placements\non random boards" for m in models]):
        axes[i, 0].set_ylabel(lab, fontsize=8, color=TEXT, rotation=0, ha="right", va="center", labelpad=50)
    for ax in axes.ravel():
        ax.set_xticks([])
        ax.set_yticks([])
        ax.grid(False)
        for s in ax.spines.values():
            s.set_visible(False)
    fig.suptitle("Normalization: do AI errors on random boards land on 'typical' squares?", color=TEXT, fontsize=11)
    fig.tight_layout()
    fig.savefig(CHARTS / "normalization_heatmap.png", bbox_inches="tight")
    plt.close(fig)


def chart_human(summary: dict) -> None:
    human = read_json(DATA / "human_reference.json")
    figs = [(f["group"], f["board"], f["pct"]) for s in human["sources"] if s["key"] == "gobet_simon_1996_templates" for f in s["figures"]]
    groups = ["Master", "Expert", "Class A"]
    fig, ax = plt.subplots(figsize=(7.5, 4))
    x = np.arange(len(groups))
    w = 0.36
    for j, board in enumerate(("real", "random")):
        vals = [next((p for g, b, p in figs if g == gr and b == board), np.nan) for gr in groups]
        ax.bar(x + (j - 0.5) * (w + 0.02), vals, w, color=SERIES[0] if board == "real" else SERIES[1], label=f"{board} boards")
        for xi, v in zip(x, vals):
            if not np.isnan(v):
                ax.text(xi + (j - 0.5) * (w + 0.02), v + 1.5, f"{v:g}%", ha="center", color=TEXT, fontsize=8)
    ax.set_xticks(x)
    ax.set_xticklabels(groups)
    ax.set_ylim(0, 100)
    ax.set_ylabel("Pieces correct after a 5-second view (%)")
    ax.set_title("Humans (Gobet & Simon, 1996, Cognitive Psychology 31)", color=TEXT, fontsize=12)
    ax.legend(frameon=False)
    fig.text(0.01, -0.03, "Class A on real boards not reported in that experiment; Simon & Chase (1973) report 'about half'.", color=MUTED, fontsize=7.5)
    fig.tight_layout()
    fig.savefig(CHARTS / "human_reference.png", bbox_inches="tight")
    plt.close(fig)


def chart_chunks(summary: dict) -> None:
    """Chunked vs isolated piece recall on real boards, clear condition, per model."""
    models = [m for m in summary["models"] if summary.get("chunks", {}).get(m, {}).get("clear", {}).get("real") and m != "baseline_random"]
    if not models:
        return
    fig, ax = plt.subplots(figsize=(7.5, 4.2))
    x = np.arange(len(models))
    w = 0.38
    for i, (key, name, col) in enumerate([("chunked", "Pieces in a chunk (guarded or guarding)", SERIES[0]), ("isolated", "Isolated pieces", SERIES[1])]):
        vals = [summary["chunks"][m]["clear"]["real"][key] for m in models]
        means = [100 * (v["mean"] or 0) for v in vals]
        err = [[100 * ((v["mean"] or 0) - (v["lo"] or 0)) for v in vals], [100 * ((v["hi"] or 0) - (v["mean"] or 0)) for v in vals]]
        ax.bar(x + (i - 0.5) * w, means, w, yerr=err, capsize=3, color=col, label=name, edgecolor="none")
    ax.set_xticks(x)
    ax.set_xticklabels([_label(m) for m in models], fontsize=9)
    ax.set_ylim(0, 100)
    ax.set_ylabel("Recall on real boards, clear images (%)")
    ax.set_title("Chunked pieces are easier to recall than isolated ones?", fontsize=11, color=TEXT)
    ax.legend(frameon=False, fontsize=9)
    fig.savefig(CHARTS / "chunk_recall.png", bbox_inches="tight")
    plt.close(fig)


def make_charts(summary: dict) -> None:
    chart_accuracy(summary)
    chart_gap(summary)
    chart_chunks(summary)
    if summary.get("heatmaps"):
        chart_heatmap(summary)
    chart_human(summary)
    print(f"[charts] wrote charts to {CHARTS}")
