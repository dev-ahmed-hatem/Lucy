import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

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
  useEffect(() => { api<Resp>('/wizard/recommend').then(setData); }, []);
  if (!data) return <p className="text-slate-400">Picking a model…</p>;
  const r = data.recommendation;

  return (
    <div className="max-w-2xl">
      <h2 className="text-2xl font-semibold mb-2">Step 3 · Model</h2>
      <p className="text-slate-400 mb-6">Recommended for your machine. You can change this later in settings.</p>

      <div className="border border-slate-800 rounded p-5 bg-slate-900/50">
        <div className="text-emerald-300 text-sm uppercase tracking-wide">Recommended</div>
        <div className="mt-1 text-xl font-mono">{r.model_id}</div>
        <dl className="mt-4 grid grid-cols-[10rem_1fr] gap-y-2 text-sm">
          <dt className="text-slate-500">Parameters</dt><dd>{r.params_b}B</dd>
          <dt className="text-slate-500">Quantization</dt><dd>{r.quant}</dd>
          <dt className="text-slate-500">VRAM use</dt><dd>~{r.estimated_vram_gb} GB</dd>
          <dt className="text-slate-500">Throughput</dt><dd>~{r.expected_tok_per_sec} tok/s</dd>
          <dt className="text-slate-500">Mode</dt><dd>{r.mode}</dd>
        </dl>
        <p className="mt-4 text-sm text-slate-400">{r.rationale}</p>
      </div>

      {r.alternatives.length > 0 && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-slate-400 hover:text-slate-100">Alternatives</summary>
          <ul className="mt-2 space-y-1 font-mono text-slate-300">
            {r.alternatives.map((a) => <li key={a}>{a}</li>)}
          </ul>
        </details>
      )}

      <div className="mt-8 flex justify-between items-center">
        <button
          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded"
          onClick={() => navigator.clipboard.writeText(`ollama pull ${r.model_id}`)}
        >
          Copy <code className="ml-1">ollama pull</code> command
        </button>
        <Link to="/chat" className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded">
          Done — try chat →
        </Link>
      </div>
    </div>
  );
}
