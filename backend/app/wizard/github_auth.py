"""Wrap `gh auth login --web` so the wizard can show the device code in-app.

GitHub's device-flow output looks like:

    ! First copy your one-time code: ABCD-1234
    Press Enter to open https://github.com/login/device in your browser...

We spawn gh as a subprocess, scrape the code from stderr/stdout, send it back to
the renderer over SSE, then auto-confirm the "Press Enter" prompt by writing a
newline to gh's stdin. After that we poll `gh auth status` until it reports
authenticated or we hit a timeout.
"""

from __future__ import annotations

import asyncio
import re
import shutil
import subprocess
from dataclasses import dataclass
from typing import AsyncIterator, Literal, Optional

CODE_RE = re.compile(r"\b([A-Z0-9]{4}-[A-Z0-9]{4})\b")


@dataclass
class GitHubAuthEvent:
    phase: Literal["starting", "code", "waiting", "authenticated", "error", "timeout"]
    message: str
    detail: Optional[dict] = None


def gh_available() -> bool:
    return shutil.which("gh") is not None


def is_authenticated() -> bool:
    """One-shot check using `gh auth status`. Exit code 0 means authenticated."""
    if not gh_available():
        return False
    try:
        proc = subprocess.run(
            ["gh", "auth", "status"],
            capture_output=True, text=True, timeout=10,
        )
        return proc.returncode == 0
    except (subprocess.TimeoutExpired, OSError):
        return False


async def login(timeout_s: float = 300.0) -> AsyncIterator[GitHubAuthEvent]:
    """Drive `gh auth login --web`, surfacing each phase as an event.

    Caller (FastAPI route) wraps these in SSE. The whole flow times out after
    `timeout_s` seconds — long enough for a user to switch windows and approve.
    """
    if not gh_available():
        yield GitHubAuthEvent("error", "GitHub CLI (gh) is not installed. Install it first.")
        return

    if is_authenticated():
        yield GitHubAuthEvent("authenticated", "Already signed in to GitHub.")
        return

    yield GitHubAuthEvent("starting", "Asking GitHub for a device code…")

    proc = await asyncio.create_subprocess_exec(
        "gh", "auth", "login",
        "--web",
        "--hostname", "github.com",
        "--git-protocol", "https",
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )

    code_seen = False
    code: Optional[str] = None
    pressed_enter = False

    async def read_stream(stream: asyncio.StreamReader) -> AsyncIterator[str]:
        while True:
            line = await stream.readline()
            if not line:
                return
            yield line.decode("utf-8", errors="replace")

    async def drain(stream: asyncio.StreamReader, buf: list[str]):
        async for line in read_stream(stream):
            buf.append(line)

    stdout_lines: list[str] = []
    stderr_lines: list[str] = []
    stdout_task = asyncio.create_task(drain(proc.stdout, stdout_lines))
    stderr_task = asyncio.create_task(drain(proc.stderr, stderr_lines))

    deadline = asyncio.get_event_loop().time() + timeout_s
    next_status_check = asyncio.get_event_loop().time() + 5.0

    while True:
        # Look for the device code in whatever's been emitted so far
        if not code_seen:
            joined = "".join(stdout_lines) + "".join(stderr_lines)
            m = CODE_RE.search(joined)
            if m:
                code = m.group(1)
                code_seen = True
                yield GitHubAuthEvent(
                    "code",
                    f"Open https://github.com/login/device and enter this code.",
                    {"code": code, "verification_url": "https://github.com/login/device"},
                )
                # Auto-press Enter to dismiss gh's "Press Enter to open browser" prompt
                if not pressed_enter and proc.stdin and not proc.stdin.is_closing():
                    try:
                        proc.stdin.write(b"\n")
                        await proc.stdin.drain()
                        pressed_enter = True
                    except (BrokenPipeError, ConnectionResetError):
                        pass

        # Poll gh auth status while we wait for the user to approve
        now = asyncio.get_event_loop().time()
        if code_seen and now >= next_status_check:
            next_status_check = now + 3.0
            if is_authenticated():
                yield GitHubAuthEvent("authenticated", "GitHub signed in.")
                try:
                    proc.terminate()
                except ProcessLookupError:
                    pass
                break

        if now >= deadline:
            yield GitHubAuthEvent("timeout", "Timed out waiting for GitHub approval.")
            try:
                proc.terminate()
            except ProcessLookupError:
                pass
            break

        if proc.returncode is not None:
            # gh exited on its own — final check
            if is_authenticated():
                yield GitHubAuthEvent("authenticated", "GitHub signed in.")
            else:
                err = ("".join(stderr_lines))[-500:].strip() or "Unknown error from gh."
                yield GitHubAuthEvent("error", f"gh exited unexpectedly: {err}")
            break

        if code_seen:
            yield GitHubAuthEvent("waiting", "Waiting for you to approve in the browser…")

        await asyncio.sleep(2.0)

    # Best-effort cleanup
    for t in (stdout_task, stderr_task):
        t.cancel()
