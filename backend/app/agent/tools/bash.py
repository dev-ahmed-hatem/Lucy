"""Run a shell command in the session's workspace.

Requires confirmation by default. The agent loop will pause and ask the user
before executing — even read-only commands, because the LLM might typo into
something destructive.
"""

from __future__ import annotations

import asyncio
import os

from .base import Tool, ToolContext, ToolResult, truncate


class BashTool(Tool):
    name = "bash"
    description = (
        "Execute a shell command in the session's workspace directory. Use for "
        "running tests, builds, package installs, anything that needs the OS. "
        "Returns stdout, stderr, and exit code."
    )
    requires_confirmation = True

    def parameters(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "command": {
                    "type": "string",
                    "description": "The shell command to run. Single line preferred; multi-line is OK.",
                },
                "timeout_s": {
                    "type": "integer",
                    "description": "Kill the command if it runs longer than this many seconds. Default 60.",
                    "default": 60,
                },
            },
            "required": ["command"],
        }

    async def execute(self, args: dict, ctx: ToolContext) -> ToolResult:
        cmd = args.get("command", "").strip()
        if not cmd:
            return ToolResult(ok=False, output="No command provided.")
        timeout = int(args.get("timeout_s") or 60)

        # Use the platform's default shell. On Windows that's cmd.exe; on POSIX, /bin/sh.
        # We don't pipe through PowerShell — easier for the LLM to reason about.
        shell_exec = os.environ.get("ComSpec") if os.name == "nt" else None
        proc = await asyncio.create_subprocess_shell(
            cmd,
            cwd=str(ctx.workspace),
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
            executable=shell_exec,
        )
        try:
            stdout_b, stderr_b = await asyncio.wait_for(proc.communicate(), timeout=timeout)
        except asyncio.TimeoutError:
            proc.kill()
            await proc.wait()
            return ToolResult(
                ok=False,
                output=f"Command timed out after {timeout}s and was killed.",
                display={"command": cmd, "timeout_s": timeout},
            )

        stdout = truncate(stdout_b.decode("utf-8", errors="replace"))
        stderr = truncate(stderr_b.decode("utf-8", errors="replace"))
        code = proc.returncode if proc.returncode is not None else -1

        body = f"$ {cmd}\n\n[exit {code}]"
        if stdout:
            body += f"\n\n--- stdout ---\n{stdout}"
        if stderr:
            body += f"\n\n--- stderr ---\n{stderr}"

        return ToolResult(
            ok=(code == 0),
            output=body,
            display={"command": cmd, "exit_code": code, "stdout": stdout, "stderr": stderr},
        )
