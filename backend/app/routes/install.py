"""HTTP routes for the wizard's auto-install steps.

Each route streams progress over Server-Sent Events. The renderer consumes them
with the browser's `EventSource` API to drive its progress bars.

Routes:
    GET  /wizard/install/ollama   — download + verify + silent-install Ollama
    POST /wizard/model/pull       — proxy Ollama's streaming /api/pull
    GET  /wizard/install/gh       — winget install GitHub CLI (Windows only for now)
"""

from __future__ import annotations

import json
import platform
import shutil
import subprocess
from dataclasses import asdict
from typing import AsyncIterator

import httpx
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from ..wizard import api_keys, github_auth, ollama_models
from ..wizard.ollama_install import (
    install_ollama,
    install_state,
    is_ollama_installed,
    wait_for_ollama_ready,
)
from ..wizard.ollama_models import OllamaUnreachable

router = APIRouter(prefix="/wizard", tags=["wizard-install"])


def _sse(data: dict) -> str:
    """Format one Server-Sent-Event line."""
    return f"data: {json.dumps(data)}\n\n"


# ─── Ollama install ─────────────────────────────────────────────────────────

@router.get("/install/ollama")
async def install_ollama_route() -> StreamingResponse:
    async def generator() -> AsyncIterator[str]:
        async for evt in install_ollama():
            yield _sse(asdict(evt))
            if evt.phase == "error":
                return
        # After silent install, the Ollama service may take a moment to come up.
        # Block briefly so the next wizard step can call /api/pull immediately.
        ready = await wait_for_ollama_ready(timeout_s=60.0)
        if not ready:
            yield _sse({"phase": "error", "percent": 0, "message": "Ollama installed but the local server didn't start within 60s."})
            return
        yield _sse({"phase": "done", "percent": 100, "message": "Ollama is up and listening on localhost:11434."})

    return StreamingResponse(generator(), media_type="text/event-stream")


@router.get("/ollama/status")
def ollama_status() -> dict:
    """Quick check without triggering install. Used by the renderer to decide
    whether step 2 needs to run at all."""
    return {
        "installed": is_ollama_installed(),
    }


@router.get("/install/ollama/state")
async def install_ollama_state() -> dict:
    """Detailed install state: any partial download present, expected total
    size, filesystem paths, free disk. Used by the renderer on mount to surface
    Resume vs Start, and to fill the storage strip."""
    return await install_state()


# ─── Model pull ─────────────────────────────────────────────────────────────

class ModelPullBody(BaseModel):
    model: str  # e.g. "qwen2.5-coder:7b-instruct-q4_K_M"


@router.post("/model/pull")
async def model_pull_route(body: ModelPullBody) -> StreamingResponse:
    """Proxy Ollama's `POST /api/pull` streaming response as SSE.

    Ollama emits one JSON object per line with shape:
        {"status": "pulling manifest"}
        {"status": "downloading", "digest": "...", "total": 4800000000, "completed": 12345}
        {"status": "success"}

    We forward each line verbatim inside an SSE `data:` envelope so the renderer
    can render a real progress bar.
    """
    async def generator() -> AsyncIterator[str]:
        url = "http://localhost:11434/api/pull"
        payload = {"model": body.model, "stream": True}
        try:
            async with httpx.AsyncClient(timeout=None) as client:
                async with client.stream("POST", url, json=payload) as r:
                    if r.status_code != 200:
                        text = await r.aread()
                        yield _sse({"status": "error", "message": f"Ollama returned {r.status_code}: {text.decode()[:300]}"})
                        return
                    async for line in r.aiter_lines():
                        if not line:
                            continue
                        try:
                            obj = json.loads(line)
                        except json.JSONDecodeError:
                            obj = {"status": "log", "raw": line}
                        yield _sse(obj)
        except httpx.HTTPError as e:
            yield _sse({"status": "error", "message": f"Could not reach Ollama: {e}. Is the inference engine installed?"})

    return StreamingResponse(generator(), media_type="text/event-stream")


# ─── GitHub CLI install (optional, Windows-first) ───────────────────────────

@router.get("/install/gh")
def install_gh_route() -> dict:
    """Synchronous because winget is fast and shows its own progress in stderr.
    If we need streaming later we can switch this to SSE too."""
    if shutil.which("gh"):
        return {"installed": True, "skipped": True}

    if platform.system() == "Windows":
        cmd = [
            "winget", "install", "--silent",
            "--accept-source-agreements", "--accept-package-agreements",
            "GitHub.cli",
        ]
    elif platform.system() == "Darwin":
        cmd = ["brew", "install", "gh"]
    else:
        # Linux distros vary too much for a one-liner — surface a clear message
        raise HTTPException(
            status_code=501,
            detail="Auto-install of gh on Linux isn't implemented. Install with your package manager.",
        )

    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
    except FileNotFoundError:
        raise HTTPException(
            status_code=500,
            detail=f"{cmd[0]} is not available on this system.",
        )
    if proc.returncode != 0:
        raise HTTPException(
            status_code=500,
            detail=f"Installer exited {proc.returncode}: {proc.stderr[-500:]}",
        )
    return {"installed": True, "stdout": proc.stdout[-500:]}


# ─── Installed models + storage info ───────────────────────────────────────

@router.get("/models/installed")
async def models_installed() -> dict:
    """Map of `{model_id: {size_gb, digest, modified_at}}`. Falls back to an
    empty map (with `reachable: false`) when Ollama isn't up yet — the renderer
    just hides install-status badges in that case."""
    try:
        installed = await ollama_models.list_installed()
        return {"reachable": True, "models": installed}
    except OllamaUnreachable as e:
        return {"reachable": False, "models": {}, "reason": str(e)}


@router.get("/models/storage")
def models_storage() -> dict:
    """Filesystem path Ollama writes blobs to + free space on that volume."""
    d = ollama_models.models_dir()
    return {
        "models_dir": str(d),
        "blobs_dir": str(ollama_models.blobs_dir()),
        "free_disk_gb": ollama_models.free_disk_gb(d),
    }


# ─── GitHub device-code auth ────────────────────────────────────────────────

@router.get("/github/status")
def github_status() -> dict:
    return {
        "gh_installed": github_auth.gh_available(),
        "authenticated": github_auth.is_authenticated(),
    }


@router.get("/github/login")
async def github_login_route() -> StreamingResponse:
    """SSE: drive `gh auth login --web`, surface the device code, poll until done."""
    async def generator():
        from dataclasses import asdict
        async for evt in github_auth.login():
            yield _sse(asdict(evt))
            if evt.phase in ("authenticated", "error", "timeout"):
                return

    return StreamingResponse(generator(), media_type="text/event-stream")


# ─── API key storage ────────────────────────────────────────────────────────

class ApiKeyBody(BaseModel):
    provider_id: str
    api_key: str
    validate_key: bool = False  # if True, hit the provider's /v1/models to verify the key


@router.get("/apikeys")
def list_api_keys() -> dict:
    return {"providers": api_keys.list_status()}


@router.post("/apikeys")
async def set_api_key(body: ApiKeyBody) -> dict:
    if not body.api_key.strip():
        raise HTTPException(status_code=400, detail="API key is empty.")

    from ..llm.providers import PROVIDERS
    provider = PROVIDERS.get(body.provider_id)
    if not provider:
        raise HTTPException(status_code=400, detail=f"Unknown provider: {body.provider_id}")

    if body.validate_key:
        # Optional validation: ask the provider's /v1/models endpoint
        url = f"{provider.base_url}/models"
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                r = await client.get(url, headers={"Authorization": f"Bearer {body.api_key.strip()}"})
            if r.status_code >= 400:
                raise HTTPException(
                    status_code=400,
                    detail=f"{provider.display_name} rejected the key ({r.status_code}). Double-check and try again.",
                )
        except httpx.HTTPError as e:
            raise HTTPException(status_code=502, detail=f"Couldn't reach {provider.display_name}: {e}")

    api_keys.set_key(body.provider_id, body.api_key)
    return {"ok": True, "provider_id": body.provider_id, "validated": body.validate_key}


@router.delete("/apikeys/{provider_id}")
def delete_api_key(provider_id: str) -> dict:
    api_keys.delete_key(provider_id)
    return {"ok": True, "provider_id": provider_id}
