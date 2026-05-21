"""HTTP routes consumed by the onboarding wizard in the renderer."""

from __future__ import annotations

from dataclasses import asdict
from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel

from ..wizard import state
from ..wizard.dependencies import check_all_dict
from ..wizard.hardware import probe, probe_dict
from ..wizard.recommender import build_catalog, recommend_model

router = APIRouter(prefix="/wizard", tags=["wizard"])


@router.get("/probe")
def probe_hardware() -> dict:
    """Step 1: detect OS, CPU, RAM, GPU(s)."""
    return probe_dict()


@router.get("/deps")
def check_deps() -> dict:
    """Backstage diagnostics — status of Docker, Ollama, Git, gh CLI.
    Not part of the user-visible wizard anymore; the auto-install routes are."""
    return check_all_dict()


@router.get("/recommend")
def recommend() -> dict:
    """Legacy single-pick — kept because the launch step's smoke-test logic
    still calls it. New flows should use `/wizard/models/catalog`."""
    hw = probe()
    rec = recommend_model(hw)
    return {
        "hardware": probe_dict(),
        "recommendation": asdict(rec),
    }


@router.get("/models/catalog")
def models_catalog() -> dict:
    """Step 02: every Qwen variant with stats sized for this user's machine,
    plus which one is recommended. The renderer renders one card per option."""
    return build_catalog(probe())


class CompleteBody(BaseModel):
    model_id: Optional[str] = None
    default_provider: str = "ollama"
    skipped_steps: list[str] = []


@router.post("/complete")
def complete_wizard(body: CompleteBody) -> dict:
    """Step 7: mark the wizard finished so future launches skip straight to chat."""
    return state.mark_complete(
        model_id=body.model_id,
        default_provider=body.default_provider,
        skipped_steps=body.skipped_steps,
    )


@router.get("/status")
def wizard_status() -> dict:
    """Renderer asks this on app boot to decide: show wizard or jump to chat?"""
    s = state.read()
    return {"complete": s is not None, "state": s}

