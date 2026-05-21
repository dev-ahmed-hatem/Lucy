import { Reveal } from './Reveal';
import { SectionHeader } from './FeatureGrid';

type Cell = boolean | string;
const cols = ['Lucy', 'Claude Code', 'Cursor', 'Continue.dev'] as const;
const rows: { label: string; cells: Cell[] }[] = [
  { label: 'Runs a local LLM by default', cells: [true, false, false, true] },
  { label: 'Free, no subscription', cells: [true, false, false, true] },
  { label: 'Open source (MIT)', cells: [true, false, false, true] },
  { label: 'Reads & edits whole repos', cells: [true, true, true, 'limited'] },
  { label: 'Runs shell commands with approval', cells: [true, true, false, false] },
  { label: 'Cross-platform desktop installer', cells: [true, 'CLI only', true, 'IDE plugin'] },
];

export function ComparisonTable() {
  return (
    <section className="container-page section-pad">
      <Reveal>
        <SectionHeader
          eyebrow="How she compares"
          title="The free, local one."
          sub="Lucy is not trying to replace your IDE — she's trying to give you Claude-Code-class agentic coding without a $20/month bill or sending your repo to a third party."
        />
      </Reveal>

      <Reveal delay={80}>
        <div className="mt-12 overflow-hidden">
          <div className="glass overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  <th className="px-5 py-4 text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-500">
                    Capability
                  </th>
                  {cols.map((c) => (
                    <th
                      key={c}
                      className={`px-5 py-4 text-[11px] font-medium uppercase tracking-[0.2em] ${
                        c === 'Lucy' ? 'text-brand-400' : 'text-zinc-500'
                      }`}
                    >
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, idx) => (
                  <tr
                    key={r.label}
                    className={idx % 2 === 1 ? 'bg-white/[0.015]' : ''}
                  >
                    <td className="px-5 py-3.5 text-zinc-300">{r.label}</td>
                    {r.cells.map((cell, i) => (
                      <td
                        key={i}
                        className={`px-5 py-3.5 ${
                          cols[i] === 'Lucy' ? 'bg-gradient-brand-soft/40' : ''
                        }`}
                      >
                        <CellMark value={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function CellMark({ value }: { value: Cell }) {
  if (value === true) {
    return (
      <span className="inline-flex items-center gap-1.5 text-emerald-300">
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="m5 12 5 5 9-10"
          />
        </svg>
        <span className="sr-only">yes</span>
      </span>
    );
  }
  if (value === false) {
    return (
      <span className="inline-flex items-center gap-1.5 text-zinc-600">
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M6 6l12 12M18 6 6 18"
          />
        </svg>
        <span className="sr-only">no</span>
      </span>
    );
  }
  return (
    <span className="rounded-full border border-amber-300/30 bg-amber-400/[0.08] px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-[0.16em] text-amber-300">
      {value}
    </span>
  );
}
