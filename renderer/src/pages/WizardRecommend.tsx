import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { StepHeader } from '../components/StepHeader';
import { ArrowLeftIcon, ArrowRightIcon, CopyIcon, SparkleIcon } from '../icons';
import { Loading } from './WizardProbe';

type Rec = {
  model_id: string;
  params_b: number;
  quant: string;
  estimated_vram_gb: number;
  expected_tok_per_sec: number;
  mode: 'gpu' | 'cpu' | 'partial-offload';
  rationale: string;
  alternatives: string[];
};
type Resp = { hardware: unknown; recommendation: Rec };

export function WizardRecommend() {
  const [data, setData] = useState<Resp | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => { api<Resp>('/wizard/recommend').then(setData); }, []);
  if (!data) return <Loading label="Picking the right model…" />;
  const r = data.recommendation;

  const copy = async () => {
    await navigator.clipboard.writeText(`ollama pull ${r.model_id}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div>
      <StepHeader
        step="02"
        title="Lucy's recommended model."
        subtitle="Picked to balance speed and quality on your hardware. You can swap it later from settings."
      />

      {/* Hero recommendation card */}
      <div className="glass p-8 relative overflow-hidden animate-slide-up shadow-glow">
        {/* gradient flare */}
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-brand-500/20 blur-3xl pointer-events-none" />

        <div className="relative flex items-center gap-3 mb-5">
          <div className="h-9 w-9 rounded-xl bg-gradient-brand flex items-center justify-center text-white shadow-glow-sm">
            <SparkleIcon size={18} />
          </div>
          <span className="text-[11px] uppercase tracking-[0.22em] text-zinc-400">
            Recommended for you
          </span>
        </div>

        <div className="relative font-mono text-2xl text-zinc-100 break-all">
          {r.model_id}
        </div>

        <div className="relative grid grid-cols-2 md:grid-cols-4 gap-4 mt-7">
          <Stat label="Parameters"   value={`${r.params_b}B`} />
          <Stat label="Quantization" value={r.quant} />
          <Stat label="VRAM use"     value={`~${r.estimated_vram_gb} GB`} />
          <Stat label="Throughput"   value={`~${r.expected_tok_per_sec} tok/s`} />
        </div>

        <div className="relative mt-6 px-4 py-3 rounded-xl bg-black/30 border border-white/[0.05]">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-zinc-500 mb-1">
            <ModeBadge mode={r.mode} />
            Why
          </div>
          <p className="text-sm text-zinc-300 leading-relaxed">{r.rationale}</p>
        </div>

        <div className="relative mt-6 flex flex-wrap items-center gap-3">
          <button onClick={copy} className="btn-ghost">
            <CopyIcon size={14} />
            {copied ? 'Copied!' : 'Copy ollama pull command'}
          </button>
        </div>
      </div>

      {r.alternatives.length > 0 && (
        <details className="mt-6 group animate-slide-up">
          <summary className="cursor-pointer text-[12px] uppercase tracking-[0.2em] text-zinc-500 hover:text-zinc-300 transition-colors">
            View alternatives
          </summary>
          <ul className="mt-3 space-y-1.5">
            {r.alternatives.map((a) => (
              <li key={a} className="font-mono text-sm text-zinc-400 px-4 py-2 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                {a}
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="mt-10 flex justify-between items-center animate-slide-up">
        <Link to="/wizard/probe" className="btn-ghost">
          <ArrowLeftIcon size={14} /> Back
        </Link>
        <Link to="/wizard/install" className="btn-primary">
          Install inference engine <ArrowRightIcon size={16} />
        </Link>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-[0.18em] text-zinc-500">{label}</div>
      <div className="mt-1 text-zinc-100 font-medium">{value}</div>
    </div>
  );
}

function ModeBadge({ mode }: { mode: Rec['mode'] }) {
  const map = {
    gpu: { label: 'GPU', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/20' },
    cpu: { label: 'CPU', cls: 'bg-amber-500/15 text-amber-300 border-amber-400/20' },
    'partial-offload': { label: 'Partial offload', cls: 'bg-violet-500/15 text-violet-300 border-violet-400/20' },
  } as const;
  const m = map[mode];
  return (
    <span className={'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-mono uppercase tracking-wider ' + m.cls}>
      <span className="dot bg-current" /> {m.label}
    </span>
  );
}
