import random

import chess

from grandmaster.baselines import frequency_placement
from grandmaster.randomize import random_placement
from grandmaster.scoring import (
    mean_typicality,
    parse_placement,
    recall,
    typicality_table,
    wrong_placements,
)

START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR"


def test_recall_perfect_and_empty():
    t = parse_placement(START)
    assert recall(t, t) == (32, 32)
    assert recall(t, {}) == (0, 32)


def test_recall_counts_only_exact_symbol_on_square():
    t = parse_placement("4k3/8/8/8/8/8/8/4K2R")
    pred = parse_placement("4k3/8/8/8/8/8/8/4K1R1")  # rook one square off
    assert recall(t, pred) == (2, 3)
    assert wrong_placements(t, pred) == [(6, "R")]


def test_random_placement_constraints():
    pieces = ["K", "k", "P", "P", "p", "p", "N", "n", "R", "r", "Q", "q"]
    for seed in range(50):
        pl = random_placement(pieces, random.Random(seed))
        assert sorted(pl.values()) == sorted(pieces)
        kings = [sq for sq, s in pl.items() if s in "Kk"]
        assert chess.square_distance(*kings) > 1
        for sq, s in pl.items():
            if s in "Pp":
                assert chess.square_rank(sq) not in (0, 7)


def test_frequency_placement_prefers_common_squares():
    counts = {s: [0] * 64 for s in "PNBRQKpnbrqk"}
    counts["K"][6] = 1000  # white king usually on g1 (castled)
    counts["k"][62] = 1000  # black king usually on g8
    counts["R"][5] = 500
    pl = frequency_placement(["K", "k", "R"], counts)
    assert pl[6] == "K" and pl[62] == "k" and pl[5] == "R"


def test_typicality_percentiles():
    counts = {"N": list(range(64))}
    table = typicality_table(counts)
    assert table["N"][63] == 1.0 and table["N"][0] == 0.0
    assert mean_typicality([(63, "N"), (0, "N")], table) == 0.5
