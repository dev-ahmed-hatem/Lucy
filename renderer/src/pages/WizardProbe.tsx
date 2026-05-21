import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { StepHeader } from '../components/StepHeader';
import { ArrowRightIcon, AlertIcon } from '../icons';

type GPU = { name: string; vendor: string; vram_gb: number | null; is_discrete: boolean };
type Probe = {
  os_name: string;
  os_version: string;
  cpu: string;
  ram_gb: number;
  gpus: GPU[];
  primary_gpu: GPU | null;
};

export function WizardProbe() {
  const [data, setData] = useState<Probe | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api<Probe>('/wizard/probe').then(setData).catch((e) => setErr(String(e)));
  }, []);

  if (err) return <BackendError msg={err} />;
  if (!data) return <Loading label="Reading your hardware…" />;

  const stats: { label: string; value: string; note?: string }[] = [
    { label: 'Operating system', value: `${data.os_name} ${data.os_version}` },
    { label: 'Processor',        value: data.cpu },
    { label: 'Memory',           value: `${data.ram_gb} GB` },
    {
      label: 'Graphics',
      value: data.primary_gpu ? data.primary_gpu.name : 'No discrete GPU',
      note:  data.primary_gpu
        ? `${data.primary_gpu.vendor}${data.primary_gpu.is_discrete ? ' · discrete' : ' · integrated'}${data.primary_gpu.vram_gb ? ` · ${data.primary_gpu.vram_gb} GB VRAM` : ''}`
        : 'Lucy will run on the CPU — slower but works',
    },
  ];

  return (
    <div>
      <StepHeader
        step="01"
        title="Let's see what we're working with."
        subtitle="Lucy reads your machine's specs so she can pick a model that runs well — fast, not laggy."
      />

      <div className="glass p-1.5 animate-slide-up">
        <div className="rounded-xl bg-ink-900/40 divide-y divide-white/[0.05]">
          {stats.map((s) => (
            <div key={s.label} className="px-6 py-5 flex items-baseline justify-between gap-6">
              <div className="text-zinc-500 text-sm">{s.label}</div>
              <div className="text-right">
                <div className="font-medium text-zinc-100">{s.value}</div>
                {s.note && <div className="text-[12px] text-zinc-500 mt-0.5">{s.note}</div>}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-10 flex justify-end animate-slide-up">
        <Link to="/wizard/recommend" className="btn-primary">
          Pick a model
          <ArrowRightIcon size={16} />
        </Link>
      </div>
    </div>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 text-zinc-400 animate-fade-in">
      <span className="h-2 w-2 rounded-full bg-gradient-brand animate-pulse-soft" />
      <span>{label}</span>
    </div>
  );
}

export function BackendError({ msg }: { msg: string }) {
  // Distinguish a transport failure ("Failed to fetch") from a server-returned
  // error like 404/500 ("123 Some Status: ..."). They need different fixes.
  const is4xx5xx = /^\d{3}\s/.test(msg);
  const title = is4xx5xx ? "Lucy's backend returned an error" : "Can't reach Lucy's backend";
  const hint = is4xx5xx
    ? <>
        The sidecar is running but didn't recognise this request. If you just pulled new code, <strong>restart the backend terminal</strong> — uvicorn doesn't always reload newly-added route files.
      </>
    : <>
        The Python sidecar isn't answering on <code className="font-mono text-zinc-300">localhost:8765</code>. Start it with <code className="font-mono text-zinc-300">npm run dev:backend</code>.
      </>;

  return (
    <div className="glass p-6 max-w-xl border-rose-500/20 bg-rose-500/[0.04] animate-fade-in">
      <div className="flex items-start gap-3">
        <AlertIcon size={20} className="text-rose-300 mt-0.5 shrink-0" />
        <div>
          <div className="font-medium text-rose-100">{title}</div>
          <p className="text-sm text-zinc-400 mt-1">{hint}</p>
          <pre className="mt-3 text-[11px] text-zinc-500 whitespace-pre-wrap font-mono">{msg}</pre>
        </div>
      </div>
    </div>
  );
}
