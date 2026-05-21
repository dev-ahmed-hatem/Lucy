"""Translate agent loop events into rich-styled terminal output.

The agent emits typed JSON-shaped events (see app/agent/loop.py). The CLI's
main loop pulls events one at a time and passes them through `render_event`,
which prints styled text.

Approval cards (`tool_pending_approval`) are rendered here, but the actual
prompt-and-wait is handled in app/cli/approval.py — keep IO separate from
formatting so each is testable on its own.
"""

from __future__ import annotations

import difflib
from typing import Any

from rich.console import Console
from rich.panel import Panel
from rich.text import Text


# ─── Public entry point ─────────────────────────────────────────────────────

def render_event(evt: dict, console: Console) -> None:
    """Print one agent event. No-op for housekeeping events (turn_done, etc.)."""
    etype = evt.get("type")
    handler = _DISPATCH.get(etype)
    if handler:
        handler(evt, console)


# ─── Per-event handlers ─────────────────────────────────────────────────────

def _render_user(evt: dict, console: Console) -> None:
    # User just typed it — echoing would be noise. Skip.
    return


def _render_assistant_text(evt: dict, console: Console) -> None:
    text = (evt.get("content") or "").strip()
    if text:
        console.print(text)


def _render_final_answer(evt: dict, console: Console) -> None:
    text = (evt.get("content") or "").strip() or "(no reply)"
    console.print()
    console.print(Panel(
        text,
        title="[bold violet]Lucy[/]",
        title_align="left",
        border_style="violet",
        padding=(0, 1),
    ))


def _render_tool_call_start(evt: dict, console: Console) -> None:
    name = evt.get("name", "?")
    args = evt.get("args") or {}
    headline = _describe_tool(name, args)
    label = f"[bold cyan]{name}[/]"
    if headline:
        console.print(f"  [dim cyan]›[/] {label}  [dim]{headline}[/]")
    else:
        console.print(f"  [dim cyan]›[/] {label}")


def _render_tool_pending_approval(evt: dict, console: Console) -> None:
    name = evt.get("name", "?")
    args = evt.get("args") or {}
    preview = evt.get("preview")

    console.print()
    console.print(f"[yellow]⏸  Lucy wants to run [bold]{name}[/][/yellow]")

    if name == "edit_file":
        body = _format_unified_diff(
            args.get("old_string", ""),
            args.get("new_string", ""),
            args.get("path") or "file",
        )
        console.print(Panel(body, border_style="yellow", padding=(0, 1)))
    elif name == "write_file":
        path = args.get("path") or "(no path)"
        content = args.get("content") or ""
        truncated = content[:800] + (f"\n…\n[dim]({len(content) - 800} more chars)[/]" if len(content) > 800 else "")
        console.print(Panel(truncated, title=f"[bold]{path}[/]", border_style="yellow", padding=(0, 1)))
    elif name == "bash":
        cmd = args.get("command") or ""
        console.print(Panel(f"[bold]$[/] {cmd}", border_style="yellow", padding=(0, 1)))
    elif name == "gh":
        gh_args = args.get("args") or []
        console.print(Panel(f"[bold]$[/] gh {' '.join(str(a) for a in gh_args)}", border_style="yellow", padding=(0, 1)))
    elif preview:
        console.print(Panel(preview, border_style="yellow", padding=(0, 1)))


def _render_tool_approved(evt: dict, console: Console) -> None:
    # Already implied by the approval prompt's result line — skip
    return


def _render_tool_rejected(evt: dict, console: Console) -> None:
    console.print(f"  [dim]✗ rejected[/]")


def _render_tool_result(evt: dict, console: Console) -> None:
    ok = bool(evt.get("ok"))
    output = evt.get("output") or ""
    display = evt.get("display") or {}

    # For edit/write, show the diff inline if we have it
    diff = display.get("diff") if isinstance(display, dict) else None
    if ok and diff:
        path = display.get("path", "")
        console.print(Panel(
            _colorize_diff(diff),
            title=f"[bold green]✓[/] {path}",
            title_align="left",
            border_style="green",
            padding=(0, 1),
        ))
        return

    if ok:
        # One-line summary on success; full output is too noisy in chat
        summary = (output.splitlines() or [""])[0]
        if len(summary) > 100:
            summary = summary[:97] + "…"
        if summary:
            console.print(f"  [green]✓[/] [dim]{summary}[/]")
        else:
            console.print(f"  [green]✓[/]")
        return

    # Failure — show the body so the model + user can both see what went wrong
    body = output[:1200] + (f"\n…\n[dim]({len(output) - 1200} more chars)[/]" if len(output) > 1200 else "")
    console.print(Panel(
        body,
        title="[bold red]✗ failed[/]",
        title_align="left",
        border_style="red",
        padding=(0, 1),
    ))


def _render_iteration_limit(evt: dict, console: Console) -> None:
    limit = evt.get("limit", "?")
    console.print(
        f"[yellow]⚠ Reached iteration limit ({limit}). Send another message to continue.[/]"
    )


def _render_error(evt: dict, console: Console) -> None:
    msg = evt.get("message") or "(unknown error)"
    console.print(f"[red]✗ {msg}[/]")


_DISPATCH = {
    "user_message":          _render_user,
    "assistant_text":        _render_assistant_text,
    "final_answer":          _render_final_answer,
    "tool_call_start":       _render_tool_call_start,
    "tool_pending_approval": _render_tool_pending_approval,
    "tool_approved":         _render_tool_approved,
    "tool_rejected":         _render_tool_rejected,
    "tool_result":           _render_tool_result,
    "iteration_limit":       _render_iteration_limit,
    "error":                 _render_error,
    # stream_open / turn_done: handled by the caller, no rendering
}


# ─── Helpers ────────────────────────────────────────────────────────────────

def _describe_tool(name: str, args: dict) -> str:
    """Short headline shown next to the tool name. Mirrors Chat.tsx's describe()."""
    if name == "bash":
        return f"$ {args.get('command', '')}"
    if name in ("read_file", "write_file", "edit_file"):
        return str(args.get("path", ""))
    if name in ("glob_files", "grep"):
        return str(args.get("pattern", ""))
    if name == "gh":
        arglist = args.get("args") or []
        return "gh " + " ".join(str(a) for a in arglist)
    if name == "final_answer":
        summary = str(args.get("summary", ""))
        return (summary[:80] + "…") if len(summary) > 80 else summary
    return ""


def _format_unified_diff(old: str, new: str, label: str) -> Text:
    diff = difflib.unified_diff(
        old.splitlines(),
        new.splitlines(),
        fromfile=f"a/{label}",
        tofile=f"b/{label}",
        lineterm="",
        n=3,
    )
    out = Text()
    for line in diff:
        out.append(line + "\n", style=_diff_style(line))
    if not out:
        out.append("(no textual diff)", style="dim")
    return out


def _colorize_diff(diff_text: str) -> Text:
    out = Text()
    for line in diff_text.splitlines():
        out.append(line + "\n", style=_diff_style(line))
    return out


def _diff_style(line: str) -> str:
    if line.startswith("+++") or line.startswith("---"):
        return "bold"
    if line.startswith("+"):
        return "green"
    if line.startswith("-"):
        return "red"
    if line.startswith("@@"):
        return "violet"
    return ""
