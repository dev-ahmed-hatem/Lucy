"""HTTP API for the agent.

The renderer:
    1. POSTs /agent/sessions          → creates a session, gets `{id, workspace, ...}`
    2. Opens GET /agent/sessions/{id}/stream  (SSE — stays open for the session's life)
    3. POSTs /agent/sessions/{id}/messages with {"content": "..."}
       → backend runs a turn; events flow over the open SSE stream
    4. When the agent emits `tool_pending_approval`, the renderer POSTs to
       /agent/sessions/{id}/approve with {"tool_call_id": "...", "approved": true|false}
"""

from __future__ import annotations

import asyncio
import json
from typing import AsyncIterator, Optional

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from ..agent import loop as agent_loop
from ..agent import session as sessions

router = APIRouter(prefix="/agent", tags=["agent"])


def _sse(data: dict) -> str:
    return f"data: {json.dumps(data)}\n\n"


# ─── Session lifecycle ─────────────────────────────────────────────────────

class CreateSessionBody(BaseModel):
    provider_id: str = "ollama"
    model: Optional[str] = None
    confirmation_mode: bool = True
    workspace: Optional[str] = None  # optional absolute path to existing repo


@router.post("/sessions")
def create_session(body: CreateSessionBody) -> dict:
    s = sessions.create(
        provider_id=body.provider_id,
        model=body.model,
        confirmation_mode=body.confirmation_mode,
    )
    if body.workspace:
        try:
            s.attach_workspace(body.workspace)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
    return {
        "id": s.id,
        "workspace": str(s.workspace),
        "provider_id": s.provider_id,
        "model": s.model,
        "confirmation_mode": s.confirmation_mode,
    }


@router.get("/sessions")
def list_sessions() -> dict:
    return {"sessions": sessions.all_sessions()}


@router.delete("/sessions/{session_id}")
def end_session(session_id: str) -> dict:
    sessions.close(session_id)
    return {"ok": True}


# ─── Streaming events ──────────────────────────────────────────────────────

@router.get("/sessions/{session_id}/stream")
async def stream_events(session_id: str) -> StreamingResponse:
    s = sessions.get(session_id)
    if not s:
        raise HTTPException(status_code=404, detail="Session not found.")

    async def gen() -> AsyncIterator[str]:
        # Send a "hello" so the renderer knows the stream is live
        yield _sse({"type": "stream_open", "session_id": s.id})
        try:
            while not s.closed:
                try:
                    evt = await asyncio.wait_for(s.events.get(), timeout=15.0)
                except asyncio.TimeoutError:
                    # Heartbeat so the connection (and Electron) don't think the stream stalled
                    yield ": keepalive\n\n"
                    continue
                yield _sse(evt)
        except asyncio.CancelledError:  # client disconnected
            return

    return StreamingResponse(gen(), media_type="text/event-stream")


# ─── Send a message (runs one turn) ────────────────────────────────────────

class MessageBody(BaseModel):
    content: str


@router.post("/sessions/{session_id}/messages")
async def send_message(session_id: str, body: MessageBody) -> dict:
    s = sessions.get(session_id)
    if not s:
        raise HTTPException(status_code=404, detail="Session not found.")
    if not body.content.strip():
        raise HTTPException(status_code=400, detail="Empty message.")

    # Run the turn in the background — events stream through /stream
    asyncio.create_task(agent_loop.run_turn(s, body.content))
    return {"ok": True}


# ─── Approve/reject a pending tool call ────────────────────────────────────

class ApprovalBody(BaseModel):
    tool_call_id: str
    approved: bool


@router.post("/sessions/{session_id}/approve")
def approve(session_id: str, body: ApprovalBody) -> dict:
    s = sessions.get(session_id)
    if not s:
        raise HTTPException(status_code=404, detail="Session not found.")
    resolved = agent_loop.resolve_approval(s, body.tool_call_id, body.approved)
    if not resolved:
        raise HTTPException(status_code=404, detail="No pending tool call with that id.")
    return {"ok": True}
