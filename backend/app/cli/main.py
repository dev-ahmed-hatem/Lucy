"""`lucy` — terminal entry point.

Usage:
    lucy                              # REPL in cwd, local Qwen via Ollama
    lucy "fix the failing test"       # one-shot: single turn then exit
    lucy --power                      # default to Groq Power Mode
    lucy --provider gemini            # explicit provider pick
    lucy --model qwen-2.5-coder-32b   # override model id
    lucy --yes                        # auto-approve all tools (DANGER)
    lucy --cwd ~/projects/foo         # override workspace
    lucy --no-color                   # plain output

Env: LUCY_PROVIDER, LUCY_MODEL, LUCY_POWER. Flags win.
"""

from __future__ import annotations

import argparse
import asyncio
import os
import sys
from pathlib import Path
from typing import Optional

from rich.console import Console

from ..agent import loop as agent_loop
from ..agent import session as sessions
from ..agent.session import Session
from ..llm.providers import PROVIDERS
from ..persona import NAME, SHORT_TAGLINE
from ..wizard import ollama_install, state as wizard_state
from ..wizard.api_keys import get_key
from .approval import prompt_for_approval
from .render import render_event


# ─── Entry point (set in pyproject.toml's [project.scripts]) ────────────────

def cli() -> int:
    _fix_windows_encoding()
    args = _parse_args()
    try:
        return asyncio.run(_run(args))
    except KeyboardInterrupt:
        # Last-resort handler — _run() should catch this itself
        return 130


def _fix_windows_encoding() -> None:
    """cmd.exe defaults to cp1252 which can't encode `✓` / `✗` / `❯`.
    Switch stdout/stderr to UTF-8 in Python 3.7+ Windows. No-op on POSIX."""
    if sys.platform != "win32":
        return
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8")
            except (AttributeError, ValueError):
                pass


def _parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(
        prog="lucy",
        description=f"{NAME} — {SHORT_TAGLINE}",
    )
    p.add_argument("prompt", nargs="*", help="One-shot prompt; omit for interactive REPL.")
    p.add_argument("--power", action="store_true",
                   help="Default this session to Groq Power Mode (free 32B Qwen).")
    p.add_argument("--provider", default=None,
                   help="Pick the provider explicitly. One of: " + ", ".join(PROVIDERS.keys()))
    p.add_argument("--model", default=None,
                   help="Override the model id (defaults to the provider's default).")
    p.add_argument("--cwd", default=None,
                   help="Workspace directory (default: current dir).")
    p.add_argument("-y", "--yes", action="store_true",
                   help="Auto-approve every tool call. Use only in trusted scripts.")
    p.add_argument("--no-color", action="store_true",
                   help="Disable colored output (good for piping / CI).")
    return p.parse_args()


# ─── Main coroutine ─────────────────────────────────────────────────────────

async def _run(args: argparse.Namespace) -> int:
    console = Console(
        color_system=None if args.no_color else "auto",
        soft_wrap=False,
        # On Windows, skip rich's "legacy" renderer for cmd.exe — it crashes on
        # any Unicode glyph beyond cp1252. We always emit ANSI escape codes now;
        # modern Windows terminals (Win10+) interpret them fine.
        legacy_windows=False,
    )

    workspace = Path(args.cwd).expanduser().resolve() if args.cwd else Path.cwd().resolve()
    if not workspace.is_dir():
        console.print(f"[red]No such directory: {workspace}[/]")
        return 1

    provider_id = _resolve_provider(args)
    model = args.model or os.environ.get("LUCY_MODEL")

    # Wizard guard — if the user installed Lucy but hasn't finished the
    # onboarding wizard (no Ollama yet, no API keys), don't drop them into
    # a session that's going to fail with confusing httpx errors.
    if not wizard_state.is_complete() and provider_id == "ollama" and not ollama_install.is_ollama_installed():
        console.print(
            "[yellow]Lucy isn't set up yet.[/] Open Lucy from the Start menu and finish the wizard "
            "(it installs Ollama and pulls a model). Then come back to the terminal."
        )
        return 2

    # Fail-fast if the chosen provider needs a key we don't have
    err = _check_provider_ready(provider_id)
    if err:
        console.print(f"[red]{err}[/]")
        return 1

    session = sessions.create(
        provider_id=provider_id,
        model=model,
        confirmation_mode=not args.yes,
    )
    try:
        session.attach_workspace(str(workspace))
    except ValueError as e:
        console.print(f"[red]{e}[/]")
        return 1

    _print_banner(console, session, provider_id, model)

    if args.yes:
        console.print(
            "[yellow]⚠ --yes is on: every tool call will run without asking. "
            "Be sure you trust the prompt.[/]\n"
        )

    if args.prompt:
        joined = " ".join(args.prompt).strip()
        if not joined:
            console.print("[red]Empty prompt.[/]")
            return 1
        ok = await _run_one_turn(console, session, joined)
        return 0 if ok else 1

    return await _repl(console, session)


# ─── REPL ───────────────────────────────────────────────────────────────────

async def _repl(console: Console, session: Session) -> int:
    console.print("[dim]Type [bold]exit[/] or press [bold]Ctrl+D[/] to quit.[/]\n")
    while True:
        try:
            line = await _ainput(console, "[bold violet]❯[/bold violet] ")
        except (EOFError, KeyboardInterrupt):
            console.print()
            console.print("[dim]Goodbye.[/]")
            return 0

        line = line.strip()
        if not line:
            continue
        if line.lower() in ("exit", "quit"):
            return 0

        try:
            await _run_one_turn(console, session, line)
        except KeyboardInterrupt:
            # Caught here so the REPL survives an in-turn cancel
            console.print("\n[yellow]Turn cancelled.[/]")


async def _run_one_turn(console: Console, session: Session, message: str) -> bool:
    """Drive one user→agent turn end-to-end. Returns True on clean completion."""
    saved_confirmation_mode = session.confirmation_mode

    turn_task = asyncio.create_task(agent_loop.run_turn(session, message))
    success = True

    try:
        while True:
            evt = await session.events.get()
            etype = evt.get("type")

            # Approval gate — block until the user decides
            if etype == "tool_pending_approval":
                render_event(evt, console)
                approved, approve_all = await prompt_for_approval(console)
                if approve_all:
                    session.confirmation_mode = False
                agent_loop.resolve_approval(session, evt["id"], approved)
                continue

            render_event(evt, console)

            if etype == "error":
                success = False
            if etype == "turn_done":
                break

    except (KeyboardInterrupt, asyncio.CancelledError):
        turn_task.cancel()
        # Reject any in-flight approvals so the loop can unwind
        for pending in list(session.pending.values()):
            agent_loop.resolve_approval(session, pending.tool_call_id, False)
        try:
            await turn_task
        except BaseException:
            pass
        success = False
        raise

    finally:
        session.confirmation_mode = saved_confirmation_mode

    return success


# ─── Helpers ────────────────────────────────────────────────────────────────

async def _ainput(console: Console, prompt: str) -> str:
    """Async stdin read. Prints `prompt` via rich, then reads a line in an executor."""
    loop = asyncio.get_running_loop()
    console.print(prompt, end="", highlight=False)
    raw = await loop.run_in_executor(None, sys.stdin.readline)
    if raw == "":
        raise EOFError
    return raw.rstrip("\n").rstrip("\r")


def _resolve_provider(args: argparse.Namespace) -> str:
    if args.provider:
        return args.provider
    if args.power or _truthy(os.environ.get("LUCY_POWER")):
        return "groq"
    return os.environ.get("LUCY_PROVIDER") or "ollama"


def _truthy(s: Optional[str]) -> bool:
    return bool(s) and s.lower() not in ("0", "false", "no", "off", "")


def _check_provider_ready(provider_id: str) -> Optional[str]:
    """Return a human-readable error if the provider isn't usable, else None."""
    p = PROVIDERS.get(provider_id)
    if not p:
        valid = ", ".join(PROVIDERS.keys())
        return f"Unknown provider '{provider_id}'. Try one of: {valid}"
    if not p.requires_key:
        return None  # local Ollama doesn't need a key
    env_key = os.environ.get(p.api_key_env) if p.api_key_env else None
    if env_key or get_key(p.id):
        return None
    return (
        f"{p.display_name} requires an API key. "
        f"Set ${p.api_key_env} or run the GUI wizard's API-keys step to save one."
    )


def _print_banner(console: Console, session: Session, provider_id: str, model: Optional[str]) -> None:
    model_label = model or (PROVIDERS[provider_id].default_model if provider_id in PROVIDERS else "?")
    ws = session.workspace
    console.print(
        f"[bold violet]{NAME}[/] [dim]v0.0.1 ·[/] "
        f"[cyan]{provider_id}[/] [dim]·[/] [magenta]{model_label}[/]"
    )
    console.print(f"[dim]workspace:[/] {ws}")
    console.print()


if __name__ == "__main__":
    sys.exit(cli())
