"""Terminal approval prompt for `tool_pending_approval` events.

The agent has already shown the tool card (via render.py). This module just
asks the user "y/N/a" and returns the decision.

Returns `(approved, approve_all_this_turn)`. The caller is responsible for
calling `agent.loop.resolve_approval()` and, if `approve_all_this_turn` is True,
flipping `session.confirmation_mode` for the rest of the turn.
"""

from __future__ import annotations

import asyncio
import sys

from rich.console import Console


_PROMPT = "[bold violet]›[/bold violet] [dim]\\[y\\]es / \\[n\\]o / \\[a\\]pprove-all[/]  "


async def prompt_for_approval(console: Console, default_approve: bool = True) -> tuple[bool, bool]:
    """Ask the user to approve, reject, or approve-all. Blocks (in an executor)
    until they answer or hit Ctrl+D.

    Empty input + Enter defaults to *approve* — matches Claude Code's UX
    where the safe default is to keep moving forward through tools the user
    is watching.
    """
    loop = asyncio.get_running_loop()

    while True:
        # rich-styled prompt, then a plain readline so we get line editing on POSIX
        console.print(_PROMPT, end="", highlight=False)

        try:
            raw = await loop.run_in_executor(None, sys.stdin.readline)
        except (EOFError, KeyboardInterrupt):
            # Treat Ctrl+D / Ctrl+C as "reject this tool call"
            console.print()
            return False, False

        if raw == "":  # stdin closed
            console.print()
            return False, False

        choice = raw.strip().lower()
        if choice == "":
            return default_approve, False
        if choice in ("y", "yes"):
            return True, False
        if choice in ("n", "no"):
            return False, False
        if choice in ("a", "all", "approve-all"):
            console.print("[yellow]Approving all remaining tools this turn.[/]")
            return True, True

        console.print("[dim]Please choose y, n, or a.[/]")
