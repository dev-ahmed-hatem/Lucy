import { Reveal } from './Reveal';
import { SectionHeader } from './FeatureGrid';

type Block = {
  eyebrow: string;
  title: string;
  body: string;
  bullets: string[];
  /** Image rendered on the visual side. Falls back to a built-in mockup if missing. */
  image?: { src: string; alt: string };
  /** Built-in mockup variant for when no real screenshot is dropped in yet. */
  variant: 'wizard' | 'diff' | 'review';
};

const blocks: Block[] = [
  {
    eyebrow: 'Onboarding',
    title: 'A wizard that does the boring parts.',
    body:
      'On first launch Lucy detects your CPU, RAM, GPU and VRAM, silently installs Ollama, pulls the right Qwen2.5-Coder for your hardware, and offers to wire up your GitHub account via device-code OAuth — all in seven steps.',
    bullets: [
      'Cross-platform hardware probe',
      'Silent Ollama install (~70 MB)',
      'Model picker: 1.5B / 7B / 14B / 32B',
    ],
    image: { src: '/screenshots/wizard-recommend.png', alt: 'Lucy wizard recommending a model' },
    variant: 'wizard',
  },
  {
    eyebrow: 'In the loop',
    title: 'Chat with your codebase — she reads it first.',
    body:
      'Open any repository and ask Lucy to refactor, add tests, or design a migration. She walks the tree, drafts a plan, edits files, and shows you diffs. Built on OpenHands, so the agent loop is battle-tested.',
    bullets: ['Full repo reads', 'Multi-file edits with diff preview', 'Test runners + git integration'],
    image: { src: '/screenshots/chat-refactor.png', alt: 'Lucy chatting about a refactor' },
    variant: 'diff',
  },
  {
    eyebrow: 'Safety',
    title: 'You approve every shell command.',
    body:
      'Lucy is local — there is no Docker sandbox by default. Instead, confirmation mode is ON and she shows you each command before it runs. Per-session workspaces keep her isolated from the rest of your filesystem.',
    bullets: ['Per-command approval', 'Per-session workspaces', 'Optional Docker sandbox toggle'],
    image: { src: '/screenshots/chat-diff.png', alt: 'Lucy asking for shell command approval' },
    variant: 'review',
  },
];

export function Showcase() {
  return (
    <section className="container-page section-pad">
      <Reveal>
        <SectionHeader
          eyebrow="See her work"
          title="Friendly install, serious agent loop."
          sub="What Lucy looks like, from the wizard's first screen to a fully-staged commit."
        />
      </Reveal>

      <div className="mt-16 space-y-20">
        {blocks.map((b, i) => (
          <Reveal key={b.title} delay={i * 60}>
            <div
              className={`grid items-center gap-10 lg:grid-cols-2 lg:gap-16 ${
                i % 2 === 1 ? 'lg:[&>*:first-child]:order-2' : ''
              }`}
            >
              <div>
                <div className="mb-3 text-[10.5px] font-medium uppercase tracking-[0.22em] text-brand-400">
                  {b.eyebrow}
                </div>
                <h3 className="text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
                  <span className="gradient-text">{b.title}</span>
                </h3>
                <p className="mt-4 text-zinc-400">{b.body}</p>
                <ul className="mt-6 space-y-2">
                  {b.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-center gap-2.5 text-sm text-zinc-300">
                      <CheckDot />
                      {bullet}
                    </li>
                  ))}
                </ul>
              </div>

              <ShowcaseVisual block={b} />
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function CheckDot() {
  return (
    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-gradient-brand-soft text-brand-400">
      <svg viewBox="0 0 24 24" className="h-3 w-3" aria-hidden>
        <path fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" d="m5 12 5 5 9-10" />
      </svg>
    </span>
  );
}

function ShowcaseVisual({ block }: { block: Block }) {
  return (
    <div className="glass relative overflow-hidden p-3 shadow-glow">
      <div
        className="aspect-[16/10] overflow-hidden rounded-xl bg-ink-900"
        aria-label={block.image?.alt}
      >
        <Mockup variant={block.variant} />
      </div>
    </div>
  );
}

function Mockup({ variant }: { variant: Block['variant'] }) {
  if (variant === 'wizard') {
    return (
      <div className="h-full w-full p-5">
        <div className="mb-3 flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.22em] text-zinc-500">
          <span className="dot bg-accent-violet" />
          step 3 of 7 · pick a model
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {[
            { name: 'qwen2.5-coder:1.5b', tag: 'cpu', vram: '1.4 GB' },
            { name: 'qwen2.5-coder:7b', tag: 'recommended', vram: '4.8 GB' },
            { name: 'qwen2.5-coder:14b', tag: '14B-q4', vram: '8.4 GB' },
            { name: 'qwen2.5-coder:32b', tag: '32B-q4', vram: '19 GB' },
          ].map((m, idx) => (
            <div
              key={m.name}
              className={`rounded-xl border px-3 py-2.5 ${
                idx === 1
                  ? 'border-brand-400/40 bg-gradient-brand-soft shadow-glow-sm'
                  : 'border-white/[0.08] bg-white/[0.02]'
              }`}
            >
              <div className="font-mono text-[12px] text-zinc-100">{m.name}</div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-500">
                <span className="uppercase tracking-[0.18em]">{m.tag}</span>
                <span className="font-mono">{m.vram}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'diff') {
    return (
      <div className="h-full w-full p-5">
        <div className="mb-3 flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.22em] text-zinc-500">
          <span className="dot bg-emerald-400" />
          edit · backend/app/auth.py
        </div>
        <pre className="overflow-hidden rounded-xl border border-white/[0.06] bg-ink-950/60 p-3 font-mono text-[11.5px] leading-relaxed">
{`  from .session import sign_session
- def issue_token(user):
-     return sign_legacy(user.id)
+ def issue_token(user):
+     return sign_session({"uid": user.id, "v": 2})
+
+ def verify_token(tok):
+     return verify_session(tok, max_age=86400)`}
          <span className="block text-emerald-300/80">{/* tail */}</span>
        </pre>
        <div className="mt-3 flex items-center gap-2 text-[12px] text-zinc-400">
          <span className="dot bg-emerald-400" />
          pytest 8/8 passed
          <span className="ml-auto font-mono text-[11px] text-zinc-500">+5 −2</span>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full p-5">
      <div className="mb-3 flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.22em] text-zinc-500">
        <span className="dot bg-amber-400 animate-pulse-soft" />
        review · shell command
      </div>
      <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.06] p-3">
        <div className="font-mono text-[11.5px] text-amber-200">$ git push origin feature/auth-v2</div>
        <p className="mt-2 text-[12.5px] text-zinc-300">
          Lucy wants to push <span className="font-mono text-brand-400">feature/auth-v2</span> to
          origin. Approve?
        </p>
        <div className="mt-3 flex gap-2">
          <span className="rounded-lg bg-gradient-brand px-3 py-1 text-[11.5px] font-medium text-white">
            Approve
          </span>
          <span className="rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-1 text-[11.5px] text-zinc-300">
            Skip
          </span>
        </div>
      </div>
    </div>
  );
}
