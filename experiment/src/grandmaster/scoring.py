"""FEN parsing and scoring (recall accuracy, normalization typicality)."""
from __future__ import annotations

import re

FEN_RE = re.compile(r"([pnbrqkPNBRQK1-8]+/){7}[pnbrqkPNBRQK1-8]+")
VALID_CHARS = set("pnbrqkPNBRQK12345678/")


def extract_fen(text: str) -> str | None:
    """Pull the first thing that looks like a FEN piece-placement field out of
    free text (models often wrap it in backticks or add a sentence)."""
    if not text:
        return None
    cleaned = text.replace("`", " ").replace("**", " ")
    m = FEN_RE.search(cleaned)
    return m.group(0) if m else None


def parse_placement(fen: str, strict: bool = False) -> dict[int, str]:
    """Return {square_index 0..63 (a1=0, h8=63): piece symbol}.

    Lenient mode (default) tolerates ranks that over/under-fill: extra files are
    dropped, missing files are treated as empty. Strict mode raises ValueError.
    """
    if fen is None:
        raise ValueError("no FEN")
    field = fen.strip().split()[0]
    ranks = field.split("/")
    if strict and len(ranks) != 8:
        raise ValueError(f"expected 8 ranks, got {len(ranks)}")
    out: dict[int, str] = {}
    for i, rank_str in enumerate(ranks[:8]):
        rank = 7 - i
        file_ = 0
        for ch in rank_str:
            if ch.isdigit():
                file_ += int(ch)
            elif ch in "pnbrqkPNBRQK":
                if file_ < 8:
                    out[rank * 8 + file_] = ch
                elif strict:
                    raise ValueError("rank overflow")
                file_ += 1
            elif strict:
                raise ValueError(f"bad char {ch!r}")
        if strict and file_ != 8:
            raise ValueError(f"rank {rank+1} has {file_} files")
    return out


def is_valid_placement(fen: str | None) -> bool:
    if not fen:
        return False
    try:
        parse_placement(fen, strict=True)
        return True
    except ValueError:
        return False


def to_fen(placement: dict[int, str]) -> str:
    rows = []
    for rank in range(7, -1, -1):
        row, empty = "", 0
        for file_ in range(8):
            s = placement.get(rank * 8 + file_)
            if s:
                if empty:
                    row += str(empty)
                    empty = 0
                row += s
            else:
                empty += 1
        if empty:
            row += str(empty)
        rows.append(row)
    return "/".join(rows)


def recall(target: dict[int, str], pred: dict[int, str]) -> tuple[int, int]:
    """(# target pieces reproduced on the correct square, # target pieces)."""
    correct = sum(1 for sq, s in target.items() if pred.get(sq) == s)
    return correct, len(target)


def wrong_placements(target: dict[int, str], pred: dict[int, str]) -> list[tuple[int, str]]:
    """Predicted pieces that are NOT correct: (square, symbol) pairs."""
    return [(sq, s) for sq, s in pred.items() if target.get(sq) != s]


def typicality_table(freq_counts: dict[str, list[int]]) -> dict[str, list[float]]:
    """Percentile rank (0..1) of each square for each piece symbol, from counts.
    1.0 = the square where this piece appears most often in real games."""
    table = {}
    for sym, counts in freq_counts.items():
        order = sorted(range(64), key=lambda i: counts[i])
        pct = [0.0] * 64
        for rank, sq in enumerate(order):
            pct[sq] = rank / 63.0
        table[sym] = pct
    return table


def mean_typicality(pairs: list[tuple[int, str]], table: dict[str, list[float]]) -> float | None:
    vals = [table[s][sq] for sq, s in pairs if s in table]
    return sum(vals) / len(vals) if vals else None
