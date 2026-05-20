import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

type Dep = {
  name: string;
  installed: boolean;
  version: string | null;
  severity: 'required' | 'recommended' | 'optional';
  purpose: string;
  install_url: string;
  install_cmd: string | null;
};
type DepsResp = { deps: Dep[]; blockers: Dep[]; ready: boolean };

export function WizardDeps() {
  const [data, setData] = useState<DepsResp | null>(null);
  const refresh = () => api<DepsResp>('/wizard/deps').then(setData);

  useEffect(() => { refresh(); }, []);
  if (!data) return <p className="text-slate-400">Checking dependencies…</p>;

  return (
    <div className="max-w-3xl">
      <h2 className="text-2xl font-semibold mb-2">Step 2 · Dependencies</h2>
      <p className="text-slate-400 mb-6">Required tools must be installed before the agent can run.</p>

      <ul className="space-y-3">
        {data.deps.map((d) => (
          <li key={d.name} className="border border-slate-800 rounded p-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-medium">{d.name}</span>
                <span className={'ml-3 text-xs px-2 py-0.5 rounded ' +
                  (d.installed ? 'bg-emerald-900 text-emerald-300' : d.severity === 'required' ? 'bg-red-900 text-red-300' : 'bg-amber-900 text-amber-300')}>
                  {d.installed ? `✓ ${d.version ?? 'installed'}` : `missing (${d.severity})`}
                </span>
              </div>
              {!d.installed && (
                <a href={d.install_url} target="_blank" rel="noreferrer" className="text-sky-400 hover:text-sky-300 text-sm">
                  Install →
                </a>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-400">{d.purpose}</p>
            {!d.installed && d.install_cmd && (
              <pre className="mt-2 text-xs bg-slate-900 border border-slate-800 rounded p-2 overflow-x-auto">{d.install_cmd}</pre>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-8 flex justify-between items-center">
        <button onClick={refresh} className="text-sm text-slate-400 hover:text-slate-100">↻ Re-check</button>
        <Link
          to="/wizard/recommend"
          className={'px-4 py-2 rounded ' + (data.ready ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-slate-800 cursor-not-allowed pointer-events-none opacity-60')}
        >
          Next: recommend model →
        </Link>
      </div>
    </div>
  );
}
