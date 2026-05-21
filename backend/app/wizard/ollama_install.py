"""Wizard step 3 — download and silently install Ollama.

The user runs Lucy Setup.exe and never opens a browser to install Ollama. The
wizard does it for them.

Flow:
    1. Resolve installer URL + expected SHA-256 for the current OS.
    2. HTTP GET into `<tempdir>/lucy-<filename>.partial` with chunked progress.
       Supports HTTP Range so resuming after a pause continues from where the
       previous attempt left off.
    3. Once the download completes, rename `.partial` → final filename and
       SHA-256-verify the whole thing.
    4. Run the installer with platform-specific silent flags.

Each phase yields a `ProgressEvent` so the FastAPI route can stream them as SSE.
On generator cancellation (client closed the SSE connection — i.e. the user
hit Pause or Stop in the UI), the partial file is left in place; the next call
picks up from there.

The pinned hash is a release-time constant. **Must be set whenever we bump the
OLLAMA_INSTALLER_URL** — until then verification is a no-op with a warning.
"""

from __future__ import annotations

import hashlib
import os
import platform
import shutil
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import AsyncIterator, Literal, Optional

import httpx


@dataclass
class OllamaInstallerSpec:
    url: str
    filename: str
    silent_args: list[str]
    expected_sha256: Optional[str]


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
    percent: float
    message: str
    detail: dict | None = None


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


def _installer_dir() -> Path:
    from . import settings  # local import — avoid circular at load
    return settings.effective_installer_dir()


def _partial_path() -> Path:
    return _installer_dir() / f"lucy-{_spec().filename}.partial"


def _final_path() -> Path:
    return _installer_dir() / f"lucy-{_spec().filename}"


def _complete_marker() -> Path:
    """Sentinel file we touch only after a successful, verified download.
    A bare `<final>` file lying around is NOT evidence of completion — could
    be a leftover from a killed run."""
    return _final_path().with_suffix(_final_path().suffix + ".complete")


def _install_target_path() -> str:
    """Where Ollama lives after install. Respects the user's settings override
    on Windows (via Inno Setup's /DIR= flag passed to OllamaSetup.exe)."""
    from . import settings  # local import — avoid circular
    return settings.effective_install_dir()


def _free_disk_gb(at: Path) -> Optional[float]:
    """Free space on the volume that holds `at`, in GB. Walks up to an existing parent."""
    probe = at
    while not probe.exists() and probe != probe.parent:
        probe = probe.parent
    try:
        usage = shutil.disk_usage(str(probe))
        return round(usage.free / (1024 ** 3), 2)
    except OSError:
        return None


# ─── State query (no side effects) ──────────────────────────────────────────

async def install_state() -> dict:
    """What does the install step look like right now? Used by the renderer on
    mount to surface "Resume X MB cached" vs "Install inference engine"."""
    spec = _spec()
    partial = _partial_path()
    final = _final_path()

    partial_bytes = partial.stat().st_size if partial.exists() else 0
    final_bytes = final.stat().st_size if final.exists() else 0

    # Best-effort total size via HEAD. If the CDN doesn't allow HEAD or there's
    # no internet, we just return None and the UI shows partial without %.
    expected_total: Optional[int] = None
    try:
        async with httpx.AsyncClient(timeout=5.0, follow_redirects=True) as client:
            r = await client.head(spec.url)
            if r.status_code < 400:
                cl = r.headers.get("content-length")
                if cl:
                    expected_total = int(cl)
    except httpx.HTTPError:
        pass

    return {
        "ollama_installed": is_ollama_installed(),
        "partial_bytes": partial_bytes,
        "final_bytes": final_bytes,
        "final_ready": _complete_marker().exists(),
        "expected_total": expected_total,
        "installer_url": spec.url,
        "partial_path": str(partial),
        "final_path": str(final),
        "install_target_path": _install_target_path(),
        "free_disk_gb": _free_disk_gb(partial),
    }


# ─── Main SSE generator ─────────────────────────────────────────────────────

async def install_ollama() -> AsyncIterator[ProgressEvent]:
    """Driver for the install step. Caller wraps as SSE."""
    if is_ollama_installed():
        yield ProgressEvent("done", 100.0, "Ollama already installed.", {"skipped": True})
        return

    spec = _spec()
    partial = _partial_path()
    final = _final_path()
    marker = _complete_marker()

    # Only skip the download if we have a sentinel that we previously verified.
    # A bare `<final>` file isn't enough — could be a killed run's leftover.
    skip_download = marker.exists() and final.exists()

    if not skip_download:
        # Clear any unverified leftover at the final path
        if final.exists() and not marker.exists():
            try:
                final.unlink()
            except OSError:
                pass

        async for evt in _download_with_resume(partial):
            if evt.phase == "error":
                yield evt
                return
            yield evt

        # Move .partial → final filename, then mark verified
        try:
            if partial.exists():
                if final.exists():
                    final.unlink()
                partial.replace(final)
            marker.write_text("ok")
        except OSError as e:
            yield ProgressEvent("error", 0.0, f"Couldn't finalize download: {e}")
            return

    # ── Install ────────────────────────────────────────────────────────────
    yield ProgressEvent("install", 0.0, "Installing inference engine…")

    # Honor the user's custom install location if set (Windows-only, before install).
    # Inno Setup installers (OllamaSetup.exe) accept /DIR="<path>" to override the
    # default install directory. The flag is harmless if not recognized.
    extra_args: list[str] = []
    if platform.system() == "Windows":
        from . import settings  # local import — avoid circular
        custom_dir = settings.load().get("ollama_install_dir")
        if custom_dir:
            extra_args.append(f'/DIR={custom_dir}')

    try:
        if platform.system() == "Linux":
            proc = subprocess.run(["sh", str(final)], capture_output=True, text=True, timeout=600)
        else:
            proc = subprocess.run(
                [str(final), *spec.silent_args, *extra_args],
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
    yield ProgressEvent("done", 100.0, "Inference engine is ready.")


async def _download_with_resume(partial: Path) -> AsyncIterator[ProgressEvent]:
    """Download `spec.url` into `partial`, resuming from existing bytes if any.

    Yields download events + a final verify event. On cancellation (client
    closed SSE), the partial file is left intact for the next call.
    """
    spec = _spec()
    existing = partial.stat().st_size if partial.exists() else 0

    # Hash existing bytes so we can produce a whole-file digest at the end
    sha = hashlib.sha256()
    if existing > 0:
        with open(partial, "rb") as fp:
            while True:
                chunk = fp.read(64 * 1024)
                if not chunk:
                    break
                sha.update(chunk)

    headers = {}
    if existing > 0:
        headers["Range"] = f"bytes={existing}-"

    try:
        async with httpx.AsyncClient(timeout=300.0, follow_redirects=True) as client:
            async with client.stream("GET", spec.url, headers=headers) as r:
                if r.status_code not in (200, 206):
                    yield ProgressEvent("error", 0.0, f"Download failed: HTTP {r.status_code}")
                    return

                # If we asked for Range and the server returned 200 instead of 206,
                # it doesn't support resume — restart from scratch.
                if existing > 0 and r.status_code == 200:
                    existing = 0
                    sha = hashlib.sha256()
                    partial.unlink(missing_ok=True)

                # Total size: prefer Content-Range, fall back to Content-Length + existing
                total: int
                if r.status_code == 206:
                    cr = r.headers.get("content-range", "")
                    try:
                        total = int(cr.split("/")[-1])
                    except (ValueError, IndexError):
                        total = existing + int(r.headers.get("content-length") or 0)
                else:
                    total = int(r.headers.get("content-length") or 0)

                bytes_so_far = existing
                mode = "ab" if existing > 0 else "wb"
                with open(partial, mode) as fp:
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

    # Verify
    if spec.expected_sha256:
        if digest.lower() != spec.expected_sha256.lower():
            yield ProgressEvent(
                "error", 0.0,
                "Downloaded file failed SHA-256 verification. Refusing to run.",
                {"expected": spec.expected_sha256, "got": digest},
            )
            partial.unlink(missing_ok=True)
            return
        yield ProgressEvent("verify", 100.0, "Installer verified.", {"sha256": digest})
    else:
        yield ProgressEvent(
            "verify", 100.0,
            "Skipping SHA verification (no pinned hash for this release).",
            {"sha256": digest},
        )


# ─── Ollama-ready wait (used by the route, kept here for cohesion) ─────────

async def wait_for_ollama_ready(timeout_s: float = 60.0) -> bool:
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
