"""The agent loop.

Public entrypoint: `run_turn(session, user_message)`. This is an async coroutine
that drives one user → agent → tool(s) → final-answer cycle. Events are pushed
onto `session.events` for the SSE handler to forward to the renderer.

Event shapes (all dict, JSON-serialisable):
    {"type": "user_message",  "content": "..."}
    {"type": "assistant_text", "content": "..."}                    # rare: model emits prose without tool_use
    {"type": "tool_call_start", "id": str, "name": str, "args": dict}
    {"type": "tool_pending_approval", "id": str, "name": str, "args": dict, "preview": str | None}
    {"type": "tool_approved",  "id": str}
    {"type": "tool_rejected",  "id": str, "reason": str | None}
    {"type": "tool_result",    "id": str, "ok": bool, "output": str, "display": dict | None}
    {"type": "final_answer",   "content": str}
    {"type": "iteration_limit","limit": int}
    {"type": "error",          "message": str}
    {"type": "turn_done"}                                            # always emitted last
"""

from __future__ import annotations

import asyncio
import json
import uuid
from typing import Any, Optional

from ..llm.router import ChatRequest, ProviderError, chat
from .prompts import system_prompt
from .session import Session, PendingApproval
from .tools import TOOLS, call as call_tool, openai_schemas
from .tools.base import ToolContext


async def run_turn(session: Session, user_message: str) -> None:
    """Drive one turn end-to-end. Pushes events; never raises into the caller."""
    if session.closed:
        await session.emit({"type": "error", "message": "Session is closed."})
        await session.emit({"type": "turn_done"})
        return

    # Seed the history with the system prompt on the first turn
    if not session.history:
        session.history.append({"role": "system", "content": system_prompt()})

    session.history.append({"role": "user", "content": user_message})
    await session.emit({"type": "user_message", "content": user_message})

    session.iteration_count = 0

    try:
        while True:
            session.iteration_count += 1
            if session.iteration_count > session.max_iterations:
                await session.emit({"type": "iteration_limit", "limit": session.max_iterations})
                break

            # ── Ask the LLM for the next step ──────────────────────────────
            try:
                response = await chat(ChatRequest(
                    provider_id=session.provider_id,
                    messages=_messages_for_llm(session.history),
                    model=session.model,
                    temperature=0.2,
                    max_tokens=2048,
                ), tools=openai_schemas())
            except ProviderError as e:
                await session.emit({"type": "error", "message": str(e)})
                break
            except Exception as e:  # pragma: no cover — last-resort guardrail
                await session.emit({"type": "error", "message": f"{type(e).__name__}: {e}"})
                break

            choice = (response.get("choices") or [{}])[0]
            msg = choice.get("message") or {}
            tool_calls = msg.get("tool_calls") or []
            text = msg.get("content")

            # Record the assistant's turn for context on the next iteration
            session.history.append({
                "role": "assistant",
                "content": text or "",
                **({"tool_calls": tool_calls} if tool_calls else {}),
            })

            # Plain text reply with no tool calls — emit + treat as final
            if not tool_calls:
                final = (text or "").strip() or "(no response)"
                await session.emit({"type": "final_answer", "content": final})
                break

            # ── Run each tool call in sequence ─────────────────────────────
            terminated = False
            for tc in tool_calls:
                tc_id = tc.get("id") or uuid.uuid4().hex
                fn = tc.get("function") or {}
                tool_name = fn.get("name", "")
                raw_args = fn.get("arguments")
                args = _parse_args(raw_args)

                tool = TOOLS.get(tool_name)
                if not tool:
                    out = f"Unknown tool: {tool_name}"
                    await session.emit({
                        "type": "tool_result",
                        "id": tc_id, "ok": False, "output": out, "display": None,
                    })
                    session.history.append({
                        "role": "tool", "tool_call_id": tc_id, "content": out,
                    })
                    continue

                await session.emit({
                    "type": "tool_call_start",
                    "id": tc_id, "name": tool_name, "args": args,
                })

                # Approval gate
                if tool.requires_confirmation and session.confirmation_mode:
                    preview = _approval_preview(tool_name, args, session)
                    approval = PendingApproval(tool_call_id=tc_id, tool_name=tool_name, args=args)
                    session.pending[tc_id] = approval
                    await session.emit({
                        "type": "tool_pending_approval",
                        "id": tc_id, "name": tool_name, "args": args, "preview": preview,
                    })
                    await approval.event.wait()
                    session.pending.pop(tc_id, None)

                    if not approval.approved:
                        rejection = "User declined to run this tool."
                        await session.emit({"type": "tool_rejected", "id": tc_id, "reason": rejection})
                        session.history.append({
                            "role": "tool", "tool_call_id": tc_id, "content": rejection,
                        })
                        # Let the model see the rejection and decide what to do next.
                        continue
                    await session.emit({"type": "tool_approved", "id": tc_id})

                # Execute
                ctx = ToolContext(
                    workspace=session.workspace,
                    session_id=session.id,
                    confirmation_mode=session.confirmation_mode,
                )
                result = await call_tool(tool_name, args, ctx)
                await session.emit({
                    "type": "tool_result",
                    "id": tc_id,
                    "ok": result.ok,
                    "output": result.output,
                    "display": result.display,
                })
                session.history.append({
                    "role": "tool", "tool_call_id": tc_id, "content": result.output,
                })

                # `final_answer` ends the turn
                if tool_name == "final_answer":
                    await session.emit({"type": "final_answer", "content": result.output})
                    terminated = True
                    break

            if terminated:
                break

    finally:
        await session.emit({"type": "turn_done"})


# ─── helpers ────────────────────────────────────────────────────────────────

def _parse_args(raw: Any) -> dict:
    if isinstance(raw, dict):
        return raw
    if isinstance(raw, str):
        try:
            obj = json.loads(raw)
            return obj if isinstance(obj, dict) else {}
        except json.JSONDecodeError:
            return {}
    return {}


def _messages_for_llm(history: list[dict]) -> list[dict]:
    """The LLM doesn't need our internal event records — just the OpenAI-shape
    message stream. We only store OpenAI-shape messages on `history`, so this
    is currently identity. Left as a hook in case we later persist richer data.
    """
    return history


def _approval_preview(tool_name: str, args: dict, session: Session) -> Optional[str]:
    """Tool-specific approval blurb. The renderer also has access to `args` —
    this string is the human-friendly one-liner shown in the approval card."""
    if tool_name == "bash":
        return f"$ {args.get('command', '')}"
    if tool_name == "write_file":
        return f"Write {args.get('path', '<missing>')} ({len(args.get('content', ''))} bytes)"
    if tool_name == "edit_file":
        return f"Patch {args.get('path', '<missing>')}"
    if tool_name == "gh":
        a = args.get("args") or []
        return "gh " + " ".join(str(x) for x in a)
    return None


# ─── Approval callback (the HTTP route calls this) ──────────────────────────

def resolve_approval(session: Session, tool_call_id: str, approved: bool) -> bool:
    pend = session.pending.get(tool_call_id)
    if not pend:
        return False
    pend.approved = approved
    pend.event.set()
    return True
