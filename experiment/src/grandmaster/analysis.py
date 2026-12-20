"""Stage 4: score every response, compute statistics, write results/*.json + csv."""
from __future__ import annotations

import csv
import random
from collections import defaultdict

import numpy as np

from .baselines import frequency_fen, random_fen
from .chunks import aggregate_chunks, position_chunk_stats
from .config import CONDITION_ORDER, DATA, RESULTS, SEED, read_json, write_json
from .scoring import (
    extract_fen,
    is_valid_placement,
    mean_typicality,
    parse_placement,
    recall,
    typicality_table,
    wrong_placements,
)
from .stats import bootstrap_mean_ci, one_sample_vs_value, paired_diff_ci

PIECE_SYMBOLS = ["P", "N", "B", "R", "Q", "K", "p", "n", "b", "r", "q", "k"]


def _score_one(target_fen: str, pred_fen: str | None, table) -> dict:
    target = parse_placement(target_fen)
    if pred_fen:
        pred = parse_placement(pred_fen)
    else:
        pred = {}
    correct, n = recall(target, pred)
    wrong = wrong_placements(target, pred)
    return {
        "n_pieces": n,
        "correct": correct,
        "recall": correct / n,
        "valid_fen": is_valid_placement(pred_fen),
        "n_predicted": len(pred),
        "n_wrong": len(wrong),
        "wrong_typicality": mean_typicality(wrong, table),
        "target_typicality": mean_typicality(list(target.items()), table),
        "wrong_pairs": wrong,
        "chunk_stats": position_chunk_stats(target, pred),
    }


def score_everything(positions: list[dict], model_outputs: dict[str, dict[str, dict]]) -> dict:
    """model_outputs[model_id][f"{pos_id}|{board}|{cond}"] = raw text (or None).
    Baselines are added here. Returns the long table + aggregates."""
    freq = read_json(DATA / "square_frequency.json")["counts"]
    table = typicality_table(freq)
    rows: list[dict] = []

    # --- baselines (same row format, condition = "all") ---
    rrng = random.Random(SEED + 7)
    for pos in positions:
        for board in ("real", "random"):
            target = pos[f"{board}_fen"]
            fb = frequency_fen(pos["pieces"], freq)
            for cond in CONDITION_ORDER:
                s = _score_one(target, fb, table)
                rows.append({"model": "baseline_frequency", "condition": cond, "position": pos["id"], "board": board, "fen": fb, **s})
                # random baseline: average of 50 draws per cell
                draws = [_score_one(target, random_fen(pos["pieces"], rrng), table) for _ in range(50)]
                rows.append(
                    {
                        "model": "baseline_random",
                        "condition": cond,
                        "position": pos["id"],
                        "board": board,
                        "n_pieces": s["n_pieces"],
                        "correct": float(np.mean([d["correct"] for d in draws])),
                        "recall": float(np.mean([d["recall"] for d in draws])),
                        "valid_fen": True,
                        "n_predicted": s["n_pieces"],
                        "n_wrong": float(np.mean([d["n_wrong"] for d in draws])),
                        "wrong_typicality": float(np.mean([d["wrong_typicality"] for d in draws if d["wrong_typicality"] is not None])),
                        "target_typicality": s["target_typicality"],
                        "wrong_pairs": [],
                        "chunk_stats": None,
                    }
                )

    # --- models ---
    for model_id, outputs in model_outputs.items():
        for pos in positions:
            for board in ("real", "random"):
                for cond in CONDITION_ORDER:
                    key = f"{pos['id']}|{board}|{cond}"
                    if key not in outputs:
                        continue
                    text = outputs[key]
                    fen = extract_fen(text or "")
                    s = _score_one(pos[f"{board}_fen"], fen, table)
                    rows.append({"model": model_id, "condition": cond, "position": pos["id"], "board": board, "raw": text, "fen": fen, **s})

    aggregates = aggregate(rows, table, freq)
    _write_csv(rows)
    write_json(RESULTS / "scores_long.json", [{k: v for k, v in r.items() if k not in ("wrong_pairs", "chunk_stats")} for r in rows])
    write_json(RESULTS / "summary.json", aggregates)
    return aggregates


def _write_csv(rows):
    cols = ["model", "condition", "position", "board", "n_pieces", "correct", "recall", "valid_fen", "n_predicted", "n_wrong", "wrong_typicality", "target_typicality", "fen"]
    with open(RESULTS / "scores.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        for r in rows:
            w.writerow(r)


def aggregate(rows: list[dict], table, freq) -> dict:
    by = defaultdict(list)
    for r in rows:
        by[(r["model"], r["condition"], r["board"])].append(r)
    models = sorted({r["model"] for r in rows}, key=lambda m: (m.startswith("baseline"), m))

    out = {"models": models, "conditions": CONDITION_ORDER, "accuracy": {}, "gap": {}, "gap_trend": {}, "normalization": {}, "validity": {}, "heatmaps": {}, "chunks": {}, "n_positions": len({r["position"] for r in rows})}

    for m in models:
        out["accuracy"][m] = {}
        out["gap"][m] = {}
        out["validity"][m] = {}
        gaps_by_cond = {}
        for c in CONDITION_ORDER:
            real = sorted(by[(m, c, "real")], key=lambda r: r["position"])
            rand = sorted(by[(m, c, "random")], key=lambda r: r["position"])
            if not real or not rand:
                continue
            out["accuracy"][m][c] = {
                "real": bootstrap_mean_ci([r["recall"] for r in real], seed=1),
                "random": bootstrap_mean_ci([r["recall"] for r in rand], seed=2),
            }
            # matched pairs by position id
            rd = {r["position"]: r["recall"] for r in rand}
            pairs = [(r["recall"], rd[r["position"]]) for r in real if r["position"] in rd]
            gap = paired_diff_ci([a for a, _ in pairs], [b for _, b in pairs], seed=3)
            out["gap"][m][c] = gap
            gaps_by_cond[c] = {r["position"]: r["recall"] - rd[r["position"]] for r in real if r["position"] in rd}
            out["validity"][m][c] = {
                "real": float(np.mean([r["valid_fen"] for r in real])),
                "random": float(np.mean([r["valid_fen"] for r in rand])),
            }
        # does the gap grow with degradation? heavy gap - clear gap, matched by position
        if "clear" in gaps_by_cond and "heavy" in gaps_by_cond:
            common = sorted(set(gaps_by_cond["clear"]) & set(gaps_by_cond["heavy"]))
            out["gap_trend"][m] = paired_diff_ci(
                [gaps_by_cond["heavy"][p] for p in common], [gaps_by_cond["clear"][p] for p in common], seed=4
            )
            # per-position slope across the 3 levels (0,1,2)
            slopes = []
            for p in common:
                ys = [gaps_by_cond[c].get(p) for c in CONDITION_ORDER]
                if None not in ys:
                    slopes.append(float(np.polyfit([0, 1, 2], ys, 1)[0]))
            out["gap_trend"][m]["slope_per_level"] = bootstrap_mean_ci(slopes, seed=5)

        # normalization: on RANDOM boards, are wrong placements more "typical" than the true random squares?
        out["normalization"][m] = {}
        for c in CONDITION_ORDER:
            rand = by[(m, c, "random")]
            if not rand:
                continue
            wt = [r["wrong_typicality"] for r in rand if r["wrong_typicality"] is not None]
            tt = [r["target_typicality"] for r in rand if r["target_typicality"] is not None]
            chance = float(np.mean(tt)) if tt else 0.5
            res = one_sample_vs_value(wt, chance, seed=6)
            # share of wrong placements in the top quartile of typical squares (chance ~ 0.25)
            top = []
            for r in rand:
                for sq, s in r.get("wrong_pairs", []):
                    top.append(1.0 if table[s][sq] >= 0.75 else 0.0)
            res["top_quartile_share"] = float(np.mean(top)) if top else None
            res["top_quartile_chance"] = 0.25
            res["n_wrong_placements"] = len(top)
            out["normalization"][m][c] = res

        # chunk analysis (Chase & Simon relations): chunked vs isolated pieces, pair coherence
        out["chunks"][m] = {}
        for c in CONDITION_ORDER:
            entry = {}
            for board in ("real", "random"):
                stats_ = [r["chunk_stats"] for r in by[(m, c, board)] if r.get("chunk_stats")]
                if stats_:
                    entry[board] = aggregate_chunks(stats_)
            if entry:
                out["chunks"][m][c] = entry

        # heatmaps of wrong placements on random boards (pooled over conditions), per piece symbol
        hm = {s: [0] * 64 for s in PIECE_SYMBOLS}
        for c in CONDITION_ORDER:
            for r in by[(m, c, "random")]:
                for sq, s in r.get("wrong_pairs", []):
                    hm[s][sq] += 1
        if not m.startswith("baseline"):
            out["heatmaps"][m] = hm

    out["frequency_map"] = freq
    return out
