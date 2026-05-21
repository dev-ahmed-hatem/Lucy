"""LLM provider registry — every backend exposes an OpenAI-compatible /chat/completions endpoint.

Free tiers as of 2026 (verify rate limits in each dashboard before relying on one):
- Ollama          → local, no key, no limit
- Groq            → free tier, very fast, ~30 req/min
- Google Gemini   → free tier on gemini-2.0-flash, 1500 req/day
- OpenRouter      → free tier on :free-tagged models, rate limits vary by model
- Cerebras        → free tier on llama models, very high tok/s
- Mistral         → free tier on codestral / mistral-small

This module is intentionally a thin registry: each provider is a `ProviderConfig` describing
the base URL, default model id, and an env var that holds the API key. The actual HTTP call
is done by `router.chat()` using a single OpenAI-compatible request shape.

Paid providers (OpenAI, Anthropic, etc.) are NOT registered by default. The user can add
them via the settings UI if they want — but free-only is the default to honor the project's
'completely free' constraint.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Optional


@dataclass(frozen=True)
class ProviderConfig:
    id: str                     # short slug used in config & UI
    display_name: str
    base_url: str               # OpenAI-compatible endpoint root (no trailing /chat/completions)
    api_key_env: Optional[str]  # env var that holds the key; None for local/no-key
    default_model: str
    free_models: tuple[str, ...] = field(default_factory=tuple)
    notes: str = ""
    requires_key: bool = True


PROVIDERS: dict[str, ProviderConfig] = {
    "ollama": ProviderConfig(
        id="ollama",
        display_name="Ollama (local)",
        base_url="http://localhost:11434/v1",
        api_key_env=None,
        default_model="qwen2.5-coder:7b-instruct-q4_K_M",
        free_models=(
            "qwen2.5-coder:1.5b-instruct-q4_K_M",
            "qwen2.5-coder:7b-instruct-q4_K_M",
            "qwen2.5-coder:14b-instruct-q4_K_M",
            "qwen2.5-coder:32b-instruct-q4_K_M",
        ),
        notes="Runs entirely on this machine. No internet required after model is pulled.",
        requires_key=False,
    ),
    "groq": ProviderConfig(
        id="groq",
        display_name="Groq",
        base_url="https://api.groq.com/openai/v1",
        api_key_env="GROQ_API_KEY",
        # NOTE: Groq's catalog turns over — qwen-2.5-coder-32b was decommissioned
        # in early 2026. If Lucy starts returning `model_decommissioned` 400s,
        # check the live list at https://console.groq.com/docs/models and update
        # here. The default below is intentionally the most stable long-running
        # model on Groq's free tier.
        default_model="llama-3.3-70b-versatile",
        # Verified live on Groq's /v1/models as of 2026-05-21. The Settings page's
        # "Provider availability" section live-checks this any time the user opens it.
        free_models=(
            "llama-3.3-70b-versatile",
            "llama-3.1-8b-instant",
            "qwen/qwen3-32b",
            "openai/gpt-oss-120b",
            "openai/gpt-oss-20b",
            "meta-llama/llama-4-scout-17b-16e-instruct",
        ),
        notes="Free tier. Extremely fast (200+ tok/s). Rate-limited per minute and per day. "
              "Models change — confirm availability at console.groq.com/docs/models.",
    ),
    "gemini": ProviderConfig(
        id="gemini",
        display_name="Google Gemini",
        base_url="https://generativelanguage.googleapis.com/v1beta/openai",
        api_key_env="GEMINI_API_KEY",
        default_model="gemini-2.0-flash",
        free_models=("gemini-2.0-flash", "gemini-2.0-flash-lite"),
        notes="Free tier: 1500 req/day on Flash. Very large context window.",
    ),
    "openrouter": ProviderConfig(
        id="openrouter",
        display_name="OpenRouter",
        base_url="https://openrouter.ai/api/v1",
        api_key_env="OPENROUTER_API_KEY",
        default_model="deepseek/deepseek-chat:free",
        free_models=(
            "deepseek/deepseek-chat:free",
            "meta-llama/llama-3.3-70b-instruct:free",
            "qwen/qwen-2.5-coder-32b-instruct:free",
        ),
        notes="Aggregator. Free models change over time — check :free tag on openrouter.ai.",
    ),
    "cerebras": ProviderConfig(
        id="cerebras",
        display_name="Cerebras",
        base_url="https://api.cerebras.ai/v1",
        api_key_env="CEREBRAS_API_KEY",
        default_model="llama-3.3-70b",
        free_models=("llama-3.3-70b", "llama-3.1-8b"),
        notes="Free tier on llama models. Industry-leading tok/s.",
    ),
    "mistral": ProviderConfig(
        id="mistral",
        display_name="Mistral",
        base_url="https://api.mistral.ai/v1",
        api_key_env="MISTRAL_API_KEY",
        default_model="codestral-latest",
        free_models=("codestral-latest", "mistral-small-latest"),
        notes="Free tier on codestral and small models.",
    ),
}


def list_providers() -> list[dict]:
    """JSON-serializable list for the settings UI."""
    return [
        {
            "id": p.id,
            "display_name": p.display_name,
            "default_model": p.default_model,
            "free_models": list(p.free_models),
            "requires_key": p.requires_key,
            "api_key_env": p.api_key_env,
            "notes": p.notes,
        }
        for p in PROVIDERS.values()
    ]
