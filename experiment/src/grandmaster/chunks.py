"""Chunk analysis, after Chase & Simon (1973).

Chase & Simon found that the pieces a master recalls together are bound by
chess relations, the strongest of which is defence: one piece guards the other.
We use that relation alone, because it is read straight off the board:

* defence: a piece attacks a square occupied by a piece of its own colour

A piece that defends or is defended by a same-colour piece is "chunked"; the
rest (about 9% of pieces in our real positions) are "isolated".
Two questions follow, both answered per model and condition:

1. Are chunked pieces recalled more often than isolated ones (paired by position)?
2. Coherence: if piece A is recalled, is its chunk partner B recalled more often
   than when A is missed?  P(B ok | A ok) - P(B ok | A wrong).  Human chunks
   are recalled or forgotten as a unit, so this difference is large for people.
"""
from __future__ import annotations

import chess
import numpy as np

from .stats import bootstrap_mean_ci, paired_diff_ci


def relations(placement: dict[int, str]) -> dict[int, set[int]]:
    """square -> set of same-colour squares it is chunked with."""
    board = chess.Board(None)
    for sq, sym in placement.items():
        board.set_piece_at(sq, chess.Piece.from_symbol(sym))
    rel: dict[int, set[int]] = {sq: set() for sq in placement}
    for sq, sym in placement.items():
        colour = sym.isupper()
        for other in board.attacks(sq):
            o = placement.get(other)
            if o is not None and o.isupper() == colour:
                rel[sq].add(other)
                rel[other].add(sq)
    return rel


def piece_outcomes(target: dict[int, str], pred: dict[int, str]) -> dict[int, bool]:
    return {sq: pred.get(sq) == sym for sq, sym in target.items()}


def position_chunk_stats(target: dict[int, str], pred: dict[int, str]) -> dict:
    """Per-position: recall of chunked vs isolated pieces and the (A ok, B ok) pair table."""
    rel = relations(target)
    ok = piece_outcomes(target, pred)
    chunked = [ok[sq] for sq in target if rel[sq]]
    isolated = [ok[sq] for sq in target if not rel[sq]]
    # unordered related pairs, counted once each way for the conditional
    pairs = [(a, b) for a in rel for b in rel[a]]
    ok_ok = sum(1 for a, b in pairs if ok[a] and ok[b])
    ok_given_ok_n = sum(1 for a, _ in pairs if ok[a])
    ok_wrong = sum(1 for a, b in pairs if not ok[a] and ok[b])
    ok_given_wrong_n = sum(1 for a, _ in pairs if not ok[a])
    return {
        "chunked_recall": float(np.mean(chunked)) if chunked else None,
        "isolated_recall": float(np.mean(isolated)) if isolated else None,
        "n_chunked": len(chunked),
        "n_isolated": len(isolated),
        "pair_counts": (ok_ok, ok_given_ok_n, ok_wrong, ok_given_wrong_n),
    }


def _coherence(counts: list[tuple[int, int, int, int]]) -> float | None:
    a = sum(c[0] for c in counts)
    b = sum(c[1] for c in counts)
    c_ = sum(c[2] for c in counts)
    d = sum(c[3] for c in counts)
    if b == 0 or d == 0:
        return None
    return a / b - c_ / d


def aggregate_chunks(per_position: list[dict], seed: int = 11, b: int = 4000) -> dict:
    """per_position: list of position_chunk_stats() dicts for one model/condition/board."""
    chunked = bootstrap_mean_ci([p["chunked_recall"] for p in per_position], seed=seed)
    isolated = bootstrap_mean_ci([p["isolated_recall"] for p in per_position], seed=seed + 1)
    both = [p for p in per_position if p["chunked_recall"] is not None and p["isolated_recall"] is not None]
    diff = paired_diff_ci([p["chunked_recall"] for p in both], [p["isolated_recall"] for p in both], seed=seed + 2) if both else None
    counts = [p["pair_counts"] for p in per_position]
    point = _coherence(counts)
    coh = {"mean": point, "lo": None, "hi": None, "n_pairs": int(sum(c[1] + c[3] for c in counts))}
    if point is not None and counts:
        rng = np.random.default_rng(seed + 3)
        vals = []
        for _ in range(b):
            idx = rng.integers(0, len(counts), size=len(counts))
            v = _coherence([counts[i] for i in idx])
            if v is not None:
                vals.append(v)
        if vals:
            coh["lo"], coh["hi"] = float(np.quantile(vals, 0.025)), float(np.quantile(vals, 0.975))
    return {
        "chunked": chunked,
        "isolated": isolated,
        "diff": diff,
        "coherence": coh,
        "share_chunked": float(sum(p["n_chunked"] for p in per_position) / max(1, sum(p["n_chunked"] + p["n_isolated"] for p in per_position))),
    }
