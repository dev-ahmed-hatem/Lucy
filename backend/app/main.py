"""FastAPI entrypoint for the Lucy desktop backend.

Runs as a sidecar process spawned by Electron. The renderer talks to it over
http://127.0.0.1:8765 — bind only to localhost so the backend isn't exposed.
"""

from __future__ import annotations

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


@app.get("/healthz")
def healthz() -> dict:
    return {"ok": True, "service": "lucy-backend"}
