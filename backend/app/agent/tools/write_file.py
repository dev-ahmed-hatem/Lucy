"""Write a file (create or fully overwrite).

Requires confirmation. Overwriting an existing file shows the user a diff
preview in the approval card.
"""

from __future__ import annotations

import difflib

from .base import Tool, ToolContext, ToolResult, resolve_in_workspace


class WriteTool(Tool):
    name = "write_file"
    description = (
        "Create a file, or overwrite an existing one with new contents. Prefer "
        "`edit_file` for targeted changes to existing files — only use this for "
        "brand-new files or when fully replacing a file's contents is justified."
    )
    requires_confirmation = True

    def parameters(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "path": {
                    "type": "string",
                    "description": "Absolute path, or relative to the workspace.",
                },
                "content": {
                    "type": "string",
                    "description": "The complete new contents of the file.",
                },
            },
            "required": ["path", "content"],
        }

    async def execute(self, args: dict, ctx: ToolContext) -> ToolResult:
        path = resolve_in_workspace(ctx.workspace, args["path"])
        content = args.get("content", "")
        # Ensure parent exists
        try:
            path.parent.mkdir(parents=True, exist_ok=True)
        except OSError as e:
            return ToolResult(ok=False, output=f"Could not create parent of {path}: {e}")

        existed = path.exists()
        old = path.read_text(encoding="utf-8", errors="replace") if existed else ""
        try:
            path.write_text(content, encoding="utf-8")
        except OSError as e:
            return ToolResult(ok=False, output=f"Could not write {path}: {e}")

        verb = "Overwrote" if existed else "Created"
        return ToolResult(
            ok=True,
            output=f"{verb} {path} ({len(content)} bytes).",
            display={
                "path": str(path),
                "bytes": len(content),
                "existed": existed,
                "diff": _diff(old, content) if existed else None,
            },
        )


def _diff(a: str, b: str) -> str:
    return "\n".join(
        difflib.unified_diff(a.splitlines(), b.splitlines(), lineterm="", n=3)
    )
