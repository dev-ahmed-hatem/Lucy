"""Maps detected hardware to a recommended Qwen2.5-Coder variant + quantization.

Two public functions:
- `recommend_model(hw)` — returns a single `ModelRecommendation` (used by the
  launch-step smoke test, where we just need to know what to talk to).
- `build_catalog(hw)` — returns a catalog of *all* Qwen2.5-Coder variants, each
  pre-computed with the same stat shape (vram, tok/s, mode, download size,
  drawback). The wizard's model-picker step renders one card per option, so it
  needs apples-to-apples stats for every candidate, not just the winner.

Heuristics:
- Q4_K_M is the default quant — best speed/quality trade-off in 2026.
- VRAM headroom rule: a Q4 model fits if usable_vram >= (params_B / 2) * 1.3.
- No discrete GPU → treat 60% of system RAM as the inference budget (CPU mode).
- Apple Silicon → 70% of unified RAM as VRAM budget.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Literal, Optional

from .hardware import HardwareInfo, probe

Quant = Literal["Q4_K_M", "Q5_K_M", "Q8_0", "F16"]
Mode = Literal["gpu", "cpu", "partial-offload"]


# ─── Public data shapes ─────────────────────────────────────────────────────

@dataclass
class ModelRecommendation:
    """Single-pick result (kept for backward-compat with the launch step)."""
    model_id: str
    params_b: float
    quant: Quant
    estimated_vram_gb: float
    expected_tok_per_sec: int
    mode: Mode
    rationale: str
    alternatives: list[str]


@dataclass
class ModelOption:
    """One row in the catalog the wizard's model picker renders."""
    model_id: str
    params_b: float
    quant: Quant
    estimated_vram_gb: float
    expected_tok_per_sec: int
    mode: Mode
    download_size_gb: float
    rationale: str
    drawback: Optional[str]  # short chip text when this option is sub-optimal for the user's hw


# ─── Tunables ───────────────────────────────────────────────────────────────

# Approximate VRAM use for Q4_K_M quantization, in GB
_VRAM_Q4 = {1.5: 1.2, 7.0: 4.8, 14.0: 9.5, 32.0: 19.0}

# Throughput rough guesses (modern consumer GPU vs CPU)
_TPS_GPU = {1.5: 90, 7.0: 35, 14.0: 18, 32.0: 8}
_TPS_CPU = {1.5: 12, 7.0: 5, 14.0: 2, 32.0: 1}

# Download sizes for the Q4_K_M variants from ollama.com/library/qwen2.5-coder
_DOWNLOAD_SIZE_GB = {1.5: 1.0, 7.0: 4.7, 14.0: 9.0, 32.0: 20.0}

_OLLAMA_TAG = {
    1.5: "qwen2.5-coder:1.5b-instruct-q4_K_M",
    7.0:  "qwen2.5-coder:7b-instruct-q4_K_M",
    14.0: "qwen2.5-coder:14b-instruct-q4_K_M",
    32.0: "qwen2.5-coder:32b-instruct-q4_K_M",
}

_ALL_PARAMS = (1.5, 7.0, 14.0, 32.0)


# ─── Budgeting helpers ──────────────────────────────────────────────────────

def _budget_gb(hw: HardwareInfo) -> tuple[float, Mode]:
    """Return (usable_gb, default_mode_for_this_hw)."""
    g = hw.primary_gpu()
    if g and g.vendor == "apple":
        return (round(hw.ram_gb * 0.70, 2), "gpu")
    if g and g.is_discrete and g.vendor == "nvidia" and g.vram_gb:
        return (round(g.vram_gb * 0.85, 2), "gpu")
    if g and g.is_discrete and g.vendor == "amd" and g.vram_gb:
        return (round(g.vram_gb * 0.80, 2), "gpu")
    return (round(hw.ram_gb * 0.60, 2), "cpu")


def _nvidia_throughput_penalty(g, gpu_tps: int) -> int:
    """Older NVIDIA cards (Pascal / Turing / Max-Q) underperform a flat estimate."""
    if not g or g.vendor != "nvidia":
        return gpu_tps
    name_l = (g.name or "").lower()
    if any(t in name_l for t in ("1060", "1070", "1080", "1650", "1660", "max-q", "2060", "2070", "2080")):
        return max(5, int(gpu_tps * 0.6))
    return gpu_tps


# ─── Per-tag stat computation ──────────────────────────────────────────────

def stats_for(params_b: float, hw: HardwareInfo) -> ModelOption:
    """Compute the stat row for one Qwen variant on this machine.

    Logic:
    - If the model fits in VRAM with 30% headroom → `gpu` at the GPU tok/s rate.
    - Else if there's a discrete GPU and we can partial-offload (model > VRAM
      but RAM is plentiful) → `partial-offload` at a halved tok/s rate.
    - Else `cpu` at the CPU tok/s rate.
    - Drawback text is filled in when mode is anything other than full-GPU at
      a comfortable tok/s.
    """
    if params_b not in _VRAM_Q4:
        raise ValueError(f"Unknown params_b: {params_b}")

    usable_gb, default_mode = _budget_gb(hw)
    g = hw.primary_gpu()
    vram_need = _VRAM_Q4[params_b]

    # Decide per-option mode
    if default_mode == "gpu" and usable_gb >= vram_need * 1.30:
        mode: Mode = "gpu"
        tps = _nvidia_throughput_penalty(g, _TPS_GPU[params_b])
    elif default_mode == "gpu" and hw.ram_gb >= vram_need + 4 and usable_gb >= _VRAM_Q4[1.5] * 1.30:
        # Fits if we offload some layers to RAM. Slower than full-GPU; faster than pure CPU.
        mode = "partial-offload"
        tps = max(2, int(_nvidia_throughput_penalty(g, _TPS_GPU[params_b]) * 0.45))
    else:
        mode = "cpu"
        tps = _TPS_CPU[params_b]

    # Rationale (raw, hardware-relative). The drawback chip is set later, in
    # build_catalog(), relative to the recommended option — that's the only way
    # to honestly say "slower than recommended" vs "smaller than recommended".
    if mode == "gpu":
        rationale = f"Fits in {g.vram_gb} GB VRAM with headroom for context." if (g and g.vram_gb) else "Runs fully on the GPU."
    elif mode == "partial-offload":
        rationale = (
            f"Too large for {g.vram_gb if (g and g.vram_gb) else '?'} GB VRAM — "
            f"some layers spill to system RAM. Usable but slow."
        )
    else:
        rationale = (
            f"Won't fit in VRAM. Runs on CPU using ~{usable_gb} GB of RAM. "
            f"Fine for chat, slow for long generations."
        )

    return ModelOption(
        model_id=_OLLAMA_TAG[params_b],
        params_b=params_b,
        quant="Q4_K_M",
        estimated_vram_gb=vram_need,
        expected_tok_per_sec=tps,
        mode=mode,
        download_size_gb=_DOWNLOAD_SIZE_GB[params_b],
        rationale=rationale,
        drawback=None,
    )


# ─── Catalog (all options) ──────────────────────────────────────────────────

def _pick_recommended(options: list[ModelOption], hw: HardwareInfo) -> str:
    """Largest fully-fitting model, or 7B with offload if the user has plenty of RAM, or 1.5B as last resort."""
    full_gpu = [o for o in options if o.mode == "gpu"]
    if full_gpu:
        return max(full_gpu, key=lambda o: o.params_b).model_id

    # No model fits fully — prefer 7B if RAM is generous, else smallest
    if hw.ram_gb >= 12:
        seven = next((o for o in options if o.params_b == 7.0), None)
        if seven:
            return seven.model_id
    return options[0].model_id  # smallest (1.5B)


def build_catalog(hw: HardwareInfo) -> dict:
    """Return everything the model-picker UI needs in one round-trip.

    Drawback chips are assigned *relative to the recommended option*, so the
    UI can honestly say "smaller — may struggle with complex code" for a
    sub-recommended pick or "slower — ~2 tok/s vs ~5 tok/s" for a larger one.
    The recommended option itself never carries a drawback.
    """
    options = [stats_for(p, hw) for p in _ALL_PARAMS]
    recommended_id = _pick_recommended(options, hw)
    rec = next(o for o in options if o.model_id == recommended_id)

    for o in options:
        if o.model_id == recommended_id:
            o.drawback = None
            continue
        if o.params_b < rec.params_b:
            o.drawback = "Smaller model — may struggle with complex multi-file work"
        elif o.expected_tok_per_sec < rec.expected_tok_per_sec:
            o.drawback = (
                f"Slower on your hardware — ~{o.expected_tok_per_sec} tok/s vs ~{rec.expected_tok_per_sec} for recommended"
            )
        elif o.mode != rec.mode and o.mode != "gpu":
            o.drawback = f"{o.mode.replace('-', ' ').title()} mode — may be unstable"
        else:
            o.drawback = "Heavier download for marginal quality gain on your hardware"

    return {
        "hardware": _hw_summary(hw),
        "recommended_id": recommended_id,
        "options": [asdict(o) for o in options],
    }


def _hw_summary(hw: HardwareInfo) -> dict:
    g = hw.primary_gpu()
    return {
        "os_name": hw.os_name,
        "cpu": hw.cpu,
        "ram_gb": hw.ram_gb,
        "primary_gpu": {
            "name": g.name, "vendor": g.vendor, "vram_gb": g.vram_gb, "is_discrete": g.is_discrete,
        } if g else None,
    }


# ─── Backward-compat single-pick API ────────────────────────────────────────

def recommend_model(hw: HardwareInfo) -> ModelRecommendation:
    """Legacy single-pick result — kept because the launch step's smoke test
    still calls /wizard/recommend. New flows should use `build_catalog`."""
    cat = build_catalog(hw)
    chosen = next(o for o in cat["options"] if o["model_id"] == cat["recommended_id"])
    others = [o["model_id"] for o in cat["options"] if o["model_id"] != cat["recommended_id"]]
    return ModelRecommendation(
        model_id=chosen["model_id"],
        params_b=chosen["params_b"],
        quant=chosen["quant"],
        estimated_vram_gb=chosen["estimated_vram_gb"],
        expected_tok_per_sec=chosen["expected_tok_per_sec"],
        mode=chosen["mode"],
        rationale=chosen["rationale"],
        alternatives=others,
    )


if __name__ == "__main__":
    import json
    print(json.dumps(build_catalog(probe()), indent=2))
