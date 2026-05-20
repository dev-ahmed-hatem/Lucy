"""POST /chat — single-turn passthrough to the configured LLM provider.

This is a placeholder until the OpenHands agent runtime is wired in. It exists so the
onboarding smoke test ("can the model talk to me?") works before the full agent loop
is integrated.
"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from ..llm.providers import list_providers
from ..llm.router import ChatRequest, ProviderError, chat

router = APIRouter(tags=["chat"])


class ChatBody(BaseModel):
    provider_id: str = "ollama"
    messages: list[dict]
    model: str | None = None
    temperature: float = 0.2
    max_tokens: int = 2048


@router.get("/providers")
def providers() -> dict:
    return {"providers": list_providers()}


@router.post("/chat")
async def chat_endpoint(body: ChatBody) -> dict:
    try:
        return await chat(ChatRequest(
            provider_id=body.provider_id,
            messages=body.messages,
            model=body.model,
            temperature=body.temperature,
            max_tokens=body.max_tokens,
        ))
    except ProviderError as e:
        raise HTTPException(status_code=502, detail=str(e))
