"""Bootstrap confidence intervals and simple significance tests."""
from __future__ import annotations

import numpy as np
from scipy import stats as sps

B = 4000


def bootstrap_mean_ci(values, seed: int = 0, b: int = B, alpha: float = 0.05) -> dict:
    x = np.asarray([v for v in values if v is not None], dtype=float)
    if len(x) == 0:
        return {"mean": None, "lo": None, "hi": None, "n": 0}
    rng = np.random.default_rng(seed)
    idx = rng.integers(0, len(x), size=(b, len(x)))
    means = x[idx].mean(axis=1)
    return {
        "mean": float(x.mean()),
        "lo": float(np.quantile(means, alpha / 2)),
        "hi": float(np.quantile(means, 1 - alpha / 2)),
        "n": int(len(x)),
    }


def paired_diff_ci(a, b_, seed: int = 0) -> dict:
    """CI for mean(a - b) over matched pairs, plus Wilcoxon signed-rank p-value."""
    a = np.asarray(a, dtype=float)
    b_ = np.asarray(b_, dtype=float)
    d = a - b_
    out = bootstrap_mean_ci(d, seed=seed)
    if len(d) >= 6 and np.any(d != 0):
        try:
            out["wilcoxon_p"] = float(sps.wilcoxon(a, b_, zero_method="zsplit").pvalue)
        except ValueError:
            out["wilcoxon_p"] = None
    else:
        out["wilcoxon_p"] = None
    return out


def one_sample_vs_value(values, value: float, seed: int = 0) -> dict:
    """Is mean(values) different from a fixed chance value? Bootstrap CI + t-test."""
    x = np.asarray([v for v in values if v is not None], dtype=float)
    out = bootstrap_mean_ci(x, seed=seed)
    out["chance"] = value
    if len(x) >= 3 and x.std() > 0:
        out["t_p"] = float(sps.ttest_1samp(x, value).pvalue)
    else:
        out["t_p"] = None
    return out
