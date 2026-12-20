"""Single source of configuration: reads ../project_config.json and defines paths."""
from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
EXP = ROOT / "experiment"
CFG = json.loads((ROOT / "project_config.json").read_text(encoding="utf-8"))
E = CFG["experiment"]

DATA = EXP / "data"
RAW = DATA / "raw"
IMAGES = EXP / "images"
CACHE = EXP / "cache"
RESULTS = EXP / "results"
CHARTS = RESULTS / "charts"
WEB_DATA = ROOT / "web" / "src" / "data"

for _d in (DATA, RAW, IMAGES, CACHE, RESULTS, CHARTS):
    _d.mkdir(parents=True, exist_ok=True)

SEED: int = int(E["seed"])
CONDITIONS: dict = E["conditions"]
CONDITION_ORDER = list(CONDITIONS.keys())  # clear, medium, heavy


def load_env() -> None:
    """Load experiment/.env (never committed) into os.environ."""
    try:
        from dotenv import load_dotenv

        load_dotenv(EXP / ".env")
    except Exception:  # pragma: no cover - dotenv is optional at runtime
        pass


def model_specs() -> list[dict]:
    """Model entries from config, with env-var overrides for the model name."""
    load_env()
    specs = []
    for m in E["models"]:
        m = dict(m)
        override = os.environ.get(f"{m['provider'].upper()}_MODEL")
        if override:
            m["model"] = override
        m["key"] = os.environ.get(m["env"], "").strip()
        specs.append(m)
    return specs


def write_json(path: Path, obj) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, indent=2, ensure_ascii=False), encoding="utf-8")


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))
