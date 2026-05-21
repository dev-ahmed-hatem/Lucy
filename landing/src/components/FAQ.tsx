import { Reveal } from './Reveal';
import { SectionHeader } from './FeatureGrid';

const items = [
  {
    q: 'Is Lucy really free?',
    a: 'Yes — MIT-licensed, no account, no paywall. The local LLM runs on your hardware. Power mode uses free-tier APIs (Groq, Gemini, OpenRouter, Cerebras, Mistral) so you never pay a cent unless you opt into a paid tier yourself.',
  },
  {
    q: 'What hardware do I need?',
    a: '8 GB RAM and any modern CPU runs the 1.5B model usable-but-slow. For the 7B sweet spot, an Nvidia GPU with ≥6 GB VRAM is ideal. The wizard probes your machine and picks the largest variant that will fit.',
  },
  {
    q: 'Does Lucy send my code anywhere?',
    a: 'Not by default. Local mode is fully offline after install. Power mode only ships the specific prompt you choose to send, to the provider you authorize, using your own free API key.',
  },
  {
    q: 'Is it safe to let her run shell commands?',
    a: 'Confirmation mode is ON by default — Lucy shows you every command before it runs, the same UX as Claude Code. Each session also gets an isolated workspace folder. Power users can flip on an optional Docker sandbox.',
  },
  {
    q: 'What about macOS and Linux?',
    a: 'The architecture is cross-platform (Electron + Python sidecar + Ollama all run on all three). Windows is the first packaged build; .dmg and .AppImage are the next milestone.',
  },
  {
    q: 'How does Lucy compare to Claude Code or Cursor?',
    a: 'Lucy is built on a fork of OpenHands, the same open agent loop that powers many production tools — so her capabilities overlap heavily. The differences: she runs a local LLM by default, ships as a desktop app, is MIT-licensed, and costs nothing.',
  },
];

export function FAQ() {
  return (
    <section id="faq" className="container-page section-pad">
      <Reveal>
        <SectionHeader eyebrow="FAQ" title="Questions, answered." />
      </Reveal>

      <div className="mx-auto mt-12 max-w-3xl space-y-3">
        {items.map((it, i) => (
          <Reveal key={it.q} delay={i * 40}>
            <details className="glass group p-5 transition-colors hover:border-white/[0.12]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
                <span className="text-[15px] font-medium text-zinc-100">{it.q}</span>
                <svg
                  viewBox="0 0 24 24"
                  className="faq-chev h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200"
                  aria-hidden
                >
                  <path
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m6 9 6 6 6-6"
                  />
                </svg>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400">{it.a}</p>
            </details>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
