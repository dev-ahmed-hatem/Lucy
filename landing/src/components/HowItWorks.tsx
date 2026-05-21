import { Reveal } from './Reveal';
import { SectionHeader } from './FeatureGrid';

const steps = [
  {
    n: '01',
    title: 'Download the installer',
    body:
      'Grab Lucy Setup.exe (~110 MB) for Windows. Native macOS and Linux builds land in the next milestone.',
  },
  {
    n: '02',
    title: 'Run the 7-step wizard',
    body:
      'She probes your hardware, installs Ollama, pulls the right Qwen2.5-Coder, and optionally signs you into GitHub.',
  },
  {
    n: '03',
    title: 'Point her at a repo',
    body:
      'Open any folder and start chatting. Lucy reads, plans, edits, runs tests, and waits for your approval on shell commands.',
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="container-page section-pad">
      <Reveal>
        <SectionHeader
          eyebrow="How it works"
          title="From zero to coding agent in under ten minutes."
        />
      </Reveal>

      <div className="mt-14 grid gap-5 md:grid-cols-3">
        {steps.map((s, i) => (
          <Reveal key={s.n} delay={i * 70}>
            <div className="glass relative h-full overflow-hidden p-7">
              <div className="absolute right-6 top-5 font-mono text-[44px] font-semibold leading-none text-white/[0.05]">
                {s.n}
              </div>
              <div className="inline-flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.22em] text-brand-400">
                <span className="dot bg-accent-fuchsia" />
                step {s.n}
              </div>
              <h3 className="mt-3 text-lg font-semibold text-zinc-100">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{s.body}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
