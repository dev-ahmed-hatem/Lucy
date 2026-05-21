import { Reveal } from './Reveal';

const items = [
  { label: 'Local LLM via Ollama', hint: 'Qwen2.5-Coder' },
  { label: 'Free forever', hint: 'MIT license' },
  { label: 'Zero telemetry', hint: 'No tracking, ever' },
  { label: 'Works offline', hint: 'After first install' },
];

export function TrustStrip() {
  return (
    <section className="container-page py-10">
      <Reveal>
        <ul className="glass grid grid-cols-2 gap-px overflow-hidden border-white/[0.06] bg-white/[0.02] sm:grid-cols-4">
          {items.map((it) => (
            <li key={it.label} className="bg-ink-950/40 px-5 py-4">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-zinc-500">
                <span className="dot bg-accent-violet" />
                {it.hint}
              </div>
              <p className="mt-1 text-sm font-medium text-zinc-200">{it.label}</p>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
