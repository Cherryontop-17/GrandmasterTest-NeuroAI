"""Matched random controls: same pieces, random squares (Chase & Simon style)."""
from __future__ import annotations

import random

import chess


def _ok(placement: dict[int, str]) -> bool:
    kings = [sq for sq, s in placement.items() if s in "Kk"]
    if len(kings) == 2 and chess.square_distance(kings[0], kings[1]) <= 1:
        return False
    for sq, s in placement.items():
        if s in "Pp" and chess.square_rank(sq) in (0, 7):
            return False
    return True


def random_placement(pieces: list[str], rng: random.Random, max_tries: int = 10_000) -> dict[int, str]:
    """Return {square_index: piece_symbol} with constraints:
    kings not adjacent, no pawns on the first/last rank."""
    if len(pieces) > 64:
        raise ValueError("too many pieces")
    for _ in range(max_tries):
        squares = rng.sample(range(64), len(pieces))
        placement = dict(zip(squares, pieces))
        if _ok(placement):
            return placement
    raise RuntimeError("could not satisfy placement constraints")
