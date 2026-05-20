"""Detect required external tools and report install instructions.

The wizard runs this on step 2 and refuses to advance until everything required is present.
Optional deps (gh, free API keys) are surfaced as suggestions, not blockers.
"""

from __future__ import annotations

import platform
import shutil
import subprocess
from dataclasses import asdict, dataclass
from typing import Literal, Optional

Severity = Literal["required", "recommended", "optional"]


@dataclass
class DependencyStatus:
    name: str
    installed: bool
    version: Optional[str]
    severity: Severity
    purpose: str
    install_url: str
    install_cmd: Optional[str]  # one-line copy/paste for this OS, when applicable


def _which(bin_name: str) -> Optional[str]:
    return shutil.which(bin_name)


def _version(cmd: list[str]) -> Optional[str]:
    try:
        out = subprocess.run(cmd, capture_output=True, text=True, timeout=5, check=False)
        if out.returncode == 0:
            return out.stdout.strip().splitlines()[0]
    except (subprocess.TimeoutExpired, FileNotFoundError, OSError):
        pass
    return None


def _os() -> str:
    return platform.system()  # "Windows" | "Darwin" | "Linux"


def _docker() -> DependencyStatus:
    os_name = _os()
    install_url = "https://www.docker.com/products/docker-desktop"
    install_cmd = None
    if os_name == "Darwin":
        install_cmd = "brew install --cask docker"
    elif os_name == "Linux":
        install_cmd = "curl -fsSL https://get.docker.com | sh"

    if _which("docker"):
        return DependencyStatus(
            name="Docker",
            installed=True,
            version=_version(["docker", "--version"]),
            severity="required",
            purpose="Sandboxed code execution for the agent.",
            install_url=install_url,
            install_cmd=install_cmd,
        )
    return DependencyStatus(
        name="Docker",
        installed=False,
        version=None,
        severity="required",
        purpose="Sandboxed code execution for the agent.",
        install_url=install_url,
        install_cmd=install_cmd,
    )


def _ollama() -> DependencyStatus:
    os_name = _os()
    install_url = "https://ollama.com/download"
    install_cmd = None
    if os_name == "Darwin":
        install_cmd = "brew install ollama"
    elif os_name == "Linux":
        install_cmd = "curl -fsSL https://ollama.com/install.sh | sh"
    # Windows: official installer .exe — no clean one-liner

    if _which("ollama"):
        return DependencyStatus(
            name="Ollama",
            installed=True,
            version=_version(["ollama", "--version"]),
            severity="required",
            purpose="Local LLM inference engine (runs Qwen2.5-Coder).",
            install_url=install_url,
            install_cmd=install_cmd,
        )
    return DependencyStatus(
        name="Ollama",
        installed=False,
        version=None,
        severity="required",
        purpose="Local LLM inference engine (runs Qwen2.5-Coder).",
        install_url=install_url,
        install_cmd=install_cmd,
    )


def _git() -> DependencyStatus:
    os_name = _os()
    install_url = "https://git-scm.com/downloads"
    install_cmd = None
    if os_name == "Darwin":
        install_cmd = "brew install git"
    elif os_name == "Linux":
        install_cmd = "sudo apt install git  # or your distro's package manager"

    if _which("git"):
        return DependencyStatus(
            name="Git",
            installed=True,
            version=_version(["git", "--version"]),
            severity="required",
            purpose="Version control — the agent reads and writes git history.",
            install_url=install_url,
            install_cmd=install_cmd,
        )
    return DependencyStatus(
        name="Git",
        installed=False,
        version=None,
        severity="required",
        purpose="Version control — the agent reads and writes git history.",
        install_url=install_url,
        install_cmd=install_cmd,
    )


def _gh() -> DependencyStatus:
    os_name = _os()
    install_url = "https://cli.github.com/"
    install_cmd = None
    if os_name == "Darwin":
        install_cmd = "brew install gh"
    elif os_name == "Linux":
        install_cmd = "sudo apt install gh"
    elif os_name == "Windows":
        install_cmd = "winget install --id GitHub.cli"

    installed = _which("gh") is not None
    return DependencyStatus(
        name="GitHub CLI",
        installed=installed,
        version=_version(["gh", "--version"]) if installed else None,
        severity="recommended",
        purpose="Lets the agent open PRs, comment on issues, and authenticate to GitHub.",
        install_url=install_url,
        install_cmd=install_cmd,
    )


def check_all() -> list[DependencyStatus]:
    return [_docker(), _ollama(), _git(), _gh()]


def check_all_dict() -> dict:
    deps = check_all()
    return {
        "deps": [asdict(d) for d in deps],
        "blockers": [asdict(d) for d in deps if d.severity == "required" and not d.installed],
        "ready": all(d.installed for d in deps if d.severity == "required"),
    }


if __name__ == "__main__":
    import json
    print(json.dumps(check_all_dict(), indent=2))
