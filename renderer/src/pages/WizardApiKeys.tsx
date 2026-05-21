import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, BACKEND_URL } from '../api';
import { StepHeader } from '../components/StepHeader';
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, AlertIcon, SparkleIcon } from '../icons';

type Provider = {
  id: string;
  display_name: string;
  default_model: string;
  free_models: string[];
  requires_key: boolean;
  api_key_env: string | null;
  notes: string;
};

const SIGNUP: Record<string, string> = {
  groq:       'https://console.groq.com/keys',
  gemini:     'https://aistudio.google.com/app/apikey',
  openrouter: 'https://openrouter.ai/settings/keys',
  cerebras:   'https://cloud.cerebras.ai/platform/keys',
  mistral:    'https://console.mistral.ai/api-keys/',
};

export function WizardApiKeys() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const navigate = useNavigate();

  const refresh = async () => {
    const [p, k] = await Promise.all([
      api<{ providers: Provider[] }>('/providers'),
      api<{ providers: Record<string, boolean> }>('/wizard/apikeys'),
    ]);
    setProviders(p.providers.filter((x) => x.requires_key));
    setSaved(k.providers);
  };

  useEffect(() => { refresh(); }, []);

  return (
    <div>
      <StepHeader
        step="06"
        title="Power mode (optional)."
        subtitle="Wire up free API keys and Lucy can fall back to faster, larger models for hard tasks. All providers below have free tiers — no credit card required."
      />

      <div className="grid gap-3 animate-slide-up">
        {providers.map((p) => (
          <ProviderCard
            key={p.id}
            provider={p}
            saved={!!saved[p.id]}
            onSaved={refresh}
          />
        ))}
        {providers.length === 0 && <div className="text-zinc-500 text-sm">Loading providers…</div>}
      </div>

      <div className="mt-10 flex justify-between items-center animate-slide-up">
        <Link to="/wizard/github" className="btn-ghost">
          <ArrowLeftIcon size={14} /> Back
        </Link>
        <button onClick={() => navigate('/wizard/launch')} className="btn-primary">
          {Object.values(saved).some(Boolean) ? 'Next' : 'Skip for now'} <ArrowRightIcon size={16} />
        </button>
      </div>
    </div>
  );
}

function ProviderCard({
  provider,
  saved,
  onSaved,
}: {
  provider: Provider;
  saved: boolean;
  onSaved: () => void;
}) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  const save = async () => {
    if (!value.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`${BACKEND_URL}/wizard/apikeys`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider_id: provider.id, api_key: value, validate_key: true }),
      });
      if (!r.ok) {
        const body = await r.json().catch(() => ({}));
        throw new Error(body.detail ?? `${r.status} ${r.statusText}`);
      }
      setValue('');
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 1800);
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="glass glass-hover p-5">
      <div className="flex items-start gap-4">
        <span
          className={
            'shrink-0 h-9 w-9 rounded-xl flex items-center justify-center border ' +
            (saved
              ? 'bg-emerald-500/10 border-emerald-400/20 text-emerald-300'
              : 'bg-violet-500/10 border-violet-400/20 text-violet-300')
          }
        >
          {saved ? <CheckIcon size={16} /> : <SparkleIcon size={16} />}
        </span>

        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-3 flex-wrap">
            <div className="font-medium">{provider.display_name}</div>
            {saved && (
              <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                key saved
              </span>
            )}
          </div>
          <p className="text-sm text-zinc-400 mt-1">{provider.notes}</p>

          <div className="mt-4 flex items-center gap-2">
            <input
              type="password"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && save()}
              placeholder={saved ? '••••••• (replace with new key)' : `Paste your ${provider.display_name} key`}
              className="flex-1 font-mono text-sm bg-black/40 border border-white/[0.06] rounded-xl px-3 py-2 focus:outline-none focus:border-violet-400/40"
            />
            <button onClick={save} disabled={!value.trim() || busy} className="btn-primary !px-4 !py-2 text-sm">
              {busy ? 'Saving…' : justSaved ? 'Saved' : 'Save'}
            </button>
          </div>

          <div className="mt-2 flex items-center gap-3 text-[11px]">
            {SIGNUP[provider.id] && (
              <a
                href={SIGNUP[provider.id]}
                target="_blank"
                rel="noreferrer"
                className="text-violet-300 hover:text-violet-200"
              >
                Get a free key ↗
              </a>
            )}
            {err && (
              <span className="flex items-center gap-1 text-rose-300">
                <AlertIcon size={12} /> {err}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
