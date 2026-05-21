"""FastAPI entrypoint for the Lucy desktop backend.

Runs as a sidecar process spawned by Electron. The renderer talks to it over
http://127.0.0.1:8765 — bind only to localhost so the backend isn't exposed.
"""

from __future__ import annotations

import helpers.date_helper
import helpers.file_helper
import helpers.string_helper
import helpers.validation_helper

import asyncio
import shutil
import subprocess

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .routes.agent import router as agent_router
from .routes.chat import router as chat_router
from .routes.install import router as install_router
from .routes.settings import router as settings_router
from .routes.wizard import router as wizard_router

app = FastAPI(
    title="Lucy Backend",
    version="0.0.1",
    description="Local backend for Lucy, the desktop AI coding agent.",
)

# Dev: Vite serves the renderer on :5173; in packaged builds the renderer is loaded
# from a local file and Origin will be `null`/file://, which CORS accepts via "*".
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(wizard_router)
app.include_router(install_router)
app.include_router(settings_router)
app.include_router(chat_router)
app.include_router(agent_router)


@app.on_event("startup")
async def _ensure_ollama() -> None:
    """Start Ollama and wait for it to be ready before the first request arrives."""
    from .wizard.ollama_models import is_reachable
    from .wizard.ollama_install import wait_for_ollama_ready

    if await is_reachable():
        return

    exe = shutil.which("ollama")
    if not exe:
        return  # Not installed — wizard will handle the install step

    try:
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        subprocess.Popen(
            [exe, "serve"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            creationflags=flags,
        )
    except OSError:
        return  # Can't spawn — chat will surface a clean error if still unreachable

    # Wait up to 20 s for Ollama to be ready. This blocks startup so the renderer
    # never gets a "failed to connect" on the very first message.
    await wait_for_ollama_ready(timeout_s=20.0)


@app.get("/healthz")
def healthz() -> dict:
    return {"ok": True, "service": "lucy-backend"}
