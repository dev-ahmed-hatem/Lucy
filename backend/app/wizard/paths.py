"""Cross-platform paths for Lucy's per-user data directory.

Windows:  %APPDATA%\Lucy
macOS:    ~/Library/Application Support/Lucy
Linux:    $XDG_CONFIG_HOME/lucy   (defaults to ~/.config/lucy)

We create the directory on demand — callers can assume it exists after touching
any of these path helpers.
"""

from __future__ import annotations

import os
import platform
from pathlib import Path


def app_data_dir() -> Path:
    sys = platform.system()
    if sys == "Windows":
        base = os.environ.get("APPDATA") or str(Path.home() / "AppData" / "Roaming")
        path = Path(base) / "Lucy"
    elif sys == "Darwin":
        path = Path.home() / "Library" / "Application Support" / "Lucy"
    else:
        base = os.environ.get("XDG_CONFIG_HOME") or str(Path.home() / ".config")
        path = Path(base) / "lucy"
    path.mkdir(parents=True, exist_ok=True)
    return path


def config_file() -> Path:
    """Stores API keys + provider preferences."""
    return app_data_dir() / "config.json"


def wizard_state_file() -> Path:
    """Stores wizard completion marker + final picked settings."""
    return app_data_dir() / "wizard-complete.json"


def workspaces_dir() -> Path:
    p = app_data_dir() / "workspaces"
    p.mkdir(parents=True, exist_ok=True)
    return p
