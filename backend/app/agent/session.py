"""Per-conversation state for the agent loop.

A `Session` holds:
- the conversation history (OpenAI message format)
- the workspace directory the agent can touch
- the provider + model being used for this session
- pending tool-call approvals (asyncio.Event each)
- emitted-events queue (so the SSE handler can pull them)

Sessions live in `_SESSIONS` keyed by uuid. Single-process v0 — when we move
to a multi-worker uvicorn deployment we'll need to externalize this (Redis,
etc.).
"""

from __future__ import annotations

import asyncio
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Optional

from ..wizard.paths import workspaces_dir


@dataclass
class PendingApproval:
    """A tool call awaiting user approval. The loop blocks on `event` until
    the user approves or rejects via the HTTP route."""
    tool_call_id: str
    tool_name: str
    args: dict
    event: asyncio.Event = field(default_factory=asyncio.Event)
    approved: bool = False


@dataclass
class Session:
    id: str
    workspace: Path
    provider_id: str
    model: Optional[str] = None
    confirmation_mode: bool = True
    history: list[dict] = field(default_factory=list)         # OpenAI messages
    events: asyncio.Queue = field(default_factory=asyncio.Queue)
    pending: dict[str, PendingApproval] = field(default_factory=dict)
    iteration_count: int = 0
    max_iterations: int = 25
    closed: bool = False

    async def emit(self, event: dict) -> None:
        """Push an event onto the SSE queue."""
        await self.events.put(event)

    def attach_workspace(self, path: str) -> None:
        """Point the session at an existing directory (e.g. the user opens
        their repo). Replaces the default per-session workspace."""
        p = Path(path).expanduser().resolve()
        if not p.exists() or not p.is_dir():
            raise ValueError(f"Not a directory: {p}")
        self.workspace = p


_SESSIONS: dict[str, Session] = {}


def create(provider_id: str, model: Optional[str] = None, confirmation_mode: bool = True) -> Session:
    sid = uuid.uuid4().hex[:12]
    ws = workspaces_dir() / sid
    ws.mkdir(parents=True, exist_ok=True)
    s = Session(
        id=sid,
        workspace=ws,
        provider_id=provider_id,
        model=model,
        confirmation_mode=confirmation_mode,
    )
    _SESSIONS[sid] = s
    return s


def get(session_id: str) -> Optional[Session]:
    return _SESSIONS.get(session_id)


def close(session_id: str) -> None:
    s = _SESSIONS.pop(session_id, None)
    if s:
        s.closed = True
        # Resolve any pending approvals as rejected so the loop can unwind
        for pend in s.pending.values():
            pend.approved = False
            pend.event.set()


def all_sessions() -> list[dict]:
    """Lightweight listing for debugging / future "recent sessions" UI."""
    return [
        {
            "id": s.id,
            "workspace": str(s.workspace),
            "provider_id": s.provider_id,
            "model": s.model,
            "iterations": s.iteration_count,
            "history_len": len(s.history),
        }
        for s in _SESSIONS.values()
    ]


def _reset_for_tests() -> None:  # used by unit tests only
    _SESSIONS.clear()


# Lightweight passthrough for type hints
SessionT = Session
PendingApprovalT = PendingApproval
Any  # keep import — used by some callers via typing.Any aliasing
