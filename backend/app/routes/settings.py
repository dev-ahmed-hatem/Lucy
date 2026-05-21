"""HTTP routes for the Settings page.

GET  /settings                   — full settings snapshot + computed paths + reachability
POST /settings                   — update one or more settings, validates paths, persists,
                                   applies OLLAMA_MODELS to user env, optionally restarts Ollama
GET  /settings/installed-models  — list of locally-installed models with size + digest + on-disk path
POST /settings/restart-ollama    — best-effort taskkill + relaunch + /api/version poll
"""

from __future__ import annotations

import asyncio
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from ..wizard import ollama_models, settings as settings_mod
from ..wizard.ollama_install import _installer_dir, is_ollama_installed
from ..wizard.ollama_models import OllamaUnreachable

router = APIRouter(prefix="/settings", tags=["settings"])


# ─── GET /settings ─────────────────────────────────────────────────────────

@router.get("")
async def get_settings() -> dict:
    """Everything Settings.tsx needs to render in one round-trip."""
    saved = settings_mod.load()
    models_dir = settings_mod.effective_models_dir()
    installer_dir = settings_mod.effective_installer_dir()
    install_dir = settings_mod.effective_install_dir()
    ollama_reachable = await ollama_models.is_reachable()
    ollama_installed = is_ollama_installed()
    return {
        "saved": saved,
        "computed": {
            "models_dir": str(models_dir),
            "blobs_dir": str(models_dir / "blobs"),
            "installer_dir": str(installer_dir),
            "install_dir": install_dir,
            "models_dir_source": _source_for("ollama_models_dir", saved, "OLLAMA_MODELS"),
            "installer_dir_source": _source_for("installer_download_dir", saved, None),
            "install_dir_source": _source_for("ollama_install_dir", saved, None),
            "install_dir_locked": ollama_installed,           # post-install: don't let the user change it
            "install_dir_supports_change": settings_mod.install_dir_supports_change(),
            "free_disk_models_gb": ollama_models.free_disk_gb(models_dir),
            "free_disk_installer_gb": ollama_models.free_disk_gb(installer_dir),
            "ollama_reachable": ollama_reachable,
            "ollama_installed": ollama_installed,
        },
    }


def _source_for(setting_key: str, saved: dict, env_var: Optional[str]) -> str:
    import os
    if saved.get(setting_key):
        return "settings"
    if env_var and os.environ.get(env_var):
        return "env"
    return "default"


# ─── POST /settings ────────────────────────────────────────────────────────

class SettingsBody(BaseModel):
    ollama_models_dir: Optional[str] = None
    installer_download_dir: Optional[str] = None
    ollama_install_dir: Optional[str] = None  # Windows pre-install only
    restart_ollama: bool = False  # if true, attempt to restart Ollama with the new path
    clear: list[str] = []  # keys to reset to default (remove from settings.json)


@router.post("")
async def update_settings(body: SettingsBody) -> dict:
    """Validate, persist, optionally restart Ollama. Returns the new state +
    a per-action status so the UI can show what happened."""
    updates: dict = {}
    actions: list[dict] = []

    # Validate each path before touching anything
    if body.ollama_models_dir is not None:
        ok, msg_or_path = settings_mod.validate_path(body.ollama_models_dir)
        if not ok:
            raise HTTPException(status_code=400, detail=f"Models directory: {msg_or_path}")
        updates["ollama_models_dir"] = msg_or_path

    if body.installer_download_dir is not None:
        ok, msg_or_path = settings_mod.validate_path(body.installer_download_dir)
        if not ok:
            raise HTTPException(status_code=400, detail=f"Installer download directory: {msg_or_path}")
        updates["installer_download_dir"] = msg_or_path

    if body.ollama_install_dir is not None:
        # Defensive: ignore on platforms where this knob doesn't exist.
        if not settings_mod.install_dir_supports_change():
            raise HTTPException(
                status_code=400,
                detail="Changing Ollama's install location is only supported on Windows.",
            )
        # Equally defensive: refuse to mutate after install — the UI already
        # locks the field but the API is the source of truth.
        if is_ollama_installed():
            raise HTTPException(
                status_code=409,
                detail=(
                    "Ollama is already installed. Uninstall it from Windows Settings → Apps "
                    "before changing this location."
                ),
            )
        ok, msg_or_path = settings_mod.validate_path(body.ollama_install_dir)
        if not ok:
            raise HTTPException(status_code=400, detail=f"Install location: {msg_or_path}")
        updates["ollama_install_dir"] = msg_or_path

    # Honor `clear` — reset specified keys to default
    for k in body.clear:
        updates[k] = None  # save() removes None-valued keys

    # Persist
    settings_mod.save(updates)
    actions.append({"action": "persisted", "ok": True})

    # If the user changed the models dir, also push it to the user environment
    if "ollama_models_dir" in updates and updates["ollama_models_dir"]:
        env_ok, env_msg = settings_mod.apply_models_dir_to_environment(updates["ollama_models_dir"])
        actions.append({"action": "set_env", "ok": env_ok, "message": env_msg})

        if body.restart_ollama:
            # restart_ollama() is synchronous (uses time.sleep) — push to thread
            loop = asyncio.get_running_loop()
            ok, msg = await loop.run_in_executor(
                None,
                lambda: settings_mod.restart_ollama(updates["ollama_models_dir"]),
            )
            actions.append({"action": "restart_ollama", "ok": ok, "message": msg})

    return {
        "ok": True,
        "actions": actions,
        "settings": settings_mod.load(),
    }


# ─── Installed models with on-disk paths ───────────────────────────────────

@router.get("/installed-models")
async def installed_models() -> dict:
    try:
        installed = await ollama_models.list_installed()
    except OllamaUnreachable as e:
        return {"reachable": False, "models": [], "reason": str(e)}

    blobs = ollama_models.blobs_dir()
    enriched = []
    for name, meta in installed.items():
        digest = meta.get("digest") or ""
        # Ollama stores blob files at <blobs_dir>/sha256-<hex> (the digest already
        # includes the sha256: prefix). Strip the prefix for the path.
        blob_basename = digest.replace("sha256:", "sha256-") if digest else None
        blob_path = str(blobs / blob_basename) if blob_basename else None
        enriched.append({
            "model_id": name,
            "size_gb": meta.get("size_gb"),
            "digest": digest,
            "modified_at": meta.get("modified_at"),
            "blob_path": blob_path,
            "models_dir": str(ollama_models.models_dir()),
        })
    return {
        "reachable": True,
        "models": enriched,
        "models_dir": str(ollama_models.models_dir()),
        "blobs_dir": str(blobs),
    }


# ─── Restart Ollama (standalone — no path change) ──────────────────────────

@router.post("/restart-ollama")
async def restart_ollama_route() -> dict:
    loop = asyncio.get_running_loop()
    ok, msg = await loop.run_in_executor(None, lambda: settings_mod.restart_ollama(None))
    if not ok:
        return {"ok": False, "message": msg}
    return {"ok": True, "message": msg}
