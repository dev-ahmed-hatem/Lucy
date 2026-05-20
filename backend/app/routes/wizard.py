"""HTTP routes consumed by the onboarding wizard in the renderer."""

from __future__ import annotations

from dataclasses import asdict

from fastapi import APIRouter

from ..wizard.dependencies import check_all_dict
from ..wizard.hardware import probe, probe_dict
from ..wizard.recommender import recommend_model

router = APIRouter(prefix="/wizard", tags=["wizard"])


@router.get("/probe")
def probe_hardware() -> dict:
    """Step 1: detect OS, CPU, RAM, GPU(s)."""
    return probe_dict()


@router.get("/deps")
def check_deps() -> dict:
    """Step 2: status of Docker, Ollama, Git, gh CLI."""
    return check_all_dict()


@router.get("/recommend")
def recommend() -> dict:
    """Step 3: pick the best Qwen2.5-Coder variant for this hardware."""
    hw = probe()
    rec = recommend_model(hw)
    return {
        "hardware": probe_dict(),
        "recommendation": asdict(rec),
    }
