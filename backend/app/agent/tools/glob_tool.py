"""Find files matching a glob pattern."""

from __future__ import annotations

from .base import Tool, ToolContext, ToolResult


class GlobTool(Tool):
    name = "glob_files"
    description = (
        "List files matching a glob pattern, relative to the workspace. Use "
        "`**/*.py` for recursive matches. Returns up to 200 paths."
    )
    requires_confirmation = False

    def parameters(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "pattern": {
                    "type": "string",
                    "description": "Glob pattern, e.g. '**/*.tsx' or 'src/**/*.py'.",
                },
            },
            "required": ["pattern"],
        }

    async def execute(self, args: dict, ctx: ToolContext) -> ToolResult:
        pattern = args.get("pattern", "").strip()
        if not pattern:
            return ToolResult(ok=False, output="`pattern` is empty.")

        try:
            matches = sorted(str(p) for p in ctx.workspace.glob(pattern))[:200]
        except (OSError, ValueError) as e:
            return ToolResult(ok=False, output=f"Invalid pattern: {e}")

        if not matches:
            return ToolResult(ok=True, output=f"No files matched `{pattern}`.")
        body = "\n".join(matches)
        return ToolResult(
            ok=True,
            output=body,
            display={"pattern": pattern, "count": len(matches), "paths": matches},
        )
