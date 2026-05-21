"""POST /chat — single-turn passthrough to the configured LLM provider.

Placeholder until the OpenHands agent runtime is wired in. Exists so the wizard
smoke test ("can Lucy talk to me?") works before the full agent loop is integrated.

The system message comes from `persona.SYSTEM_PROMPT` — the renderer sends only
user/assistant turns and this route prepends Lucy's identity. That keeps the
renderer free of persona strings and means a single edit to `persona.py` rebrands
the whole app's voice.
"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from dataclasses import asdict

from ..llm.discovery import clear_cache, list_available_models
from ..llm.providers import list_providers
from ..llm.router import ChatRequest, ProviderError, chat
from ..persona import system_message

router = APIRouter(tags=["chat"])


class ChatBody(BaseModel):
    provider_id: str = "ollama"
    messages: list[dict]
    model: str | None = None
    temperature: float = 0.2
    max_tokens: int = 2048
    include_system_prompt: bool = True


@router.get("/providers")
def providers() -> dict:
    return {"providers": list_providers()}


@router.get("/providers/{provider_id}/models")
async def provider_models(provider_id: str) -> dict:
    """Live-fetch (or cache-served) list of models this provider currently
    serves. Used by the Settings page's 'Provider availability' section."""
    avail = await list_available_models(provider_id)
    return asdict(avail)


@router.post("/providers/{provider_id}/models/refresh")
async def provider_models_refresh(provider_id: str) -> dict:
    """Force-refresh the model list (bypasses the 1h cache)."""
    clear_cache(provider_id)
    avail = await list_available_models(provider_id, force_refresh=True)
    return asdict(avail)


@router.post("/chat")
async def chat_endpoint(body: ChatBody) -> dict:
    msgs = list(body.messages)
    if body.include_system_prompt and (not msgs or msgs[0].get("role") != "system"):
        msgs = [system_message()] + msgs
    try:
        return await chat(ChatRequest(
            provider_id=body.provider_id,
            messages=msgs,
            model=body.model,
            temperature=body.temperature,
            max_tokens=body.max_tokens,
        ))
    except ProviderError as e:
        raise HTTPException(status_code=502, detail=str(e))
