"""Stage 6: export compact JSON for the website (web/src/data)."""
from __future__ import annotations

import shutil

from .config import CONDITION_ORDER, DATA, E, RESULTS, WEB_DATA, read_json, write_json


def _round(x, nd=4):
    return None if x is None else round(x, nd)


def export(positions: list[dict], summary: dict) -> None:
    WEB_DATA.mkdir(parents=True, exist_ok=True)
    run_log = read_json(RESULTS / "run_log.json") if (RESULTS / "run_log.json").exists() else {}

    # 1. results for the charts
    res = {
        "conditions": CONDITION_ORDER,
        "condition_settings": E["conditions"],
        "models": [],
        "n_positions": summary["n_positions"],
        "run_log": run_log,
        "prompt": E["prompt"],
    }
    for m in summary["models"]:
        entry = {"id": m, "accuracy": {}, "gap": {}, "normalization": {}, "validity": summary["validity"].get(m, {})}
        for c in CONDITION_ORDER:
            a = summary["accuracy"].get(m, {}).get(c)
            if a:
                entry["accuracy"][c] = {b: {k: _round(v) for k, v in a[b].items()} for b in ("real", "random")}
            g = summary["gap"].get(m, {}).get(c)
            if g:
                entry["gap"][c] = {k: _round(v) for k, v in g.items()}
            n = summary["normalization"].get(m, {}).get(c)
            if n:
                entry["normalization"][c] = {k: _round(v) for k, v in n.items()}
        ch = summary.get("chunks", {}).get(m)
        if ch:
            entry["chunks"] = ch
        gt = summary["gap_trend"].get(m)
        if gt:
            entry["gap_trend"] = {k: (v if isinstance(v, dict) else _round(v)) for k, v in gt.items()}
        res["models"].append(entry)
    write_json(WEB_DATA / "results.json", res)

    # 2. heatmaps (frequency map + per-model wrong placements)
    write_json(WEB_DATA / "heatmaps.json", {"frequency": summary["frequency_map"], "models": summary.get("heatmaps", {})})

    # 3. positions for the "test your brain" game (fens only, no personal data)
    write_json(
        WEB_DATA / "positions.json",
        [{"id": p["id"], "real": p["real_fen"], "random": p["random_fen"], "n": p["n_pieces"]} for p in positions],
    )

    # 4. human reference + provenance
    shutil.copy(DATA / "human_reference.json", WEB_DATA / "human_reference.json")
    prov = read_json(DATA / "positions.json")["provenance"]
    write_json(WEB_DATA / "provenance.json", prov)
    if (RESULTS / "render_settings.json").exists():
        shutil.copy(RESULTS / "render_settings.json", WEB_DATA / "render_settings.json")

    # 5. a handful of sample images for the methods section
    img_dir = WEB_DATA.parent.parent / "public" / "samples"
    img_dir.mkdir(parents=True, exist_ok=True)
    from .render import image_path

    for board in ("real", "random"):
        for c in CONDITION_ORDER:
            src = image_path(positions[0]["id"], board, c)
            if src.exists():
                shutil.copy(src, img_dir / f"{board}_{c}.png")
    print(f"[export] web data written to {WEB_DATA}")
