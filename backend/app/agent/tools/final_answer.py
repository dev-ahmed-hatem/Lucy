"""Meta-tool: Lucy calls this when she's done.

Most LLMs will simply emit a final assistant message (no tool calls) when they
think they're finished — but giving them an explicit `final_answer` tool makes
the boundary unambiguous and lets the agent loop terminate cleanly on every
turn, instead of guessing from "did the response have tool calls or not."
"""

from __future__ import annotations

from .base import Tool, ToolContext, ToolResult


class FinalAnswerTool(Tool):
    name = "final_answer"
    description = (
        "Signal that you've finished the user's request. Pass a short summary "
        "of what you did (or your reply, if no actions were needed). Call this "
        "as your last tool — the conversation pauses afterwards waiting for "
        "the user's next message."
    )
    requires_confirmation = False

    def parameters(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "summary": {
                    "type": "string",
                    "description": "Short summary or reply to show the user.",
                },
            },
            "required": ["summary"],
        }

    async def execute(self, args: dict, ctx: ToolContext) -> ToolResult:
        summary = (args.get("summary") or "").strip() or "(no summary)"
        return ToolResult(ok=True, output=summary, display={"summary": summary, "final": True})
