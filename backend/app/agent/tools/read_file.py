"""Read a file from disk and show it to the LLM with line numbers."""

from __future__ import annotations

from .base import Tool, ToolContext, ToolResult, resolve_in_workspace, truncate


class ReadTool(Tool):
    name = "read_file"
    description = (
        "Read a file from disk. Returns the contents with line numbers prefixed "
        "(format: `<n>\\t<line>`). Use this before editing — never guess at file "
        "contents."
    )
    requires_confirmation = False

    def parameters(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "path": {
                    "type": "string",
                    "description": "Absolute path, or relative to the workspace.",
                },
                "offset": {
                    "type": "integer",
                    "description": "1-based starting line. Default 1.",
                    "default": 1,
                },
                "limit": {
                    "type": "integer",
                    "description": "Max number of lines to return. Default 500. Use a small number for huge files.",
                    "default": 500,
                },
            },
            "required": ["path"],
        }

    async def execute(self, args: dict, ctx: ToolContext) -> ToolResult:
        path = resolve_in_workspace(ctx.workspace, args["path"])
        if not path.exists():
            return ToolResult(ok=False, output=f"No such file: {path}")
        if path.is_dir():
            return ToolResult(ok=False, output=f"{path} is a directory. Use glob_files to list its contents.")

        offset = max(1, int(args.get("offset") or 1))
        limit = max(1, int(args.get("limit") or 500))

        try:
            text = path.read_text(encoding="utf-8", errors="replace")
        except OSError as e:
            return ToolResult(ok=False, output=f"Could not read {path}: {e}")

        lines = text.splitlines()
        end = min(len(lines), offset - 1 + limit)
        sliced = lines[offset - 1 : end]
        numbered = "\n".join(f"{i + offset}\t{line}" for i, line in enumerate(sliced))

        suffix = ""
        if end < len(lines):
            suffix = f"\n\n… [{len(lines) - end} more lines, call read_file again with offset={end + 1}] …"

        body = truncate(numbered) + suffix
        return ToolResult(
            ok=True,
            output=body,
            display={"path": str(path), "lines": len(sliced), "total_lines": len(lines)},
        )
