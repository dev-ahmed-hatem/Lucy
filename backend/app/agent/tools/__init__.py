"""Tool registry. Import and register the tools we ship with Lucy.

Each tool subclasses `Tool` (see `base.py`). The registry maps a name to an
instance and provides:
    - openai_schemas() — list of JSON tool schemas to give to the LLM
    - call(name, args, ctx) — dispatch into the registered tool

Adding a new tool: write a subclass in this directory, import it here, and add
it to TOOLS.
"""

from __future__ import annotations

from .base import Tool, ToolContext, ToolResult, ToolError
from .bash import BashTool
from .read_file import ReadTool
from .write_file import WriteTool
from .edit_file import EditTool
from .glob_tool import GlobTool
from .grep_tool import GrepTool
from .gh_tool import GhTool
from .final_answer import FinalAnswerTool


TOOLS: dict[str, Tool] = {
    t.name: t for t in [
        BashTool(),
        ReadTool(),
        WriteTool(),
        EditTool(),
        GlobTool(),
        GrepTool(),
        GhTool(),
        FinalAnswerTool(),
    ]
}


def openai_schemas() -> list[dict]:
    return [t.openai_schema() for t in TOOLS.values()]


async def call(name: str, args: dict, ctx: ToolContext) -> ToolResult:
    tool = TOOLS.get(name)
    if not tool:
        return ToolResult(ok=False, output=f"Unknown tool: {name}", display=None)
    try:
        return await tool.execute(args, ctx)
    except ToolError as e:
        return ToolResult(ok=False, output=str(e), display=None)
    except Exception as e:  # pragma: no cover — guardrail against runaway tools
        return ToolResult(ok=False, output=f"Tool crashed: {type(e).__name__}: {e}", display=None)


__all__ = ["Tool", "ToolContext", "ToolResult", "ToolError", "TOOLS", "openai_schemas", "call"]
