"""Maps detected hardware to a recommended Qwen2.5-Coder variant + quantization.

Heuristics (from the approved plan):
- Q4_K_M is the default quant — best speed/quality trade-off in 2026.
- VRAM budget for a Q4 model: roughly params(B) / 2 GB. Add ~30% headroom for KV cache.
- Rule: usable_vram_gb >= (params_B / 2) * 1.3  → model fits comfortably.
- If no discrete GPU: treat 60% of system RAM as the inference budget (CPU mode is slow but works).
- Apple Silicon: use 70% of unified RAM as VRAM budget.

The recommender never recommends a model the machine cannot run at all — it falls back to the
smallest variant (1.5B) before suggesting "this machine is unsupported".
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal, Optional

from .hardware import HardwareInfo

Quant = Literal["Q4_K_M", "Q5_K_M", "Q8_0", "F16"]


@dataclass
class ModelRecommendation:
    model_id: str            # e.g. "qwen2.5-coder:7b-instruct"
    params_b: float          # 1.5, 7, 14, 32
    quant: Quant
    estimated_vram_gb: float
    expected_tok_per_sec: int  # rough estimate for the user
    mode: Literal["gpu", "cpu", "partial-offload"]
    rationale: str
    alternatives: list[str]  # other ollama tags the user can opt into


# Approximate VRAM use for Q4_K_M quantization, in GB
_VRAM_Q4 = {
    1.5: 1.2,
    7.0: 4.8,
    14.0: 9.5,
    32.0: 19.0,
}

# Throughput rough guesses for "modern consumer GPU" tier — clamped down for older cards in the rationale.
_TPS_GPU = {1.5: 90, 7.0: 35, 14.0: 18, 32.0: 8}
_TPS_CPU = {1.5: 12, 7.0: 5, 14.0: 2, 32.0: 1}

_OLLAMA_TAG = {
    1.5: "qwen2.5-coder:1.5b-instruct-q4_K_M",
    7.0:  "qwen2.5-coder:7b-instruct-q4_K_M",
    14.0: "qwen2.5-coder:14b-instruct-q4_K_M",
    32.0: "qwen2.5-coder:32b-instruct-q4_K_M",
}


def _budget_gb(hw: HardwareInfo) -> tuple[float, Literal["gpu", "cpu", "partial-offload"]]:
    """Return (usable_gb, mode). Mode 'partial-offload' means GPU+CPU split."""
    g = hw.primary_gpu()

    # Apple Silicon: unified memory — treat 70% of RAM as the GPU budget
    if g and g.vendor == "apple":
        return (round(hw.ram_gb * 0.70, 2), "gpu")

    # Discrete NVIDIA with known VRAM
    if g and g.is_discrete and g.vendor == "nvidia" and g.vram_gb:
        # 85% safety margin; OS + other apps eat the rest
        return (round(g.vram_gb * 0.85, 2), "gpu")

    # Discrete AMD with known VRAM — Ollama supports ROCm on some cards
    if g and g.is_discrete and g.vendor == "amd" and g.vram_gb:
        return (round(g.vram_gb * 0.80, 2), "gpu")

    # iGPU or unknown: CPU mode using system RAM
    return (round(hw.ram_gb * 0.60, 2), "cpu")


def recommend_model(hw: HardwareInfo) -> ModelRecommendation:
    usable_gb, mode = _budget_gb(hw)
    g = hw.primary_gpu()

    # Find the largest model whose Q4 estimate fits with 30% headroom
    candidates = sorted(_VRAM_Q4.items(), key=lambda kv: kv[0], reverse=True)
    chosen_params: Optional[float] = None
    for params_b, vram_need in candidates:
        if usable_gb >= vram_need * 1.30:
            chosen_params = params_b
            break

    # Partial offload path: 14B doesn't fit in VRAM, but RAM can backfill
    if chosen_params is None and mode == "gpu" and hw.ram_gb >= 12 and usable_gb >= _VRAM_Q4[7.0] * 1.3:
        chosen_params = 7.0
        rationale = (
            f"Detected {g.name} with ~{g.vram_gb} GB VRAM. 7B is the best fit that runs entirely on GPU. "
            f"14B would require CPU offload and run slowly."
        )
        return ModelRecommendation(
            model_id=_OLLAMA_TAG[7.0],
            params_b=7.0,
            quant="Q4_K_M",
            estimated_vram_gb=_VRAM_Q4[7.0],
            expected_tok_per_sec=_TPS_GPU[7.0],
            mode="gpu",
            rationale=rationale,
            alternatives=[_OLLAMA_TAG[1.5], _OLLAMA_TAG[14.0]],
        )

    if chosen_params is None:
        # Even 1.5B doesn't comfortably fit — recommend anyway with a warning
        chosen_params = 1.5

    tps_table = _TPS_GPU if mode == "gpu" else _TPS_CPU
    expected_tps = tps_table[chosen_params]

    # Tone down GPU throughput for older cards (Pascal / Turing mobile)
    if mode == "gpu" and g and g.vendor == "nvidia":
        name_l = g.name.lower()
        if any(t in name_l for t in ("1060", "1070", "1080", "1650", "1660", "max-q", "2060", "2070", "2080")):
            expected_tps = max(5, int(expected_tps * 0.6))

    # Build rationale
    if mode == "gpu" and g:
        rationale = (
            f"Detected {g.name} with ~{g.vram_gb if g.vram_gb else '?'} GB VRAM. "
            f"Picked Qwen2.5-Coder {chosen_params:g}B (Q4_K_M, ~{_VRAM_Q4[chosen_params]} GB) — "
            f"fits in VRAM with headroom for context."
        )
    elif mode == "cpu":
        rationale = (
            f"No usable discrete GPU detected. Falling back to CPU inference using ~{usable_gb} GB of RAM. "
            f"Expect roughly {expected_tps} tok/s — fine for chat, slow for long generations. "
            f"Consider enabling 'Power mode' (free API providers) for heavy tasks."
        )
    else:
        rationale = f"Picked Qwen2.5-Coder {chosen_params:g}B based on a {usable_gb} GB budget."

    alternatives = [tag for params, tag in _OLLAMA_TAG.items() if params != chosen_params]

    return ModelRecommendation(
        model_id=_OLLAMA_TAG[chosen_params],
        params_b=chosen_params,
        quant="Q4_K_M",
        estimated_vram_gb=_VRAM_Q4[chosen_params],
        expected_tok_per_sec=expected_tps,
        mode=mode,
        rationale=rationale,
        alternatives=alternatives,
    )


if __name__ == "__main__":
    import json
    from dataclasses import asdict
    from .hardware import probe

    rec = recommend_model(probe())
    print(json.dumps(asdict(rec), indent=2))
