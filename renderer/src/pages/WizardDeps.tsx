import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { StepHeader } from '../components/StepHeader';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  AlertIcon,
  RefreshIcon,
} from '../icons';
import { Loading } from './WizardProbe';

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
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    setBusy(true);
    try {
      const r = await api<DepsResp>('/wizard/deps');
      setData(r);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { refresh(); }, []);
  if (!data) return <Loading label="Looking for the tools Lucy needs…" />;

  return (
    <div>
      <StepHeader
        step="02"
        title="What's already on the machine."
        subtitle="Lucy needs a few helpers. Anything missing will be installed for you in later steps — no terminal required."
      />

      <ul className="space-y-3 animate-slide-up">
        {data.deps.map((d) => (
          <li
            key={d.name}
            className="glass glass-hover p-5 flex items-start gap-4"
          >
            <Status installed={d.installed} severity={d.severity} />

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-medium text-zinc-100">{d.name}</span>
                <span className="text-[11px] uppercase tracking-wider text-zinc-500">
                  {d.severity}
                </span>
                {d.installed && d.version && (
                  <span className="text-[11px] font-mono text-zinc-500 truncate">
                    {d.version}
                  </span>
                )}
              </div>
              <p className="text-sm text-zinc-400 mt-1">{d.purpose}</p>

              {!d.installed && d.install_cmd && (
                <pre className="mt-3 text-[11px] font-mono text-zinc-300 px-3 py-2 rounded-lg bg-black/40 border border-white/[0.06] overflow-x-auto">
                  {d.install_cmd}
                </pre>
              )}
            </div>

            {!d.installed && (
              <a
                href={d.install_url}
                target="_blank"
                rel="noreferrer"
                className="btn-ghost shrink-0 text-[12px]"
              >
                Install ↗
              </a>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-10 flex justify-between items-center animate-slide-up">
        <Link to="/wizard/probe" className="btn-ghost">
          <ArrowLeftIcon size={14} /> Back
        </Link>

        <div className="flex items-center gap-3">
          <button onClick={refresh} disabled={busy} className="btn-ghost">
            <RefreshIcon size={14} />
            {busy ? 'Checking…' : 'Re-check'}
          </button>
          <Link
            to="/wizard/recommend"
            className={'btn-primary ' + (!data.ready ? 'opacity-50 pointer-events-none' : '')}
          >
            Pick a model <ArrowRightIcon size={16} />
          </Link>
        </div>
      </div>

      {!data.ready && (
        <p className="mt-4 text-right text-[12px] text-amber-300/80">
          Install the required tools to continue.
        </p>
      )}
    </div>
  );
}

function Status({ installed, severity }: { installed: boolean; severity: Dep['severity'] }) {
  if (installed) {
    return (
      <span className="shrink-0 h-9 w-9 rounded-xl bg-emerald-500/10 border border-emerald-400/20 text-emerald-300 flex items-center justify-center">
        <CheckIcon size={16} />
      </span>
    );
  }
  const isRequired = severity === 'required';
  return (
    <span className={
      'shrink-0 h-9 w-9 rounded-xl flex items-center justify-center border ' +
      (isRequired
        ? 'bg-rose-500/10 border-rose-400/20 text-rose-300'
        : 'bg-amber-500/10 border-amber-400/20 text-amber-300')
    }>
      <AlertIcon size={16} />
    </span>
  );
}
