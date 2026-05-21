"""Unified chat() interface in front of all providers.

Every provider in `providers.PROVIDERS` exposes an OpenAI-compatible /chat/completions
endpoint, so the router is a single httpx call with provider-specific base URL + auth.

This is the integration point the agent loop calls — and what the renderer hits when
the user clicks "Power mode" to switch backends for a single turn.

Note: this is intentionally a thin shim. The full agent loop will be provided by the
forked OpenHands runtime (see plan, Phase 1). This router exists so the wizard and
settings UI have something to talk to before OpenHands is wired in.
"""

from __future__ import annotations

import json
import os
from dataclasses import dataclass
from typing import AsyncIterator, Optional

import httpx

from .providers import PROVIDERS, ProviderConfig
from ..wizard.api_keys import get_key as get_saved_key


class ProviderError(RuntimeError):
    pass


@dataclass
class ChatRequest:
    provider_id: str
    messages: list[dict]            # OpenAI shape: [{"role": "user", "content": "..."}]
    model: Optional[str] = None     # falls back to provider.default_model
    temperature: float = 0.2
    max_tokens: int = 2048
    stream: bool = False
    tool_choice: Optional[str] = None  # "auto" | "required" | "none" — let LLM decide by default


def _resolve(provider_id: str) -> ProviderConfig:
    p = PROVIDERS.get(provider_id)
    if not p:
        raise ProviderError(f"Unknown provider: {provider_id}")
    return p


def _auth_header(p: ProviderConfig) -> dict[str, str]:
    if not p.requires_key:
        # Ollama accepts any non-empty string in the OpenAI-compatible mode
        return {"Authorization": "Bearer ollama"}
    # Prefer env var (for headless / docker scenarios), fall back to the wizard's saved config.
    key = (os.environ.get(p.api_key_env) if p.api_key_env else None) or get_saved_key(p.id)
    if not key:
        raise ProviderError(
            f"{p.display_name} requires an API key. "
            f"Add one in Step 06 of the setup wizard, or export {p.api_key_env} before launching Lucy."
        )
    return {"Authorization": f"Bearer {key}"}


def _extract_error(body: str, status: int) -> str:
    """Pull the human-readable message out of a provider JSON error body."""
    try:
        data = json.loads(body)
        msg = (data.get("error") or {}).get("message") or data.get("message")
        if msg:
            return str(msg)
    except (json.JSONDecodeError, AttributeError):
        pass
    return f"HTTP {status}: {body[:300]}"


async def chat(req: ChatRequest, tools: Optional[list[dict]] = None) -> dict:
    """One-shot chat completion. Pass `tools` to enable OpenAI-style function
    calling — the response will include `choices[0].message.tool_calls` when
    the model wants to use one."""
    p = _resolve(req.provider_id)
    url = f"{p.base_url}/chat/completions"
    payload: dict = {
        "model": req.model or p.default_model,
        "messages": req.messages,
        "temperature": req.temperature,
        "max_tokens": req.max_tokens,
        "stream": False,
    }
    if tools:
        payload["tools"] = tools
        payload["tool_choice"] = req.tool_choice or "auto"
    headers = {"Content-Type": "application/json", **_auth_header(p)}
    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            r = await client.post(url, json=payload, headers=headers)
    except httpx.HTTPError as e:
        # Transport failure (DNS, TCP refused, timeout, etc.) — most common
        # case is "Ollama isn't running." Make the message actionable.
        hint = " Is Ollama running?" if p.id == "ollama" else ""
        raise ProviderError(f"Couldn't reach {p.display_name}: {e}.{hint}") from e
    if r.status_code >= 400:
        raise ProviderError(f"{p.display_name} error: {_extract_error(r.text, r.status_code)}")
    return r.json()


async def chat_stream(req: ChatRequest) -> AsyncIterator[str]:
    """Server-sent-events stream of token deltas. Yields raw OpenAI SSE lines."""
    p = _resolve(req.provider_id)
    url = f"{p.base_url}/chat/completions"
    payload = {
        "model": req.model or p.default_model,
        "messages": req.messages,
        "temperature": req.temperature,
        "max_tokens": req.max_tokens,
        "stream": True,
    }
    headers = {
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
        **_auth_header(p),
    }
    async with httpx.AsyncClient(timeout=None) as client:
        async with client.stream("POST", url, json=payload, headers=headers) as r:
            if r.status_code >= 400:
                body = (await r.aread()).decode()
                raise ProviderError(f"{p.display_name} error: {_extract_error(body, r.status_code)}")
            async for line in r.aiter_lines():
                if line:
                    yield line
