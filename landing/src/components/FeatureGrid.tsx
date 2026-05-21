import { Reveal } from './Reveal';

const features = [
  {
    title: 'Local Qwen2.5-Coder',
    body:
      'Lucy runs the 1.5B / 7B / 14B / 32B Qwen2.5-Coder variants through Ollama. The wizard picks the right size for your GPU on first launch — nothing leaves your machine.',
    bullets: ['Ollama auto-install', 'GPU-aware model picker', 'Works fully offline'],
    icon: 'cpu',
  },
  {
    title: 'Power mode, free APIs',
    body:
      'For tasks the local model strains on, plug in a free-tier key from Groq, Gemini, OpenRouter, Cerebras, or Mistral. Lucy routes hard prompts to the fastest provider — without ever charging you.',
    bullets: ['5 free-tier providers', 'Unified router', 'Zero subscription cost'],
    icon: 'bolt',
  },
  {
    title: '7-step install wizard',
    body:
      'Double-click the installer, click through seven friendly steps, and Lucy is ready to read repos. No terminal, no "first install Python," no dotfiles to edit.',
    bullets: ['Hardware probe', 'Silent Ollama install', 'GitHub device-code auth'],
    icon: 'wand',
  },
];

const ICONS: Record<string, JSX.Element> = {
  cpu: (
    <svg viewBox="0 0 24 24" className="h-5 w-5">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M7 7h10v10H7zM4 9v6m0-3h3m13-3v6m0-3h-3M9 4v3m3-3v3m3-3v3M9 17v3m3-3v3m3-3v3"
      />
    </svg>
  ),
  bolt: (
    <svg viewBox="0 0 24 24" className="h-5 w-5">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m13 3-9 12h7l-1 6 9-12h-7z"
      />
    </svg>
  ),
  wand: (
    <svg viewBox="0 0 24 24" className="h-5 w-5">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m4 20 12-12m2-2 2 2m-9-3 1 2 2 1-2 1-1 2-1-2-2-1 2-1zm10 6 .5 1.2L21 13l-1.5.8L19 15l-.5-1.2L17 13l1.5-.8z"
      />
    </svg>
  ),
};

export function FeatureGrid() {
  return (
    <section id="features" className="container-page section-pad">
      <Reveal>
        <SectionHeader
          eyebrow="What Lucy gives you"
          title="A real coding agent — running on your laptop."
          sub="Lucy is OpenHands wrapped in a friendly desktop shell, talking to a local LLM by default and falling back to free APIs only when she needs more horsepower."
        />
      </Reveal>

      <div className="mt-14 grid gap-5 md:grid-cols-3">
        {features.map((f, i) => (
          <Reveal key={f.title} delay={i * 80}>
            <div className="glass glass-hover h-full p-6">
              <div className="mb-5 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-brand-soft text-brand-400">
                {ICONS[f.icon]}
              </div>
              <h3 className="text-lg font-semibold text-zinc-100">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{f.body}</p>
              <ul className="mt-5 space-y-1.5">
                {f.bullets.map((b) => (
                  <li key={b} className="flex items-center gap-2 text-[13px] text-zinc-300">
                    <span className="dot bg-accent-fuchsia" />
                    {b}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  sub,
}: {
  eyebrow?: string;
  title: string;
  sub?: string;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      {eyebrow ? (
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.02] px-3 py-1 text-[10.5px] uppercase tracking-[0.22em] text-zinc-400">
          <span className="dot bg-accent-violet" />
          {eyebrow}
        </div>
      ) : null}
      <h2 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
        <span className="gradient-text">{title}</span>
      </h2>
      {sub ? <p className="mt-4 text-zinc-400">{sub}</p> : null}
    </div>
  );
}
