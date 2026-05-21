"""Wrapper around the GitHub CLI (`gh`).

We expose `gh` as one tool rather than per-subcommand wrappers — the LLM can
call any subcommand and we shell out. Requires confirmation because mutating
subcommands (pr create, issue comment, etc.) are visible to others.
"""

from __future__ import annotations

import asyncio
import shutil

from .base import Tool, ToolContext, ToolResult, truncate


class GhTool(Tool):
    name = "gh"
    description = (
        "Run a GitHub CLI subcommand. Examples: "
        "`gh pr create --title T --body B`, `gh issue list`, "
        "`gh repo view`. Requires gh to be installed and authenticated."
    )
    requires_confirmation = True

    def parameters(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "args": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "Arguments to pass to gh, as a list. E.g. ['pr','list','--state','open'].",
                },
                "timeout_s": {
                    "type": "integer",
                    "description": "Default 60.",
                    "default": 60,
                },
            },
            "required": ["args"],
        }

    async def execute(self, args: dict, ctx: ToolContext) -> ToolResult:
        if not shutil.which("gh"):
            return ToolResult(
                ok=False,
                output="GitHub CLI (`gh`) is not installed. Ask the user to run the wizard's GitHub step.",
            )

        arg_list = args.get("args") or []
        if not isinstance(arg_list, list) or not arg_list:
            return ToolResult(ok=False, output="`args` must be a non-empty list of strings.")
        timeout = int(args.get("timeout_s") or 60)

        cmd = ["gh", *[str(a) for a in arg_list]]
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            cwd=str(ctx.workspace),
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        try:
            stdout_b, stderr_b = await asyncio.wait_for(proc.communicate(), timeout=timeout)
        except asyncio.TimeoutError:
            proc.kill()
            await proc.wait()
            return ToolResult(ok=False, output=f"gh timed out after {timeout}s.")

        stdout = truncate(stdout_b.decode("utf-8", errors="replace"))
        stderr = truncate(stderr_b.decode("utf-8", errors="replace"))
        code = proc.returncode if proc.returncode is not None else -1

        body = f"$ {' '.join(cmd)}\n\n[exit {code}]"
        if stdout:
            body += f"\n\n--- stdout ---\n{stdout}"
        if stderr:
            body += f"\n\n--- stderr ---\n{stderr}"

        return ToolResult(
            ok=(code == 0),
            output=body,
            display={"command": cmd, "exit_code": code, "stdout": stdout, "stderr": stderr},
        )
