"""Entry point for the PyInstaller-frozen `lucy-backend.exe`.

In dev we launch via `python -m uvicorn app.main:app ...`. PyInstaller can't
freeze the `uvicorn` CLI cleanly across all hidden imports, so we instead
call `uvicorn.run()` programmatically here and freeze *this* module.

Honors LUCY_BACKEND_PORT env var so Electron can pick a different port if
8765 is taken (future-proofing — today Electron always passes 8765).
"""

from __future__ import annotations

import os
import sys


def main() -> int:
    import uvicorn
    # Direct object import — uvicorn.run("app.main:app", ...) does
    # importlib.import_module("app.main") at runtime, which doesn't survive
    # PyInstaller freezing (no module-by-string lookup in the frozen bundle).
    from app.main import app

    port_str = os.environ.get("LUCY_BACKEND_PORT", "8765")
    try:
        port = int(port_str)
    except ValueError:
        print(f"[lucy-backend] Invalid LUCY_BACKEND_PORT={port_str!r}, falling back to 8765", file=sys.stderr)
        port = 8765

    host = os.environ.get("LUCY_BACKEND_HOST", "127.0.0.1")

    uvicorn.run(
        app,
        host=host,
        port=port,
        log_level="info",
        access_log=False,
        # No reload — that's dev-only and not available in PyInstaller anyway.
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
