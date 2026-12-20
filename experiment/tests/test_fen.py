import pytest

from grandmaster.scoring import extract_fen, is_valid_placement, parse_placement, to_fen

START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR"


def test_roundtrip_start_position():
    p = parse_placement(START)
    assert len(p) == 32
    assert p[0] == "R" and p[4] == "K" and p[60] == "k" and p[63] == "r"
    assert to_fen(p) == START


def test_extract_from_chatty_text():
    txt = "Sure! Here is the FEN:\n`r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R` hope it helps"
    assert extract_fen(txt) == "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R"


def test_extract_returns_none_when_absent():
    assert extract_fen("I cannot see a board.") is None
    assert extract_fen("") is None


def test_strict_rejects_bad_rank_width():
    bad = "rnbqkbnr/ppppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR"  # 9 pawns on rank 7
    assert not is_valid_placement(bad)
    with pytest.raises(ValueError):
        parse_placement(bad, strict=True)


def test_lenient_truncates_overflow_and_pads_underflow():
    lenient = parse_placement("k7/ppppppppp/8/8/8/8/8/K6", strict=False)
    assert sum(1 for s in lenient.values() if s == "p") == 8
    assert lenient[56] == "k" and lenient[0] == "K"


def test_valid_placement_true_for_start():
    assert is_valid_placement(START)
