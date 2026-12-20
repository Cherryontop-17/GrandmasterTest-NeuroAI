"""One command reproduces the whole experiment:

    python run_all.py              # everything (models only if keys are in .env)
    python run_all.py --until render
    python run_all.py --pilot      # 10 positions through the models first
    python run_all.py --force      # ignore cached intermediate files (not the model cache)

Stages: data -> render -> models -> score -> charts -> export
"""
from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "src"))

from grandmaster.config import CONDITION_ORDER, E, RESULTS, model_specs, read_json, write_json  # noqa: E402

STAGES = ["data", "render", "models", "score", "charts", "export"]


def stage_models(positions, pilot: bool) -> dict:
    from grandmaster.models import ModelError, QuotaExhausted, ask_model
    from grandmaster.render import image_path

    specs = model_specs()
    pilot_ids = {p["id"] for p in positions[: E["pilot_positions"]]}
    outputs: dict[str, dict] = {}
    run_log = {"models": [], "pilot": pilot, "n_positions": len(positions)}
    for spec in specs:
        mid = spec["id"]
        if not spec["key"]:
            print(f"[models] {mid}: no key in .env ({spec['env']}) -> skipped")
            run_log["models"].append({"id": mid, "model": spec["model"], "status": "skipped (no key)"})
            continue
        budget = int(spec.get("max_new_calls_per_run", 10**9))
        # pilot-only models (tiny free quotas) are queried only on the pilot subset; everything else is read from cache
        live = {p["id"] for p in positions} if pilot or not spec.get("pilot_only") else set()
        if pilot or spec.get("pilot_only"):
            live &= pilot_ids
        if pilot and not spec.get("pilot_only"):
            live = pilot_ids
        print(f"[models] {mid} ({spec['model']}): {len(live)*2*len(CONDITION_ORDER)} live images, budget {budget if budget < 10**9 else 'unlimited'}, rest from cache")
        outs, n_new, n_err, t0, stopped = {}, 0, 0, time.time(), None
        for pos in positions:
            for board in ("real", "random"):
                for cond in CONDITION_ORDER:
                    img = image_path(pos["id"], board, cond).read_bytes()
                    cache_only = stopped is not None or pos["id"] not in live or n_new >= budget
                    try:
                        rec = ask_model(spec, img, cache_only=cache_only)
                    except QuotaExhausted as ex:
                        stopped = str(ex)
                        print(f"    {ex}; using cache for the rest of this run")
                        rec = ask_model(spec, img, cache_only=True)
                    except ModelError as ex:
                        n_err += 1
                        print(f"    ! {pos['id']} {board} {cond}: {ex}")
                        if n_err >= 10:
                            stopped = "too many errors"
                            print(f"[models] {mid}: too many errors, cache only from here")
                        continue
                    if rec is None:
                        continue
                    outs[f"{pos['id']}|{board}|{cond}"] = rec["text"]
                    n_new += 0 if rec["cached"] else 1
            if len(outs) and len(outs) % 30 == 0:
                print(f"    {mid}: {len(outs)} done, {n_new} new calls, {time.time()-t0:.0f}s")
        covered = sorted({k.split("|")[0] for k in outs})
        if outs:
            outputs[mid] = outs
        run_log["models"].append({"id": mid, "model": spec["model"], "status": "ok" if outs else "no responses", "responses": len(outs), "new_calls": n_new, "errors": n_err, "positions_covered": len(covered), "stopped": stopped, "pilot_only": bool(spec.get("pilot_only"))})
        print(f"[models] {mid}: {len(outs)} responses covering {len(covered)} positions ({n_new} new calls)")
    write_json(RESULTS / "model_outputs.json", outputs)
    write_json(RESULTS / "run_log.json", run_log)
    return outputs


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--until", choices=STAGES, default="export")
    ap.add_argument("--pilot", action="store_true", help="only the first pilot_positions positions through the models")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    last = STAGES.index(args.until)

    from grandmaster.data import build_positions

    data = build_positions(force=args.force)
    positions = data["positions"]
    if last < 1:
        return

    from grandmaster.render import render_all

    render_all(positions, force=args.force)
    if last < 2:
        return

    outputs = stage_models(positions, args.pilot)
    if last < 3:
        return

    from grandmaster.analysis import score_everything

    summary = score_everything(positions, outputs)
    _print_summary(summary)
    if last < 4:
        return

    from grandmaster.charts import make_charts

    make_charts(summary)
    from grandmaster.paper import make_paper

    make_paper(summary)
    if last < 5:
        return

    from grandmaster.export_web import export

    export(positions, summary)
    print("[done] results in experiment/results, web data in web/src/data")


def _print_summary(summary: dict) -> None:
    print("\n=== recall accuracy (mean % of pieces on the right square) ===")
    for m in summary["models"]:
        for c in summary["conditions"]:
            a = summary["accuracy"][m].get(c)
            if not a:
                continue
            g = summary["gap"][m][c]
            print(f"  {m:20s} {c:7s} real {a['real']['mean']*100:5.1f}%  random {a['random']['mean']*100:5.1f}%  gap {g['mean']*100:+5.1f} [{g['lo']*100:+.1f},{g['hi']*100:+.1f}]")


if __name__ == "__main__":
    main()
