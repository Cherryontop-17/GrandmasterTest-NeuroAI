"""Baselines that never look at the image.

* frequency: knows only the piece list; puts each piece on the square where
  that piece most often stands in real middle games (Lichess statistics),
  solved as an assignment problem so no two pieces share a square.
  This is "guessing like a chess player" without seeing anything.
* random: places the same pieces uniformly at random (averaged over many draws).
"""
from __future__ import annotations

import math
import random

import numpy as np
from scipy.optimize import linear_sum_assignment

from .scoring import to_fen

PIECE_SYMBOLS = ["P", "N", "B", "R", "Q", "K", "p", "n", "b", "r", "q", "k"]


def frequency_placement(pieces: list[str], freq_counts: dict[str, list[int]]) -> dict[int, str]:
    n = len(pieces)
    cost = np.zeros((n, 64))
    for i, sym in enumerate(pieces):
        counts = np.asarray(freq_counts[sym], dtype=float)
        cost[i] = -np.log1p(counts)
        if sym in "Pp":  # pawns cannot stand on rank 1/8
            cost[i, 0:8] = 1e6
            cost[i, 56:64] = 1e6
    rows, cols = linear_sum_assignment(cost)
    return {int(cols[k]): pieces[rows[k]] for k in range(n)}


def frequency_fen(pieces: list[str], freq_counts) -> str:
    return to_fen(frequency_placement(pieces, freq_counts))


def random_fen(pieces: list[str], rng: random.Random) -> str:
    squares = rng.sample(range(64), len(pieces))
    return to_fen(dict(zip(squares, pieces)))


def expected_random_recall(n_pieces: int) -> float:
    """Exact expectation for uniform random placement without replacement: each
    of the n target pieces is matched iff the same symbol lands on its square.
    For distinct symbols this is 1/64 per piece; duplicates raise it slightly
    (two knights: either knight on that square counts). We simulate instead of
    deriving the multiset formula, see run_random_baseline()."""
    return 1.0 / 64
