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
    from grandmaster.models import ModelError, ask_model
    from grandmaster.render import image_path

    specs = model_specs()
    subset = positions[: E["pilot_positions"]] if pilot else positions
    outputs: dict[str, dict] = {}
    run_log = {"models": [], "pilot": pilot, "n_positions": len(subset)}
    for spec in specs:
        mid = spec["id"]
        if not spec["key"]:
            print(f"[models] {mid}: no key in .env ({spec['env']}) -> skipped")
            run_log["models"].append({"id": mid, "model": spec["model"], "status": "skipped (no key)"})
            continue
        print(f"[models] {mid} ({spec['model']}): {len(subset)*2*len(CONDITION_ORDER)} images")
        outs, n_new, n_err, t0 = {}, 0, 0, time.time()
        for pos in subset:
            for board in ("real", "random"):
                for cond in CONDITION_ORDER:
                    img = image_path(pos["id"], board, cond).read_bytes()
                    try:
                        rec = ask_model(spec, img)
                        outs[f"{pos['id']}|{board}|{cond}"] = rec["text"]
                        n_new += 0 if rec["cached"] else 1
                    except ModelError as ex:
                        n_err += 1
                        print(f"    ! {pos['id']} {board} {cond}: {ex}")
                        if n_err >= 10:
                            print(f"[models] {mid}: too many errors, stopping this model")
                            break
                if n_err >= 10:
                    break
            if n_err >= 10:
                break
            done = len(outs)
            if done % 30 == 0:
                print(f"    {mid}: {done} done, {n_new} new calls, {time.time()-t0:.0f}s")
        outputs[mid] = outs
        run_log["models"].append({"id": mid, "model": spec["model"], "status": "ok", "responses": len(outs), "new_calls": n_new, "errors": n_err})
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
