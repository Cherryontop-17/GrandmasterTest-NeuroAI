"""Stage 1: download a Lichess open-database file and sample real positions.

Source: https://database.lichess.org (CC0). We download ONE monthly file
(configured in project_config.json), record its SHA-256, and read it with
python-chess. Everything downstream is derived deterministically from the
seed in project_config.json, so re-running gives the same positions.

Filters (all recorded in data/positions.json -> "provenance"):
  * both players rated >= min_elo
  * no bullet games
  * one position per game, at a random ply inside ply_range
  * 16..26 pieces on the board, game not over
Square-frequency statistics ("where does each piece usually stand?") are
computed from a DIFFERENT set of games in the same file, so the baseline
never sees the test positions.
"""
from __future__ import annotations

import hashlib
import io
import random
import re
from collections import Counter

import chess
import chess.pgn
import requests
import zstandard

from .config import DATA, E, RAW, SEED, read_json, write_json
from .randomize import random_placement

PIECE_SYMBOLS = ["P", "N", "B", "R", "Q", "K", "p", "n", "b", "r", "q", "k"]


def _download(url: str) -> tuple:
    name = url.rsplit("/", 1)[-1]
    path = RAW / name
    if not path.exists():
        print(f"[data] downloading {url}")
        tmp = path.with_suffix(".part")
        try:
            with requests.get(url, stream=True, timeout=120) as r:
                r.raise_for_status()
                with open(tmp, "wb") as f:
                    for chunk in r.iter_content(1 << 20):
                        f.write(chunk)
        except requests.exceptions.SSLError:
            # Some Windows Python installs lack the CA chain; curl uses the OS store.
            import subprocess

            print("[data] python SSL verification failed; retrying with curl")
            subprocess.run(["curl", "-sSL", "-o", str(tmp), url], check=True)
        tmp.rename(path)
    sha = hashlib.sha256(path.read_bytes()).hexdigest()
    print(f"[data] {name}: {path.stat().st_size/1e6:.1f} MB sha256={sha[:16]}…")
    return path, sha


def _game_stream(path):
    dctx = zstandard.ZstdDecompressor()
    fh = open(path, "rb")
    reader = dctx.stream_reader(fh)
    return io.TextIOWrapper(reader, encoding="utf-8", errors="replace")


def _qualifies(headers) -> bool:
    try:
        we, be = int(headers.get("WhiteElo", 0)), int(headers.get("BlackElo", 0))
    except ValueError:
        return False
    if we < E["min_elo"] or be < E["min_elo"]:
        return False
    if "Bullet" in headers.get("Event", ""):
        return False
    return True


def _piece_list(board: chess.Board) -> list[str]:
    return sorted(p.symbol() for p in board.piece_map().values())


def _placement_only(board: chess.Board) -> str:
    return board.board_fen()


def build_positions(force: bool = False) -> dict:
    out_path = DATA / "positions.json"
    freq_path = DATA / "square_frequency.json"
    if out_path.exists() and freq_path.exists() and not force:
        print("[data] positions.json + square_frequency.json exist; skipping")
        return read_json(out_path)

    path, sha = _download(E["lichess_file"])
    rng = random.Random(SEED)
    lo, hi = E["ply_range"]
    n_target = E["n_positions"]

    positions: list[dict] = []
    freq = {s: [0] * 64 for s in PIECE_SYMBOLS}
    freq_games = 0
    freq_positions = 0
    scanned = 0
    sample_pgn: list[str] = []

    for headers_text, movetext in _iter_game_blocks(_game_stream(path)):
        if len(positions) >= n_target and freq_games >= E["frequency_games"]:
            break
        scanned += 1
        hdr = dict(re.findall(r'\[(\w+) "([^"]*)"\]', headers_text))
        if not _qualifies(hdr):
            continue
        game = chess.pgn.read_game(io.StringIO(headers_text.rstrip() + "\n\n" + movetext.strip() + "\n"))
        if game is None:
            continue
        board = game.board()
        boards: list[tuple[int, chess.Board]] = []
        ply = 0
        for mv in game.mainline_moves():
            board.push(mv)
            ply += 1
            if lo <= ply <= hi and E["min_pieces"] <= len(board.piece_map()) <= E["max_pieces"]:
                boards.append((ply, board.copy(stack=False)))
            if ply > 120:
                break
        if len(positions) < n_target:
            if not boards:
                continue
            ply_pick, b = rng.choice(boards)
            if b.is_game_over():
                continue
            pieces = _piece_list(b)
            pid = f"P{len(positions)+1:02d}"
            positions.append(
                {
                    "id": pid,
                    "real_fen": _placement_only(b),
                    "random_fen": None,  # filled below
                    "n_pieces": len(pieces),
                    "pieces": pieces,
                    "ply": ply_pick,
                    "white": hdr.get("White"),
                    "black": hdr.get("Black"),
                    "white_elo": hdr.get("WhiteElo"),
                    "black_elo": hdr.get("BlackElo"),
                    "site": hdr.get("Site"),
                    "event": hdr.get("Event"),
                }
            )
            sample_pgn.append(str(game))
        elif freq_games < E["frequency_games"]:
            # Frequency statistics from positions at ply >= 20 of OTHER games.
            fb = game.board()
            p = 0
            for mv in game.mainline_moves():
                fb.push(mv)
                p += 1
                if p < 20:
                    continue
                if p > 100:
                    break
                for sq, piece in fb.piece_map().items():
                    freq[piece.symbol()][sq] += 1
                freq_positions += 1
            freq_games += 1

    if len(positions) < n_target:
        raise SystemExit(f"only found {len(positions)} qualifying games; relax filters")

    # Matched random controls: same multiset of pieces, random squares.
    for i, pos in enumerate(positions):
        prng = random.Random(SEED * 1000 + i)
        placement = random_placement(pos["pieces"], prng)
        b = chess.Board(None)
        for sq, sym in placement.items():
            b.set_piece_at(sq, chess.Piece.from_symbol(sym))
        pos["random_fen"] = b.board_fen()

    (DATA / "raw" / "sample_games.pgn").write_text("\n\n".join(sample_pgn), encoding="utf-8")
    result = {
        "provenance": {
            "source": E["lichess_file"],
            "licence": "CC0 (Lichess open database)",
            "sha256": sha,
            "filters": {
                "min_elo_both_players": E["min_elo"],
                "exclude_events_containing": "Bullet",
                "ply_range": E["ply_range"],
                "piece_count_range": [E["min_pieces"], E["max_pieces"]],
                "one_position_per_game": True,
            },
            "seed": SEED,
            "games_scanned": scanned,
            "frequency_games": freq_games,
            "frequency_positions": freq_positions,
            "random_control_constraints": [
                "same multiset of pieces as the matched real position",
                "no pawns on ranks 1 or 8",
                "kings not on adjacent squares",
            ],
        },
        "positions": positions,
    }
    write_json(out_path, result)
    write_json(
        freq_path,
        {
            "description": "Counts of each piece symbol on each square (0=a1..63=h8) across "
            "middle-game positions (ply 20-100) from games NOT used as test positions.",
            "games": freq_games,
            "positions": freq_positions,
            "counts": freq,
        },
    )
    summary = Counter(p["n_pieces"] for p in positions)
    print(f"[data] {len(positions)} positions, piece counts {dict(sorted(summary.items()))}")
    print(f"[data] frequency map from {freq_games} games / {freq_positions} positions")
    return result


def _iter_game_blocks(stream):
    """Yield (headers_text, movetext) for each game in PGN export format
    (header block, blank line, movetext, blank line)."""
    headers, moves, in_moves = [], [], False
    for line in stream:
        if line.startswith("["):
            if in_moves:
                yield "".join(headers), "".join(moves)
                headers, moves, in_moves = [], [], False
            headers.append(line)
        elif line.strip() == "":
            if headers and not in_moves:
                in_moves = True
            elif in_moves and moves:
                yield "".join(headers), "".join(moves)
                headers, moves, in_moves = [], [], False
        else:
            moves.append(line)
    if headers:
        yield "".join(headers), "".join(moves)
