"""Targeted file edit: old_string → new_string.

Requires confirmation. The approval card shows a unified diff so the user can
see exactly what changes before approving.

`old_string` must be unique in the file — if it appears multiple times we
return an error and ask Lucy to disambiguate (with more context or a
`replace_all` flag). This is the same contract Claude Code uses; the LLM is
already familiar with the pattern.
"""

from __future__ import annotations

import difflib

from .base import Tool, ToolContext, ToolResult, resolve_in_workspace


class EditTool(Tool):
    name = "edit_file"
    description = (
        "Replace one occurrence of `old_string` with `new_string` inside a file. "
        "`old_string` must appear exactly once; include enough surrounding "
        "context to make it unique. Set `replace_all=true` to replace every "
        "occurrence (useful for renames). Use `read_file` first to confirm the "
        "exact text you're targeting."
    )
    requires_confirmation = True

    def parameters(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "Absolute or workspace-relative file path."},
                "old_string": {"type": "string", "description": "Text to find. Must match exactly (including whitespace)."},
                "new_string": {"type": "string", "description": "Text to insert in its place."},
                "replace_all": {
                    "type": "boolean",
                    "description": "If true, replace every occurrence. Default false.",
                    "default": False,
                },
            },
            "required": ["path", "old_string", "new_string"],
        }

    async def execute(self, args: dict, ctx: ToolContext) -> ToolResult:
        path = resolve_in_workspace(ctx.workspace, args["path"])
        if not path.exists():
            return ToolResult(ok=False, output=f"No such file: {path}")
        if path.is_dir():
            return ToolResult(ok=False, output=f"{path} is a directory.")

        old = args.get("old_string", "")
        new = args.get("new_string", "")
        replace_all = bool(args.get("replace_all"))

        if not old:
            return ToolResult(ok=False, output="`old_string` is empty. Use write_file for empty files.")
        if old == new:
            return ToolResult(ok=False, output="`old_string` and `new_string` are identical — nothing to do.")

        try:
            text = path.read_text(encoding="utf-8", errors="replace")
        except OSError as e:
            return ToolResult(ok=False, output=f"Could not read {path}: {e}")

        count = text.count(old)
        if count == 0:
            return ToolResult(
                ok=False,
                output=(
                    f"`old_string` not found in {path}. "
                    f"Re-read the file and copy the exact text (including whitespace)."
                ),
            )
        if count > 1 and not replace_all:
            return ToolResult(
                ok=False,
                output=(
                    f"`old_string` matches {count} places in {path}. "
                    f"Add more surrounding context to make it unique, or set replace_all=true."
                ),
            )

        new_text = text.replace(old, new) if replace_all else text.replace(old, new, 1)
        try:
            path.write_text(new_text, encoding="utf-8")
        except OSError as e:
            return ToolResult(ok=False, output=f"Could not write {path}: {e}")

        diff = "\n".join(difflib.unified_diff(
            text.splitlines(), new_text.splitlines(),
            fromfile=f"a/{path.name}", tofile=f"b/{path.name}",
            lineterm="", n=3,
        ))

        return ToolResult(
            ok=True,
            output=f"Patched {path} ({count if replace_all else 1} replacement{'s' if (replace_all and count > 1) else ''}).",
            display={
                "path": str(path),
                "replacements": count if replace_all else 1,
                "diff": diff,
            },
        )
