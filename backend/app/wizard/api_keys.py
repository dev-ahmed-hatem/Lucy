"""Per-provider API key storage.

v0: plain JSON at `<app_data_dir>/config.json` with structure:
    { "api_keys": { "groq": "gsk_...", "gemini": "...", ... } }

Roadmap: move to OS keychain (Electron `keytar` over IPC). Until then the file
is filesystem-protected by the OS user account but not encrypted at rest. The
file is created with mode 0600 on POSIX systems.

Never read or expose plaintext keys to the renderer — `list_status()` only
returns which providers have a key, never the values.
"""

from __future__ import annotations

import json
import os
import stat
from typing import Optional

from .paths import config_file


def _load() -> dict:
    p = config_file()
    if not p.exists():
        return {}
    try:
        with p.open("r", encoding="utf-8") as fp:
            return json.load(fp) or {}
    except (OSError, json.JSONDecodeError):
        return {}


def _save(data: dict) -> None:
    p = config_file()
    tmp = p.with_suffix(".json.tmp")
    with tmp.open("w", encoding="utf-8") as fp:
        json.dump(data, fp, indent=2)
    os.replace(tmp, p)
    # Best-effort: tighten perms on POSIX
    try:
        os.chmod(p, stat.S_IRUSR | stat.S_IWUSR)
    except OSError:
        pass


def get_key(provider_id: str) -> Optional[str]:
    """Return the saved API key for a provider, or None if not present."""
    return (_load().get("api_keys") or {}).get(provider_id)


def set_key(provider_id: str, api_key: str) -> None:
    data = _load()
    keys = data.setdefault("api_keys", {})
    keys[provider_id] = api_key.strip()
    _save(data)


def delete_key(provider_id: str) -> None:
    data = _load()
    keys = data.get("api_keys") or {}
    if provider_id in keys:
        del keys[provider_id]
        data["api_keys"] = keys
        _save(data)


def list_status() -> dict[str, bool]:
    """Renderer-safe: which providers have a key configured. Never includes values."""
    keys = (_load().get("api_keys") or {})
    return {pid: bool(v) for pid, v in keys.items()}
