import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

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

  if (err) return <Err msg={err} />;
  if (!data) return <p className="text-slate-400">Detecting hardware…</p>;

  return (
    <div className="max-w-2xl">
      <h2 className="text-2xl font-semibold mb-2">Step 1 · Hardware</h2>
      <p className="text-slate-400 mb-6">We'll use this to pick a model that runs well on your machine.</p>

      <dl className="grid grid-cols-[10rem_1fr] gap-y-2 text-sm">
        <dt className="text-slate-500">OS</dt>
        <dd>{data.os_name} {data.os_version}</dd>
        <dt className="text-slate-500">CPU</dt>
        <dd>{data.cpu}</dd>
        <dt className="text-slate-500">RAM</dt>
        <dd>{data.ram_gb} GB</dd>
        <dt className="text-slate-500">Primary GPU</dt>
        <dd>
          {data.primary_gpu
            ? `${data.primary_gpu.name} (${data.primary_gpu.vendor}, ${data.primary_gpu.is_discrete ? 'discrete' : 'integrated'}${data.primary_gpu.vram_gb ? `, ${data.primary_gpu.vram_gb} GB VRAM` : ''})`
            : 'none detected — will use CPU inference'}
        </dd>
      </dl>

      <div className="mt-8 flex justify-end">
        <Link to="/wizard/deps" className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded">
          Next: check dependencies →
        </Link>
      </div>
    </div>
  );
}

function Err({ msg }: { msg: string }) {
  return (
    <div className="text-red-400">
      <p className="font-medium">Couldn't reach the backend.</p>
      <pre className="mt-2 text-xs whitespace-pre-wrap">{msg}</pre>
      <p className="mt-2 text-slate-500 text-sm">Is the Python sidecar running? Try: <code>npm run dev:backend</code></p>
    </div>
  );
}
