"""Search file contents for a regex.

Implemented in pure Python so it works on Windows without depending on `rg`
being installed. Performance is fine for small/medium repos.
"""

from __future__ import annotations

import re
from pathlib import Path

from .base import Tool, ToolContext, ToolResult, truncate


_DEFAULT_INCLUDE = (
    ".py", ".ts", ".tsx", ".js", ".jsx", ".json", ".md",
    ".html", ".css", ".scss", ".toml", ".yaml", ".yml",
    ".go", ".rs", ".java", ".kt", ".rb", ".sh", ".bash",
    ".env.example", ".cfg", ".ini",
)
_DEFAULT_EXCLUDE_DIRS = {
    "node_modules", ".venv", "venv", "__pycache__", ".git", "dist", "build",
    ".next", ".vite", "release", "out", ".pytest_cache", ".ruff_cache",
}


class GrepTool(Tool):
    name = "grep"
    description = (
        "Search file contents for a regex. Returns up to 100 matches as "
        "`path:line:match`. Use this to find symbols, imports, or text "
        "anywhere in the workspace."
    )
    requires_confirmation = False

    def parameters(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "pattern": {
                    "type": "string",
                    "description": "Python regex.",
                },
                "path": {
                    "type": "string",
                    "description": "Optional subdirectory or file. Default: whole workspace.",
                },
                "case_sensitive": {
                    "type": "boolean",
                    "description": "Default false.",
                    "default": False,
                },
            },
            "required": ["pattern"],
        }

    async def execute(self, args: dict, ctx: ToolContext) -> ToolResult:
        pattern = args.get("pattern", "")
        if not pattern:
            return ToolResult(ok=False, output="`pattern` is empty.")
        flags = 0 if args.get("case_sensitive") else re.IGNORECASE
        try:
            rx = re.compile(pattern, flags)
        except re.error as e:
            return ToolResult(ok=False, output=f"Invalid regex: {e}")

        root_arg = args.get("path")
        root = ctx.workspace if not root_arg else (ctx.workspace / root_arg).resolve()
        if not root.exists():
            return ToolResult(ok=False, output=f"No such path: {root}")

        hits: list[str] = []
        try:
            for path in _iter_files(root):
                try:
                    with path.open("r", encoding="utf-8", errors="ignore") as fp:
                        for lineno, line in enumerate(fp, start=1):
                            if rx.search(line):
                                hits.append(f"{path}:{lineno}:{line.rstrip()}")
                                if len(hits) >= 100:
                                    raise _StopSearch
                except OSError:
                    continue
        except _StopSearch:
            pass

        if not hits:
            return ToolResult(ok=True, output=f"No matches for `{pattern}`.")
        return ToolResult(
            ok=True,
            output=truncate("\n".join(hits)),
            display={"pattern": pattern, "count": len(hits)},
        )


class _StopSearch(Exception):
    pass


def _iter_files(root: Path):
    if root.is_file():
        yield root
        return
    for p in root.rglob("*"):
        if not p.is_file():
            continue
        if any(part in _DEFAULT_EXCLUDE_DIRS for part in p.parts):
            continue
        if p.suffix and p.suffix not in _DEFAULT_INCLUDE and p.name not in _DEFAULT_INCLUDE:
            # Skip binaries / unknown types
            if p.suffix.lower() in (".png", ".jpg", ".jpeg", ".gif", ".pdf", ".zip",
                                    ".exe", ".dll", ".so", ".dylib", ".o", ".pyc",
                                    ".woff", ".woff2", ".ttf", ".ico", ".lock"):
                continue
            # Otherwise be permissive — try to read it
        yield p
