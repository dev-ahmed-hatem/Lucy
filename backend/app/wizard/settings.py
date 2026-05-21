"""User-adjustable settings for Lucy.

Persisted at `<app_data_dir>/settings.json`. Today this holds two path
overrides:
    {
      "ollama_models_dir": "D:\\Models",         // where Ollama keeps blobs
      "installer_download_dir": "D:\\Downloads"  // where OllamaSetup.exe.partial lives
    }

`effective_models_dir()` and `effective_installer_dir()` give callers the
right path with a clean precedence:
    settings.json > OLLAMA_MODELS env > platform default

Anything that needs to write to disk should go through these helpers so a
single Settings change reroutes everything (Ollama installs, model pulls,
the wizard's storage strip, the installed-models view).
"""

from __future__ import annotations

import json
import os
import platform
import shutil
import subprocess
import time
from pathlib import Path
from typing import Optional

import httpx

from .paths import app_data_dir


_SETTINGS_NAME = "settings.json"


# ─── Settings file I/O ──────────────────────────────────────────────────────

def _settings_path() -> Path:
    return app_data_dir() / _SETTINGS_NAME


def load() -> dict:
    p = _settings_path()
    if not p.exists():
        return {}
    try:
        with p.open("r", encoding="utf-8") as fp:
            data = json.load(fp)
            return data if isinstance(data, dict) else {}
    except (OSError, json.JSONDecodeError):
        return {}


def save(updates: dict) -> dict:
    """Merge `updates` into the on-disk settings. Returns the merged dict.
    Keys with a value of None are removed from the settings."""
    data = load()
    for k, v in updates.items():
        if v is None:
            data.pop(k, None)
        else:
            data[k] = v
    tmp = _settings_path().with_suffix(".json.tmp")
    with tmp.open("w", encoding="utf-8") as fp:
        json.dump(data, fp, indent=2)
    os.replace(tmp, _settings_path())
    return data


# ─── Effective-path helpers (used by ollama_models + ollama_install) ────────

def effective_models_dir() -> Path:
    """Where Ollama is currently configured to keep its blobs."""
    s = load()
    explicit = s.get("ollama_models_dir")
    if explicit:
        return Path(explicit).expanduser().resolve()
    env_var = os.environ.get("OLLAMA_MODELS")
    if env_var:
        return Path(env_var).expanduser().resolve()
    if platform.system() == "Windows":
        home = Path(os.environ.get("USERPROFILE") or Path.home())
        return home / ".ollama" / "models"
    return Path.home() / ".ollama" / "models"


def effective_installer_dir() -> Path:
    """Where the wizard parks its `OllamaSetup.exe.partial` while downloading."""
    s = load()
    explicit = s.get("installer_download_dir")
    if explicit:
        return Path(explicit).expanduser().resolve()
    import tempfile
    return Path(tempfile.gettempdir())


def platform_default_install_dir() -> str:
    """Where the platform's Ollama installer puts the binary by default."""
    sys = platform.system()
    if sys == "Windows":
        base = os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local")
        return str(Path(base) / "Programs" / "Ollama")
    if sys == "Darwin":
        return "/Applications/Ollama.app"
    return "/usr/local/bin/ollama"


def effective_install_dir() -> str:
    """Where Ollama lives after install. User-overridable on Windows only —
    OllamaSetup.exe is Inno Setup-based and accepts /DIR="<path>". macOS and
    Linux installers don't expose a comparable knob; we return the platform
    default and the UI shows the field as read-only on those platforms.

    Once Ollama is installed, this should be treated as locked by the UI —
    relocating an installed Ollama is risky (registry entries, service paths,
    Start menu shortcuts) and the user explicitly asked us to prevent it."""
    if platform.system() != "Windows":
        return platform_default_install_dir()
    s = load()
    explicit = s.get("ollama_install_dir")
    if explicit:
        return str(Path(explicit).expanduser().resolve())
    return platform_default_install_dir()


def install_dir_supports_change() -> bool:
    """True when the platform's installer can be told to install elsewhere."""
    return platform.system() == "Windows"


# ─── Path validation (called by the POST /settings route) ──────────────────

def validate_path(p: str) -> tuple[bool, str]:
    """Return (ok, message). Tries to create the directory if missing."""
    if not p or not p.strip():
        return False, "Path is empty."
    try:
        path = Path(p).expanduser().resolve()
    except (OSError, ValueError) as e:
        return False, f"Not a valid path: {e}"
    try:
        path.mkdir(parents=True, exist_ok=True)
    except PermissionError:
        return False, f"Permission denied creating {path}. Pick a writable location."
    except OSError as e:
        return False, f"Couldn't create {path}: {e}"
    if not path.is_dir():
        return False, f"{path} exists but isn't a directory."
    # Probe writability
    probe = path / ".lucy-write-probe"
    try:
        probe.touch()
        probe.unlink()
    except OSError as e:
        return False, f"Can't write inside {path}: {e}"
    return True, str(path)


# ─── Persisting OLLAMA_MODELS to the user environment ──────────────────────

def apply_models_dir_to_environment(path: str) -> tuple[bool, str]:
    """Best-effort: persist OLLAMA_MODELS so the Ollama service picks it up
    on its next restart. Idempotent. Returns (ok, message)."""
    sys = platform.system()
    if sys == "Windows":
        try:
            # `setx` writes to HKCU\Environment. Stdout/stderr is noise; exit code matters.
            r = subprocess.run(
                ["setx", "OLLAMA_MODELS", path],
                capture_output=True, text=True, timeout=10,
            )
            if r.returncode != 0:
                return False, f"setx failed: {r.stderr.strip() or r.stdout.strip()}"
        except (OSError, subprocess.TimeoutExpired) as e:
            return False, f"Couldn't run setx: {e}"
        # Also set in the current Python process so any Ollama we spawn picks it up
        os.environ["OLLAMA_MODELS"] = path
        return True, "Saved to your user environment. Takes effect on Ollama's next restart."

    # POSIX: write a small env file the user can source, and set for this process
    env_file = app_data_dir() / "env"
    try:
        env_file.write_text(f'export OLLAMA_MODELS="{path}"\n', encoding="utf-8")
    except OSError as e:
        return False, f"Couldn't write {env_file}: {e}"
    os.environ["OLLAMA_MODELS"] = path
    return True, f"Saved to {env_file}. Source it before launching Ollama, or set OLLAMA_MODELS in your shell rc."


# ─── Restart Ollama (best-effort) ──────────────────────────────────────────

def restart_ollama(new_models_dir: Optional[str] = None, timeout_s: float = 30.0) -> tuple[bool, str]:
    """Kill any running ollama process and relaunch with the new env. Return
    (ok, message). `new_models_dir` if given is set in the spawned process'
    environment so the daemon picks it up immediately."""
    sys = platform.system()

    # Stop any running daemon
    try:
        if sys == "Windows":
            subprocess.run(["taskkill", "/IM", "ollama.exe", "/F"], capture_output=True, timeout=10)
        else:
            subprocess.run(["pkill", "-f", "ollama serve"], capture_output=True, timeout=10)
    except (OSError, subprocess.TimeoutExpired):
        # Not fatal — Ollama may not have been running
        pass

    time.sleep(1.0)

    # Relaunch
    if not shutil.which("ollama"):
        return False, "ollama binary not on PATH. Restart it manually from the tray / app launcher."

    env = os.environ.copy()
    if new_models_dir:
        env["OLLAMA_MODELS"] = new_models_dir
    try:
        # Detached so it survives Lucy exiting
        flags = 0
        if sys == "Windows":
            flags = subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP  # type: ignore[attr-defined]
            subprocess.Popen(
                ["ollama", "serve"],
                env=env,
                creationflags=flags,
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
        else:
            subprocess.Popen(
                ["ollama", "serve"],
                env=env,
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                start_new_session=True,
            )
    except OSError as e:
        return False, f"Couldn't launch `ollama serve`: {e}"

    # Poll /api/version until it answers
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        try:
            with httpx.Client(timeout=2.0) as client:
                r = client.get("http://localhost:11434/api/version")
                if r.status_code == 200:
                    return True, "Ollama restarted and is reachable."
        except httpx.HTTPError:
            pass
        time.sleep(1.0)

    return False, "Ollama didn't come back within the timeout. Please restart it manually."
