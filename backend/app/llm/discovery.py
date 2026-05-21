"""Live-fetch each provider's currently-supported models.

Why this exists: providers retire models without notice. Groq decommissioned
`qwen-2.5-coder-32b` in early 2026 and our hardcoded default broke the chat.
Instead of guessing what's available, ask each provider what they currently
serve and intersect with our curated `free_models` list.

Every provider in `providers.PROVIDERS` exposes `/v1/models` (OpenAI-compatible
shape: `{"data": [{"id": "...", "object": "model", ...}]}`). We hit that with
the right auth and cache for an hour.

The cache lives in-process — fine for the single-user desktop. If we ever
multi-tenant this, externalize to Redis.
"""

from __future__ import annotations

import os
import time
from dataclasses import dataclass
from typing import Optional

import httpx

from ..wizard.api_keys import get_key
from .providers import PROVIDERS, ProviderConfig


_CACHE_TTL_SECONDS = 3600.0  # 1 hour
_CACHE: dict[str, tuple[float, list[str]]] = {}


@dataclass
class ProviderAvailability:
    provider_id: str
    reachable: bool
    models: list[str]            # every id the provider returned
    free_intersect: list[str]    # provider models ∩ our curated free_models
    extras: list[str]            # provider models NOT in our curated list (advisory)
    missing: list[str]           # our curated list that the provider didn't return
    cached_at: Optional[float]   # epoch seconds; None if fresh fetch failed
    reason: Optional[str]        # human-readable error when reachable=False


def _auth_header(p: ProviderConfig) -> Optional[dict[str, str]]:
    """Same precedence as router._auth_header but tolerates missing keys —
    we return None to signal 'skip this provider, no auth configured'."""
    if not p.requires_key:
        return {"Authorization": "Bearer ollama"}  # Ollama accepts anything
    if not p.api_key_env:
        return None
    key = os.environ.get(p.api_key_env) or get_key(p.id)
    if not key:
        return None
    return {"Authorization": f"Bearer {key}"}


async def list_available_models(provider_id: str, force_refresh: bool = False) -> ProviderAvailability:
    """Return what `provider_id` actually serves right now, with caching.

    On error (no key / unreachable / 4xx), returns reachable=False with a
    human-readable reason and empty model lists. Never raises into the caller.
    """
    p = PROVIDERS.get(provider_id)
    if not p:
        return ProviderAvailability(
            provider_id=provider_id,
            reachable=False,
            models=[], free_intersect=[], extras=[], missing=list(p.free_models) if p else [],
            cached_at=None,
            reason=f"Unknown provider: {provider_id}",
        )

    # Cache hit
    if not force_refresh and provider_id in _CACHE:
        ts, models = _CACHE[provider_id]
        if time.time() - ts < _CACHE_TTL_SECONDS:
            return _build_availability(p, models, cached_at=ts, reachable=True, reason=None)

    headers = _auth_header(p)
    if headers is None:
        return ProviderAvailability(
            provider_id=provider_id,
            reachable=False,
            models=[], free_intersect=[], extras=[], missing=list(p.free_models),
            cached_at=None,
            reason=f"No API key configured. Add one in Settings, or set ${p.api_key_env}.",
        )

    url = f"{p.base_url}/models"
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            r = await client.get(url, headers={**headers, "Accept": "application/json"})
    except httpx.HTTPError as e:
        return ProviderAvailability(
            provider_id=provider_id,
            reachable=False,
            models=[], free_intersect=[], extras=[], missing=list(p.free_models),
            cached_at=None,
            reason=f"Network error: {e}",
        )

    if r.status_code == 401 or r.status_code == 403:
        return ProviderAvailability(
            provider_id=provider_id,
            reachable=False,
            models=[], free_intersect=[], extras=[], missing=list(p.free_models),
            cached_at=None,
            reason=f"{p.display_name} rejected the API key (HTTP {r.status_code}). Re-paste it in Settings.",
        )
    if r.status_code >= 400:
        return ProviderAvailability(
            provider_id=provider_id,
            reachable=False,
            models=[], free_intersect=[], extras=[], missing=list(p.free_models),
            cached_at=None,
            reason=f"HTTP {r.status_code}: {r.text[:200]}",
        )

    try:
        data = r.json()
    except ValueError:
        return ProviderAvailability(
            provider_id=provider_id,
            reachable=False,
            models=[], free_intersect=[], extras=[], missing=list(p.free_models),
            cached_at=None,
            reason="Response wasn't JSON.",
        )

    # OpenAI shape: {"data": [{"id": "...", ...}, ...]}
    # Some providers return a flat list, or {"models": [...]} — be tolerant.
    raw_list = data.get("data") if isinstance(data, dict) else None
    if raw_list is None and isinstance(data, dict):
        raw_list = data.get("models")
    if raw_list is None and isinstance(data, list):
        raw_list = data
    if not isinstance(raw_list, list):
        return ProviderAvailability(
            provider_id=provider_id,
            reachable=False,
            models=[], free_intersect=[], extras=[], missing=list(p.free_models),
            cached_at=None,
            reason="Unexpected /models response shape.",
        )

    ids: list[str] = []
    for entry in raw_list:
        if isinstance(entry, str):
            ids.append(entry)
        elif isinstance(entry, dict):
            mid = entry.get("id") or entry.get("name") or entry.get("model")
            if isinstance(mid, str):
                ids.append(mid)
    # Dedupe, stable order
    seen = set()
    ids = [x for x in ids if not (x in seen or seen.add(x))]

    now = time.time()
    _CACHE[provider_id] = (now, ids)
    return _build_availability(p, ids, cached_at=now, reachable=True, reason=None)


def _build_availability(
    p: ProviderConfig,
    ids: list[str],
    cached_at: Optional[float],
    reachable: bool,
    reason: Optional[str],
) -> ProviderAvailability:
    free_set = set(p.free_models)
    free_intersect = [m for m in ids if m in free_set]
    extras = [m for m in ids if m not in free_set]
    missing = [m for m in p.free_models if m not in set(ids)]
    return ProviderAvailability(
        provider_id=p.id,
        reachable=reachable,
        models=ids,
        free_intersect=free_intersect,
        extras=extras,
        missing=missing,
        cached_at=cached_at,
        reason=reason,
    )


def clear_cache(provider_id: Optional[str] = None) -> None:
    if provider_id:
        _CACHE.pop(provider_id, None)
    else:
        _CACHE.clear()


def cache_snapshot() -> dict[str, dict]:
    """For diagnostics. Returns {provider_id: {cached_at, model_count}}."""
    return {
        pid: {"cached_at": ts, "model_count": len(models)}
        for pid, (ts, models) in _CACHE.items()
    }
