"""Wizard completion state.

When the user finishes step 07 ("Launch Lucy"), we write a marker file with the
settings they chose. On subsequent launches the Electron main process / renderer
can read this and skip the wizard, dropping the user straight into /chat.

Shape:
    {
      "completed_at": "2026-05-21T03:14:15Z",
      "model_id": "qwen2.5-coder:7b-instruct-q4_K_M",
      "default_provider": "ollama",
      "skipped_steps": ["github", "apikeys"]
    }
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Optional

from .paths import wizard_state_file


def is_complete() -> bool:
    return wizard_state_file().exists()


def read() -> Optional[dict]:
    p = wizard_state_file()
    if not p.exists():
        return None
    try:
        with p.open("r", encoding="utf-8") as fp:
            return json.load(fp)
    except (OSError, json.JSONDecodeError):
        return None


def mark_complete(
    model_id: Optional[str],
    default_provider: str = "ollama",
    skipped_steps: Optional[list[str]] = None,
) -> dict:
    data = {
        "completed_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "model_id": model_id,
        "default_provider": default_provider,
        "skipped_steps": skipped_steps or [],
    }
    with wizard_state_file().open("w", encoding="utf-8") as fp:
        json.dump(data, fp, indent=2)
    return data


def reset() -> None:
    """Used by Settings → 'Re-run setup' once that exists."""
    p = wizard_state_file()
    if p.exists():
        p.unlink()
