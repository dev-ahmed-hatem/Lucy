import { Reveal } from './Reveal';
import { SectionHeader } from './FeatureGrid';

const providers = [
  { name: 'Ollama', sub: 'Local · default' },
  { name: 'Groq', sub: 'Llama 3 70B · free tier' },
  { name: 'Gemini', sub: '1.5 Flash · free tier' },
  { name: 'OpenRouter', sub: 'Mixed models · free tier' },
  { name: 'Cerebras', sub: 'Inference · free tier' },
  { name: 'Mistral', sub: 'Codestral · free tier' },
];

export function ProviderLattice() {
  return (
    <section id="providers" className="container-page section-pad">
      <Reveal>
        <SectionHeader
          eyebrow="Power mode"
          title="Bring your own free API key."
          sub="Lucy talks to six providers through one router. She defaults to your local model and only routes to a remote provider when you ask — and only to free tiers."
        />
      </Reveal>

      <Reveal delay={80}>
        <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {providers.map((p) => (
            <div
              key={p.name}
              className="glass glass-hover flex flex-col items-center justify-center px-3 py-6 text-center"
            >
              <div className="text-base font-semibold tracking-tight text-zinc-100">{p.name}</div>
              <div className="mt-1 font-mono text-[10.5px] uppercase tracking-[0.18em] text-zinc-500">
                {p.sub}
              </div>
            </div>
          ))}
        </div>
      </Reveal>
    </section>
  );
}
