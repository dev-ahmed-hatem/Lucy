"""Read-only helpers that talk to a (possibly absent) Ollama server.

Step 02 (model picker) and step 04 (pull) both want to know:
  - which models are currently installed on disk,
  - how much disk space the user has free,
  - what filesystem path Ollama writes blobs to.

Ollama may not be installed yet (steps 02 & 03 happen before the pull), so each
helper degrades gracefully when the server can't be reached.
"""

from __future__ import annotations

import os
import platform
import shutil
from pathlib import Path

import httpx

OLLAMA_BASE = os.environ.get("OLLAMA_HOST", "http://localhost:11434").rstrip("/")


# ─── Filesystem locations ──────────────────────────────────────────────────

def models_dir() -> Path:
    """Where Ollama keeps its manifests + blobs.

    Honor the OLLAMA_MODELS env var if set (some users put models on a second
    drive); otherwise fall back to the platform default.
    """
    explicit = os.environ.get("OLLAMA_MODELS")
    if explicit:
        return Path(explicit).expanduser().resolve()
    sys = platform.system()
    if sys == "Windows":
        home = Path(os.environ.get("USERPROFILE") or Path.home())
        return home / ".ollama" / "models"
    # macOS + Linux + everything else
    return Path.home() / ".ollama" / "models"


def blobs_dir() -> Path:
    return models_dir() / "blobs"


def free_disk_gb(at: Path | None = None) -> float | None:
    """Free space, in GB, on the volume that holds Ollama's models dir."""
    target = at or models_dir()
    try:
        # Walk up until we find an existing parent — the models dir may not exist yet
        probe = target
        while not probe.exists() and probe != probe.parent:
            probe = probe.parent
        usage = shutil.disk_usage(str(probe))
        return round(usage.free / (1024 ** 3), 2)
    except OSError:
        return None


# ─── Ollama API wrappers ────────────────────────────────────────────────────

async def list_installed() -> dict[str, dict]:
    """Map of `{model_id: {size_gb, digest, modified_at}}` for everything Ollama has locally.

    Raises `OllamaUnreachable` if the server isn't responding — caller should
    catch and degrade.
    """
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            r = await client.get(f"{OLLAMA_BASE}/api/tags")
    except httpx.HTTPError as e:
        raise OllamaUnreachable(str(e)) from e
    if r.status_code != 200:
        raise OllamaUnreachable(f"HTTP {r.status_code}")
    data = r.json()
    out: dict[str, dict] = {}
    for item in data.get("models") or []:
        name = item.get("name") or item.get("model")  # API key changed across versions
        if not name:
            continue
        size_bytes = item.get("size") or 0
        out[name] = {
            "size_gb": round(size_bytes / (1024 ** 3), 2),
            "digest": item.get("digest"),
            "modified_at": item.get("modified_at"),
        }
    return out


async def is_reachable() -> bool:
    try:
        async with httpx.AsyncClient(timeout=2.0) as client:
            r = await client.get(f"{OLLAMA_BASE}/api/version")
            return r.status_code == 200
    except httpx.HTTPError:
        return False


class OllamaUnreachable(RuntimeError):
    """Ollama server didn't respond — usually because it hasn't been installed
    yet (we're still on wizard step 02 or 03)."""
