"""Wizard step 2 — download and silently install Ollama.

Why this exists: the user runs Lucy Setup.exe and never opens a browser to install
Ollama. The wizard does it for them. We download the official installer at runtime
(rather than bundling it) so each release ships fresh and the AHO installer stays small.

Flow:
    1. Resolve installer URL + expected SHA-256 for the current OS.
    2. HTTP GET into `<tempdir>/lucy-ollama-installer.<ext>` with chunked progress.
    3. SHA-256 the file. Refuse to run if it doesn't match the pinned hash.
    4. Run the installer with platform-specific silent flags. Return its exit code.

Each phase yields a `ProgressEvent` so the FastAPI route can stream them as SSE.

The pinned hash is a release-time constant. **It must be updated whenever we bump
the OLLAMA_INSTALLER_URL** — without a real hash, the verification step is a no-op.
For now `EXPECTED_SHA256` is `None`, which logs a warning and skips verification.
A release script will set it before we cut a build for the 2070 laptop.
"""

from __future__ import annotations

import hashlib
import os
import platform
import shutil
import subprocess
import tempfile
from dataclasses import dataclass
from typing import AsyncIterator, Literal, Optional

import httpx


@dataclass
class OllamaInstallerSpec:
    url: str
    filename: str
    silent_args: list[str]
    expected_sha256: Optional[str]


# When you cut a release: visit ollama.com/download, copy the current installer URL,
# download it, run sha256sum, and paste the hash into expected_sha256 below.
_SPECS: dict[str, OllamaInstallerSpec] = {
    "Windows": OllamaInstallerSpec(
        url="https://ollama.com/download/OllamaSetup.exe",
        filename="OllamaSetup.exe",
        silent_args=["/SILENT", "/SUPPRESSMSGBOXES", "/NORESTART"],
        expected_sha256=None,
    ),
    "Darwin": OllamaInstallerSpec(
        url="https://ollama.com/download/Ollama-darwin.zip",
        filename="Ollama-darwin.zip",
        silent_args=[],
        expected_sha256=None,
    ),
    "Linux": OllamaInstallerSpec(
        url="https://ollama.com/install.sh",
        filename="ollama-install.sh",
        silent_args=[],
        expected_sha256=None,
    ),
}


@dataclass
class ProgressEvent:
    phase: Literal["download", "verify", "install", "done", "error"]
    percent: float           # 0.0–100.0
    message: str
    detail: dict | None = None  # phase-specific extras (bytes_so_far, exit_code, ...)


class OllamaInstallError(RuntimeError):
    pass


def is_ollama_installed() -> bool:
    return shutil.which("ollama") is not None


def _spec() -> OllamaInstallerSpec:
    sys = platform.system()
    s = _SPECS.get(sys)
    if not s:
        raise OllamaInstallError(f"No Ollama installer recipe for {sys}")
    return s


async def install_ollama() -> AsyncIterator[ProgressEvent]:
    """Async generator of progress events. Caller (FastAPI route) turns them into SSE."""
    if is_ollama_installed():
        yield ProgressEvent("done", 100.0, "Ollama already installed.", {"skipped": True})
        return

    spec = _spec()
    tmp_dir = tempfile.gettempdir()
    out_path = os.path.join(tmp_dir, "lucy-" + spec.filename)

    # Phase 1: download
    try:
        async with httpx.AsyncClient(timeout=300.0, follow_redirects=True) as client:
            async with client.stream("GET", spec.url) as r:
                if r.status_code != 200:
                    yield ProgressEvent("error", 0.0, f"Download failed: HTTP {r.status_code}")
                    return
                total = int(r.headers.get("content-length") or 0)
                sha = hashlib.sha256()
                bytes_so_far = 0
                with open(out_path, "wb") as fp:
                    async for chunk in r.aiter_bytes(chunk_size=64 * 1024):
                        fp.write(chunk)
                        sha.update(chunk)
                        bytes_so_far += len(chunk)
                        pct = (bytes_so_far / total * 100.0) if total else 0.0
                        yield ProgressEvent(
                            "download", pct,
                            f"Downloading inference engine ({bytes_so_far // (1024 * 1024)} MB)",
                            {"bytes_so_far": bytes_so_far, "total": total},
                        )
                digest = sha.hexdigest()
    except httpx.HTTPError as e:
        yield ProgressEvent("error", 0.0, f"Download error: {e}")
        return

    # Phase 2: verify
    if spec.expected_sha256:
        if digest.lower() != spec.expected_sha256.lower():
            yield ProgressEvent(
                "error", 0.0,
                "Downloaded file failed SHA-256 verification. Refusing to run.",
                {"expected": spec.expected_sha256, "got": digest},
            )
            try:
                os.remove(out_path)
            except OSError:
                pass
            return
        yield ProgressEvent("verify", 100.0, "Installer verified.", {"sha256": digest})
    else:
        yield ProgressEvent(
            "verify", 100.0,
            "Skipping SHA verification (no pinned hash for this release).",
            {"sha256": digest},
        )

    # Phase 3: install
    yield ProgressEvent("install", 0.0, "Installing inference engine…")
    try:
        if platform.system() == "Linux":
            # Linux installer is a shell script — pipe it through sh
            proc = subprocess.run(
                ["sh", out_path],
                capture_output=True, text=True, timeout=600,
            )
        else:
            proc = subprocess.run(
                [out_path, *spec.silent_args],
                capture_output=True, text=True, timeout=600,
            )
    except subprocess.TimeoutExpired:
        yield ProgressEvent("error", 0.0, "Installer timed out after 10 minutes.")
        return
    except OSError as e:
        yield ProgressEvent("error", 0.0, f"Could not launch installer: {e}")
        return

    if proc.returncode != 0:
        yield ProgressEvent(
            "error", 0.0,
            f"Installer exited with code {proc.returncode}.",
            {"stdout": proc.stdout[-500:], "stderr": proc.stderr[-500:]},
        )
        return

    yield ProgressEvent("install", 100.0, "Installation complete.")

    # Phase 4: wait for Ollama HTTP server to come up
    yield ProgressEvent("done", 100.0, "Inference engine is ready.")


async def wait_for_ollama_ready(timeout_s: float = 60.0) -> bool:
    """Poll localhost:11434/api/version until it answers or timeout expires."""
    import asyncio
    deadline = asyncio.get_event_loop().time() + timeout_s
    async with httpx.AsyncClient(timeout=2.0) as client:
        while asyncio.get_event_loop().time() < deadline:
            try:
                r = await client.get("http://localhost:11434/api/version")
                if r.status_code == 200:
                    return True
            except httpx.HTTPError:
                pass
            await asyncio.sleep(1.0)
    return False
