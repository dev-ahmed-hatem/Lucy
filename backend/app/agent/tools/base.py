"""Tool ABC and supporting types.

Every Lucy tool is a class with:
- a unique `name` — the string the LLM uses to call it
- a `description` — what it does, shown to the LLM and (in human voice) to the user
- `openai_schema()` — a JSON-Schema-shaped dict the LLM's tool-use API consumes
- `execute(args, ctx)` — the actual side effect, returns a `ToolResult`
- `requires_confirmation` — whether the agent loop pauses for user approval

Tools never raise into the loop. They return ToolResult(ok=False, ...) on
expected failure modes (file not found, command exited non-zero, etc.) so the
LLM can read the failure and try something else.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Optional


class ToolError(Exception):
    """Raise for unrecoverable internal bugs — NOT for expected failures.
    Expected failures should set ToolResult.ok=False with a human-readable message.
    """


@dataclass
class ToolContext:
    """Per-tool-call context — workspace, session id, settings."""
    workspace: Path
    session_id: str
    confirmation_mode: bool = True


@dataclass
class ToolResult:
    """The output of one tool call.

    - `output`: the text the LLM sees on its next turn (plain text or JSON-ish).
    - `display`: optional richer payload for the UI (a diff, a file listing,
      etc.). Renderer renders these specially in the chat transcript.
    """
    ok: bool
    output: str
    display: Optional[dict] = field(default=None)


class Tool(ABC):
    name: str = ""
    description: str = ""
    requires_confirmation: bool = False

    @abstractmethod
    def parameters(self) -> dict:
        """Return the JSON Schema for this tool's args.
        Just the inner `parameters` object — `openai_schema()` wraps it.
        """

    def openai_schema(self) -> dict:
        return {
            "type": "function",
            "function": {
                "name": self.name,
                "description": self.description,
                "parameters": self.parameters(),
            },
        }

    @abstractmethod
    async def execute(self, args: dict, ctx: ToolContext) -> ToolResult:
        ...


# ─── Small helpers used by multiple tools ──────────────────────────────────

def resolve_in_workspace(workspace: Path, rel_or_abs: str) -> Path:
    """Resolve a user-supplied path against the session's workspace.

    Absolute paths are accepted (the user may explicitly point Lucy at an
    existing repo), but symlink-traversal outside the workspace requires the
    caller to opt in. For v0 we permit any absolute path Lucy has FS access to
    — Lucy will ask before mutating anything via her confirmation prompts.
    """
    p = Path(rel_or_abs)
    if not p.is_absolute():
        p = (workspace / p).resolve()
    return p


def truncate(s: str, limit: int = 8000) -> str:
    if len(s) <= limit:
        return s
    head = s[: limit // 2]
    tail = s[-limit // 2 :]
    return f"{head}\n\n… [{len(s) - limit} chars truncated] …\n\n{tail}"


def maybe_dict(val: Any) -> dict:
    """Tolerate either a JSON-string or a dict from the LLM."""
    if isinstance(val, dict):
        return val
    if isinstance(val, str):
        import json
        try:
            parsed = json.loads(val)
            return parsed if isinstance(parsed, dict) else {}
        except json.JSONDecodeError:
            return {}
    return {}
