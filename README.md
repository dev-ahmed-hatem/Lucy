# Lucy — local-first desktop AI coding agent

Lucy is a free desktop application that does what Claude Code does: she reads repos,
refactors codebases, designs architectures, writes tests, and pushes commits to GitHub —
driven by a local LLM (Qwen2.5-Coder via Ollama), with free-tier API providers as
optional **Power mode** fallbacks for harder tasks.

Lucy ships as a single installer (`Lucy Setup.exe`). The user double-clicks it, walks
through a 7-step onboarding wizard, and she's ready to work. No terminal commands, no
"go install X" prompts — the wizard handles everything.

> **Status:** scaffolding only. The Electron shell, FastAPI backend, and a 3-step
> wizard skeleton are in place. The remaining 4 wizard steps, the OpenHands fork, and
> the PyInstaller packaging are the next phases.
>
> The approved architecture plan lives at
> `~/.claude/plans/i-want-to-build-eventual-aho.md` (file name is historical). Read it
> before changing direction.

---

## Why two laptops

Lucy is **built** on one machine and **installed** on another:

- **Dev laptop** (this repo, `D:\Pro\agent` — Ryzen 5 PRO 4650U, integrated AMD GPU): writes code, type-checks, builds the installer. No discrete GPU, so local LLM testing here is CPU-only and slow.
- **Target laptop** (RTX 2070 Max-Q, 8 GB VRAM): receives the installer, runs the wizard, hosts the agent in real use. **All end-to-end validation happens here.**

The pipeline is: build `Lucy Setup.exe` on dev → copy it over → install on the 2070 → test.

---

## Repository layout

```
agent/
├── electron/            Electron main + preload (spawns Python sidecar, opens window)
├── renderer/            React + Vite + Tailwind UI (wizard + chat smoke test)
├── backend/             FastAPI sidecar (frozen via PyInstaller for distribution)
│   └── app/
│       ├── main.py      app entrypoint, CORS, route registration
│       ├── wizard/
│       │   ├── hardware.py     cross-platform GPU/CPU/RAM probe
│       │   ├── recommender.py  hardware → Qwen2.5-Coder variant + quant
│       │   └── dependencies.py status of Ollama / Git / gh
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

## Developing on the Ryzen laptop

```powershell
# 1. install Node deps (root + renderer)
npm install
npm --prefix renderer install

# 2. create + activate a Python venv for the backend
py -3.10 -m venv backend\.venv
backend\.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt

# 3. (optional, for local dev only) install Ollama and pull a small model
#    The packaged Lucy installs Ollama automatically — this is just for dev iteration.
#    https://ollama.com/download
ollama pull qwen2.5-coder:1.5b-instruct-q4_K_M
```

Then in three terminals (or one with `npm run dev` once `concurrently` is installed):

```powershell
# terminal 1 — backend
backend\.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --reload --port 8765 --app-dir backend

# terminal 2 — renderer
npm --prefix renderer run dev

# terminal 3 — electron
npm run dev:electron
```

The Electron window will open onto Lucy's wizard.

---

## Building the installer (on the dev laptop)

```powershell
# 1. freeze the backend into a single .exe so the target laptop doesn't need Python
backend\.venv\Scripts\Activate.ps1
pip install pyinstaller
pyinstaller --onefile --name lucy-backend --paths backend backend\app\main.py

# 2. build the renderer
npm --prefix renderer run build

# 3. package with electron-builder (produces release/Lucy Setup x.y.z.exe)
npm run build:electron
```

Final installer size: ~110 MB. On first launch on the target machine, Lucy downloads
Ollama (~70 MB) + the Qwen2.5-Coder model (~4.8 GB at 7B-Q4).

---

## Installing on the target laptop (RTX 2070 Max-Q)

1. Copy `release/Lucy Setup x.y.z.exe` to the 2070 laptop.
2. Double-click. Click through NSIS prompts.
3. Lucy launches. The wizard runs automatically:

   | Step | What Lucy does                                          | User action |
   |------|---------------------------------------------------------|-------------|
   | 1    | Detects CPU, RAM, GPU, VRAM                             | Click Next  |
   | 2    | Downloads + silent-installs Ollama                      | Wait        |
   | 3    | Pulls the recommended Qwen2.5-Coder variant             | Wait (~10 min on first run) |
   | 4    | Installs `gh` CLI via winget (optional)                 | Skip or Install |
   | 5    | GitHub auth via device code (optional)                  | Skip or Sign in |
   | 6    | Free API keys (optional Power mode)                     | Skip or paste keys |
   | 7    | Smoke test: Lucy says "READY"                           | Click Launch |

4. After the wizard, Lucy's main UI opens. You can chat, point her at a repo, ask for refactors, etc.

> **Heads up:** Unsigned Windows installer → SmartScreen warning on first run.
> Click "More info → Run anyway." For wider distribution this would need an EV cert.

---

## What works today

- Hardware probe (Windows / macOS / Linux) — `backend/app/wizard/hardware.py`
- Model recommender (1.5B / 7B / 14B / 32B selection by VRAM) — `backend/app/wizard/recommender.py`
- Dependency status check — `backend/app/wizard/dependencies.py`
- LLM router with 6 providers (Ollama + 5 free-tier APIs) — `backend/app/llm/`
- Electron + React + Tailwind shell, 3-step wizard skeleton, chat smoke test

## What's next

- Wire `/wizard/install/ollama` (download + SHA-verify + silent-install Ollama)
- Wire `/wizard/model/pull` (proxy Ollama's streaming pull as SSE)
- Wire `/wizard/install/gh` (winget) and `/wizard/github/login` (device-code OAuth)
- Build the remaining 4 wizard pages in the renderer
- Fork OpenHands into `vendor/openhands/` and replace the placeholder `/chat` route with the real agent loop
- PyInstaller spec + `electron-builder` config for the NSIS installer

---

## Safety notes

Lucy runs the agent's shell commands directly on the user's machine via OpenHands'
`LocalRuntime` — there's no Docker sandbox by default. To make that safe:

- **Confirmation mode is ON by default.** Lucy asks before running any command. The
  user reviews each action and explicitly approves it. Same UX as Claude Code.
- **Per-session workspaces.** Lucy's working directory is
  `%APPDATA%\Lucy\workspaces\<session-uuid>\` so she can't accidentally touch unrelated
  files unless the user explicitly opens an existing repo.
- **Optional Docker sandbox.** Power users can flip a Settings toggle to require Docker
  for stronger isolation. Never required for normal use.

---

## License

MIT (matching OpenHands). When the OpenHands fork lands under `vendor/openhands/` it
will retain the upstream MIT header.
