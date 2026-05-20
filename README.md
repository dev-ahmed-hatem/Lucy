# AHO — local-first desktop AI coding agent

AHO is a free desktop application that behaves like Claude Code: an autonomous coding
agent that reads repos, refactors codebases, writes tests, and pushes commits to GitHub —
driven by a local LLM (Qwen2.5-Coder via Ollama), with free-tier API providers as
optional "Power mode" fallbacks.

> **Status:** scaffolding only. The Electron shell, FastAPI backend, and onboarding
> wizard are in place. The agent loop will come from a fork of
> [OpenHands](https://github.com/All-Hands-AI/OpenHands) in a later phase.

The approved architecture plan lives at
`~/.claude/plans/i-want-to-build-eventual-aho.md`. Read it before changing direction.

---

## Repository layout

```
agent/
├── electron/            Electron main process + preload (spawns Python sidecar)
├── renderer/            React + Vite + Tailwind UI (onboarding wizard, chat placeholder)
├── backend/             FastAPI sidecar
│   └── app/
│       ├── main.py      app entrypoint, CORS, route registration
│       ├── wizard/
│       │   ├── hardware.py     cross-platform GPU/CPU/RAM probe
│       │   ├── recommender.py  hardware → Qwen2.5-Coder variant + quant
│       │   └── dependencies.py Docker / Ollama / Git / gh checks
│       ├── llm/
│       │   ├── providers.py    Ollama + Groq + Gemini + OpenRouter + Cerebras + Mistral
│       │   └── router.py       unified OpenAI-compatible chat() / chat_stream()
│       └── routes/
│           ├── wizard.py       /wizard/probe, /wizard/deps, /wizard/recommend
│           └── chat.py         /chat, /providers
├── scripts/             helper scripts (placeholder)
├── docs/                design docs (placeholder)
├── package.json         Electron root
└── README.md
```

---

## Prerequisites

The wizard checks these at runtime, but if you want to develop right now:

| Tool          | Why                                            | Install                                                         |
|---------------|------------------------------------------------|-----------------------------------------------------------------|
| Node ≥ 20     | Electron + Vite                                | https://nodejs.org/                                             |
| Python ≥ 3.10 | FastAPI sidecar                                | https://www.python.org/downloads/                               |
| Git           | Agent reads/writes repos                       | https://git-scm.com/downloads                                   |
| Docker        | OpenHands sandbox (Phase 1+, not needed yet)   | https://www.docker.com/products/docker-desktop                  |
| Ollama        | Local LLM inference (needed for `/chat`)       | https://ollama.com/download                                     |
| `gh` CLI      | Recommended — agent uses it for PRs/issues     | https://cli.github.com/                                         |

---

## First-time setup

```powershell
# 1. install Node deps (root + renderer)
npm install
npm --prefix renderer install

# 2. create + activate a Python venv for the backend
py -3.10 -m venv backend\.venv
backend\.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt

# 3. pull a model (after Ollama is installed)
ollama pull qwen2.5-coder:7b-instruct-q4_K_M
```

---

## Run in dev mode

In three terminals (or one with `npm run dev` once `concurrently` is installed):

```powershell
# terminal 1 — backend
backend\.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --reload --port 8765 --app-dir backend

# terminal 2 — renderer
npm --prefix renderer run dev

# terminal 3 — electron
npm run dev:electron
```

The Electron window will open and walk you through the wizard.

---

## What works today

- ✅ Hardware probe (Windows / macOS / Linux)
- ✅ Dependency check
- ✅ Model recommender (1.5B / 7B / 14B / 32B selection based on VRAM)
- ✅ LLM router with 6 providers (Ollama + 5 free-tier APIs)
- ✅ Electron + React + Tailwind shell, 3-step wizard, chat smoke test

## What's next (Phase 1 — see plan)

- ⏳ Fork OpenHands into `vendor/openhands/`
- ⏳ Replace the placeholder `/chat` route with the OpenHands agent runtime
- ⏳ Wire the Electron renderer to mount the OpenHands React UI (rebranded)
- ⏳ Add `electron-builder` packaging targets
- ⏳ API-key settings page (stored via OS keychain)

---

## Phase 0 spike (before forking)

The plan recommends running upstream OpenHands first to validate that Qwen2.5-Coder + agent
loop quality is acceptable for your use case before investing in the wrapping work:

```powershell
# pull the OpenHands runtime image and start it (their official one-liner)
docker run -it --rm --pull=always `
  -e SANDBOX_RUNTIME_CONTAINER_IMAGE=docker.all-hands.dev/all-hands-ai/runtime:latest `
  -e LOG_ALL_EVENTS=true `
  -v /var/run/docker.sock:/var/run/docker.sock `
  -v ~/.openhands:/.openhands `
  -p 3000:3000 `
  --name openhands-app `
  docker.all-hands.dev/all-hands-ai/openhands:latest
```

Then open http://localhost:3000 and configure the LLM as:
- Model: `openai/qwen2.5-coder:7b-instruct-q4_K_M`
- Base URL: `http://host.docker.internal:11434/v1`
- API key: `ollama` (any non-empty string)

Try a real task — refactor a small repo, run tests, open a PR — and decide if 7B
quality is good enough for you, or if you need to lean on the free API providers.

---

## License

MIT (matching OpenHands). The OpenHands fork will be a separate repo with its own MIT
header preserved.
