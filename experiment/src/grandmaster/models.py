"""Stage 3: ask vision models to reconstruct each board image as FEN.

* Same prompt for every model (project_config.json -> experiment.prompt)
* temperature 0, small max_tokens
* every response cached on disk at cache/<sha256>.json keyed by
  (provider, model, prompt, image bytes) so re-runs cost nothing
* polite rate limiting: a minimum interval per provider plus exponential
  backoff that honours Retry-After on HTTP 429 / 5xx
No API key is ever read from the repo; keys come from experiment/.env.
"""
from __future__ import annotations

import base64
import hashlib
import json
import os
import time
from pathlib import Path

import requests

try:  # use the OS certificate store (fixes CERTIFICATE_VERIFY_FAILED on some Windows machines)
    import truststore

    truststore.inject_into_ssl()
except ImportError:  # pragma: no cover
    pass

from .config import CACHE, E

DEFAULT_MIN_INTERVAL = {"gemini": 6.5, "anthropic": 1.5, "openai": 1.0, "groq": 2.5}
MAX_ATTEMPTS = 6


class ModelError(RuntimeError):
    pass


class QuotaExhausted(ModelError):
    """The provider's daily quota is used up: stop calling this model for the rest of the run."""


def _cache_key(provider: str, model: str, prompt: str, image: bytes) -> Path:
    h = hashlib.sha256()
    h.update(f"{provider}|{model}|{prompt}|".encode())
    h.update(hashlib.sha256(image).digest())
    return CACHE / f"{h.hexdigest()}.json"


def _b64(image: bytes) -> str:
    return base64.b64encode(image).decode()


def _request_gemini(model, key, prompt, image, spec=None):
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    gen = {"temperature": 0, "maxOutputTokens": 400}
    # "thinking" models spend the output budget on hidden reasoning; the config can turn it off
    # (project_config.json -> models[].thinking_budget) so every model answers under the same rules
    if spec and spec.get("thinking_budget") is not None:
        gen["thinkingConfig"] = {"thinkingBudget": int(spec["thinking_budget"])}
        gen["maxOutputTokens"] = 1024
    body = {
        "contents": [{"parts": [{"inline_data": {"mime_type": "image/png", "data": _b64(image)}}, {"text": prompt}]}],
        "generationConfig": gen,
    }
    headers = {"x-goog-api-key": key, "content-type": "application/json"}  # header, so the key never lands in logs/URLs
    r = requests.post(url, headers=headers, json=body, timeout=120)
    return r, lambda j: "".join(p.get("text", "") for p in j["candidates"][0]["content"]["parts"] if "text" in p)


def _request_anthropic(model, key, prompt, image, spec=None):
    url = "https://api.anthropic.com/v1/messages"
    headers = {"x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"}
    body = {
        "model": model,
        "max_tokens": 400,
        "temperature": 0,
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "image", "source": {"type": "base64", "media_type": "image/png", "data": _b64(image)}},
                    {"type": "text", "text": prompt},
                ],
            }
        ],
    }
    r = requests.post(url, headers=headers, json=body, timeout=120)
    return r, lambda j: "".join(c.get("text", "") for c in j["content"] if c.get("type") == "text")


def _request_openai_compat(base_url, model, key, prompt, image, temperature_ok=True):
    url = f"{base_url}/chat/completions"
    headers = {"Authorization": f"Bearer {key}", "content-type": "application/json"}
    body = {
        "model": model,
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "image_url", "image_url": {"url": f"data:image/png;base64,{_b64(image)}"}},
                    {"type": "text", "text": prompt},
                ],
            }
        ],
        "max_completion_tokens": 400,
    }
    if temperature_ok:
        body["temperature"] = 0
    r = requests.post(url, headers=headers, json=body, timeout=120)
    if r.status_code == 400 and "temperature" in r.text and temperature_ok:
        return _request_openai_compat(base_url, model, key, prompt, image, temperature_ok=False)
    if r.status_code == 400 and "max_completion_tokens" in r.text:
        body.pop("max_completion_tokens")
        body["max_tokens"] = 400
        r = requests.post(url, headers=headers, json=body, timeout=120)
    return r, lambda j: j["choices"][0]["message"]["content"]


PROVIDERS = {
    "gemini": _request_gemini,
    "anthropic": _request_anthropic,
    "openai": lambda m, k, p, i, spec=None: _request_openai_compat("https://api.openai.com/v1", m, k, p, i),
    "groq": lambda m, k, p, i, spec=None: _request_openai_compat("https://api.groq.com/openai/v1", m, k, p, i),
}

_last_call: dict[str, float] = {}


def _throttle(provider: str) -> None:
    interval = float(os.environ.get(f"{provider.upper()}_MIN_INTERVAL_S", DEFAULT_MIN_INTERVAL.get(provider, 1.0)))
    last = _last_call.get(provider, 0.0)
    wait = last + interval - time.time()
    if wait > 0:
        time.sleep(wait)
    _last_call[provider] = time.time()


def ask_model(spec: dict, image: bytes, prompt: str | None = None, cache_only: bool = False) -> dict | None:
    """Return {"text", "cached", "latency_s", "model", "provider"}; with cache_only, None when not cached."""
    prompt = prompt or E["prompt"]
    provider, model, key = spec["provider"], spec["model"], spec["key"]
    cpath = _cache_key(provider, model, prompt, image)
    if cpath.exists():
        d = json.loads(cpath.read_text(encoding="utf-8"))
        d["cached"] = True
        return d
    if cache_only:
        return None
    if not key:
        raise ModelError(f"no API key for {provider} ({spec['env']})")

    fn = PROVIDERS[provider]
    delay = 4.0
    last_err = ""
    for attempt in range(1, MAX_ATTEMPTS + 1):
        _throttle(provider)
        t0 = time.time()
        try:
            r, extract = fn(model, key, prompt, image, spec)
        except requests.RequestException as ex:  # network hiccup
            last_err = f"network: {ex}"
            time.sleep(delay)
            delay *= 2
            continue
        latency = time.time() - t0
        if r.status_code == 200:
            j = r.json()
            try:
                text = extract(j)
            except (KeyError, IndexError, TypeError):
                text = ""
            rec = {
                "provider": provider,
                "model": model,
                "text": text,
                "latency_s": round(latency, 2),
                "status": 200,
                "ts": time.strftime("%Y-%m-%dT%H:%M:%S"),
                "usage": j.get("usage") or j.get("usageMetadata"),
            }
            cpath.write_text(json.dumps(rec, ensure_ascii=False), encoding="utf-8")
            rec["cached"] = False
            return rec
        if r.status_code == 429 and ("per day" in r.text.lower() or "perday" in r.text.lower()):
            raise QuotaExhausted(f"{provider}/{model}: daily free-tier quota exhausted")
        if r.status_code in (429, 500, 502, 503, 504, 529):
            retry_after = r.headers.get("Retry-After")
            wait = float(retry_after) if retry_after and retry_after.replace(".", "").isdigit() else delay
            print(f"    [{provider}] HTTP {r.status_code}; waiting {wait:.0f}s (attempt {attempt}/{MAX_ATTEMPTS})")
            time.sleep(min(wait, 120))
            delay = min(delay * 2, 120)
            last_err = f"HTTP {r.status_code}: {r.text[:200]}"
            continue
        raise ModelError(f"{provider} HTTP {r.status_code}: {r.text[:300]}")
    raise ModelError(f"{provider} gave up after {MAX_ATTEMPTS} attempts: {last_err}")
