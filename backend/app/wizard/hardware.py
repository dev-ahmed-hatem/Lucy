"""Cross-platform hardware probe for the onboarding wizard.

Detects OS, CPU model, total RAM, and GPU(s) with per-GPU VRAM. The wizard feeds
this into `recommender.recommend_model()` to suggest a Qwen2.5-Coder variant.

Strategy per platform:
- Windows: PowerShell `Get-CimInstance Win32_VideoController` for GPU; `Win32_VideoController.AdapterRAM`
  is capped at 4 GB for 32-bit values, so we also try `nvidia-smi` to get true VRAM on NVIDIA cards.
- macOS: `system_profiler SPDisplaysDataType -json`.
- Linux: `nvidia-smi` first, fall back to `lspci` for vendor detection.

All subprocess calls are guarded — a missing binary returns `None`, never raises.
"""

from __future__ import annotations

import json
import platform
import shutil
import subprocess
from dataclasses import asdict, dataclass, field
from typing import Optional


@dataclass
class GPU:
    name: str
    vendor: str  # "nvidia" | "amd" | "intel" | "apple" | "unknown"
    vram_gb: Optional[float]  # None if we couldn't determine it reliably
    is_discrete: bool


@dataclass
class HardwareInfo:
    os_name: str        # "Windows" | "Darwin" | "Linux"
    os_version: str
    cpu: str
    ram_gb: float
    gpus: list[GPU] = field(default_factory=list)

    def primary_gpu(self) -> Optional[GPU]:
        """Best GPU for LLM inference: prefer discrete NVIDIA, then discrete AMD, then anything."""
        if not self.gpus:
            return None
        ranked = sorted(
            self.gpus,
            key=lambda g: (
                0 if (g.is_discrete and g.vendor == "nvidia") else
                1 if (g.is_discrete and g.vendor == "amd") else
                2 if g.is_discrete else
                3 if g.vendor == "apple" else
                4
            ),
        )
        return ranked[0]


def _run(cmd: list[str]) -> Optional[str]:
    """Run a command and return stdout, or None if the binary is missing or it fails."""
    if not shutil.which(cmd[0]):
        return None
    try:
        out = subprocess.run(cmd, capture_output=True, text=True, timeout=5, check=False)
        if out.returncode != 0:
            return None
        return out.stdout
    except (subprocess.TimeoutExpired, OSError):
        return None


def _ram_gb() -> float:
    try:
        import psutil
        return round(psutil.virtual_memory().total / (1024**3), 2)
    except ImportError:
        return 0.0


def _cpu_name() -> str:
    sys = platform.system()
    if sys == "Windows":
        out = _run(["wmic", "cpu", "get", "Name", "/value"])
        if out:
            for line in out.splitlines():
                if line.startswith("Name="):
                    return line.split("=", 1)[1].strip()
        return platform.processor() or "unknown"
    if sys == "Darwin":
        out = _run(["sysctl", "-n", "machdep.cpu.brand_string"])
        return out.strip() if out else platform.processor()
    if sys == "Linux":
        try:
            with open("/proc/cpuinfo", "r", encoding="utf-8") as f:
                for line in f:
                    if line.startswith("model name"):
                        return line.split(":", 1)[1].strip()
        except OSError:
            pass
        return platform.processor() or "unknown"
    return platform.processor() or "unknown"


def _nvidia_gpus_via_smi() -> list[GPU]:
    """Authoritative VRAM for NVIDIA via nvidia-smi. Returns [] if missing."""
    out = _run(["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader,nounits"])
    if not out:
        return []
    gpus: list[GPU] = []
    for line in out.strip().splitlines():
        try:
            name, vram_mib = [s.strip() for s in line.split(",")]
            gpus.append(GPU(
                name=name,
                vendor="nvidia",
                vram_gb=round(float(vram_mib) / 1024, 2),
                is_discrete=True,
            ))
        except (ValueError, IndexError):
            continue
    return gpus


def _windows_gpus() -> list[GPU]:
    # Start with nvidia-smi for accurate VRAM
    gpus = _nvidia_gpus_via_smi()
    nvidia_names = {g.name.lower() for g in gpus}

    # Layer in non-NVIDIA cards from CIM
    out = _run([
        "powershell", "-NoProfile", "-Command",
        "Get-CimInstance Win32_VideoController | Select-Object Name, AdapterRAM | ConvertTo-Json -Compress",
    ])
    if not out:
        return gpus
    try:
        data = json.loads(out)
        if isinstance(data, dict):
            data = [data]
    except json.JSONDecodeError:
        return gpus

    for entry in data:
        name = (entry.get("Name") or "").strip()
        if not name or name.lower() in nvidia_names:
            continue
        vendor = _classify_vendor(name)
        vram_bytes = entry.get("AdapterRAM") or 0
        # Win32_VideoController caps AdapterRAM at 4 GB for 32-bit signed — treat ≥4 GB as "unknown"
        vram_gb: Optional[float]
        if vram_bytes and vram_bytes < 4 * 1024**3:
            vram_gb = round(vram_bytes / 1024**3, 2)
        else:
            vram_gb = None
        gpus.append(GPU(
            name=name,
            vendor=vendor,
            vram_gb=vram_gb,
            is_discrete=_is_discrete(vendor, name),
        ))
    return gpus


def _macos_gpus() -> list[GPU]:
    out = _run(["system_profiler", "SPDisplaysDataType", "-json"])
    if not out:
        return []
    try:
        data = json.loads(out)
    except json.JSONDecodeError:
        return []
    gpus: list[GPU] = []
    for entry in data.get("SPDisplaysDataType", []):
        name = entry.get("sppci_model") or entry.get("_name") or "unknown"
        vendor = _classify_vendor(name)
        # On Apple Silicon, GPU shares unified memory — report None for VRAM and let
        # the recommender treat total RAM as the budget instead.
        vram_str = entry.get("spdisplays_vram") or entry.get("spdisplays_vram_shared")
        vram_gb = _parse_vram_string(vram_str) if vram_str else None
        gpus.append(GPU(
            name=name,
            vendor=vendor,
            vram_gb=vram_gb,
            is_discrete=_is_discrete(vendor, name),
        ))
    return gpus


def _linux_gpus() -> list[GPU]:
    gpus = _nvidia_gpus_via_smi()
    nvidia_names = {g.name.lower() for g in gpus}

    out = _run(["lspci", "-mm"])
    if not out:
        return gpus
    for line in out.splitlines():
        lower = line.lower()
        if "vga" not in lower and "3d controller" not in lower and "display" not in lower:
            continue
        # crude name extraction from lspci -mm
        parts = [p.strip('"') for p in line.split('" "')]
        if len(parts) < 3:
            continue
        name = f"{parts[2]}"
        if name.lower() in nvidia_names:
            continue
        vendor = _classify_vendor(line)
        gpus.append(GPU(
            name=name,
            vendor=vendor,
            vram_gb=None,
            is_discrete=_is_discrete(vendor, name),
        ))
    return gpus


def _classify_vendor(text: str) -> str:
    t = text.lower()
    if "nvidia" in t or "geforce" in t or "quadro" in t or "rtx" in t or "gtx" in t:
        return "nvidia"
    if "amd" in t or "radeon" in t:
        return "amd"
    if "intel" in t:
        return "intel"
    if "apple" in t or "m1" in t or "m2" in t or "m3" in t or "m4" in t:
        return "apple"
    return "unknown"


def _is_discrete(vendor: str, name: str) -> bool:
    n = name.lower()
    if vendor == "nvidia":
        return True
    if vendor == "amd":
        # iGPU markers; if any are present it's integrated
        integrated_markers = ("vega", "radeon(tm) graphics", "radeon graphics", "renoir", "cezanne", "rembrandt", "phoenix")
        return not any(m in n for m in integrated_markers)
    if vendor == "intel":
        return False
    if vendor == "apple":
        return False  # treat as integrated/unified
    return False


def _parse_vram_string(s: str) -> Optional[float]:
    """Parse strings like '8 GB' or '4096 MB' to GB."""
    if not s:
        return None
    s = s.strip().lower()
    try:
        if s.endswith("gb"):
            return round(float(s[:-2].strip()), 2)
        if s.endswith("mb"):
            return round(float(s[:-2].strip()) / 1024, 2)
    except ValueError:
        return None
    return None


def probe() -> HardwareInfo:
    sys = platform.system()
    if sys == "Windows":
        gpus = _windows_gpus()
    elif sys == "Darwin":
        gpus = _macos_gpus()
    elif sys == "Linux":
        gpus = _linux_gpus()
    else:
        gpus = []

    return HardwareInfo(
        os_name=sys,
        os_version=platform.release(),
        cpu=_cpu_name(),
        ram_gb=_ram_gb(),
        gpus=gpus,
    )


def probe_dict() -> dict:
    info = probe()
    d = asdict(info)
    d["primary_gpu"] = asdict(info.primary_gpu()) if info.primary_gpu() else None
    return d


if __name__ == "__main__":
    print(json.dumps(probe_dict(), indent=2))
