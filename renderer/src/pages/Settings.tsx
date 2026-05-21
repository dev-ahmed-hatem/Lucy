import { useEffect, useState } from 'react';
import { api, BACKEND_URL } from '../api';
import { PathPicker } from '../components/PathPicker';
import {
  AlertIcon, CheckIcon, FolderIcon, HardDriveIcon, RefreshIcon,
  SettingsIcon, CopyIcon,
} from '../icons';
import { Loading, BackendError } from './WizardProbe';

type SettingsResp = {
  saved: { ollama_models_dir?: string; installer_download_dir?: string };
  computed: {
    models_dir: string;
    blobs_dir: string;
    installer_dir: string;
    models_dir_source: 'settings' | 'env' | 'default';
    installer_dir_source: 'settings' | 'env' | 'default';
    free_disk_models_gb: number | null;
    free_disk_installer_gb: number | null;
    ollama_reachable: boolean;
  };
};

type InstalledModel = {
  model_id: string;
  size_gb: number | null;
  digest: string;
  modified_at: string | null;
  blob_path: string | null;
  models_dir: string;
};
type InstalledResp = {
  reachable: boolean;
  models: InstalledModel[];
  models_dir?: string;
  blobs_dir?: string;
  reason?: string;
};

export function Settings() {
  const [data, setData] = useState<SettingsResp | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    api<SettingsResp>('/settings').then(setData).catch((e) => setErr(String(e)));
  }, [refreshKey]);

  if (err) return <BackendError msg={err} />;
  if (!data) return <Loading label="Reading settings…" />;

  return (
    <div>
      <header className="mb-8 animate-slide-up">
        <div className="flex items-center gap-3 mb-3">
          <SettingsIcon size={18} />
          <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-zinc-500">
            Application settings
          </span>
          <span className="h-px flex-1 bg-gradient-to-r from-white/[0.12] to-transparent" />
        </div>
        <h1 className="text-3xl font-semibold tracking-tight gradient-text leading-[1.1]">
          Settings
        </h1>
        <p className="mt-2 text-zinc-400 max-w-xl">
          Where Lucy keeps things on disk and which models she's already downloaded.
        </p>
      </header>

      <ModelsSection settings={data} onChanged={() => setRefreshKey((k) => k + 1)} />
      <InstalledModelsSection ollamaReachable={data.computed.ollama_reachable} refreshKey={refreshKey} />
      <InstallerSection settings={data} onChanged={() => setRefreshKey((k) => k + 1)} />
    </div>
  );
}

// ─── Models directory ──────────────────────────────────────────────────────

function ModelsSection({ settings, onChanged }: { settings: SettingsResp; onChanged: () => void }) {
  const [draft, setDraft] = useState(settings.computed.models_dir);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [restartMsg, setRestartMsg] = useState<string | null>(null);
  const [restartOk, setRestartOk] = useState<boolean | null>(null);

  useEffect(() => { setDraft(settings.computed.models_dir); }, [settings.computed.models_dir]);

  const dirty = draft.trim() !== settings.computed.models_dir.trim();

  const save = async (alsoRestart: boolean) => {
    setBusy(true);
    setErr(null);
    setDone(null);
    setRestartMsg(null);
    setRestartOk(null);
    try {
      const r = await fetch(`${BACKEND_URL}/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ollama_models_dir: draft, restart_ollama: alsoRestart }),
      });
      if (!r.ok) {
        const body = await r.json().catch(() => ({}));
        throw new Error(body.detail ?? `${r.status} ${r.statusText}`);
      }
      const result = await r.json();
      setDone('Saved.');
      const restartAction = (result.actions || []).find((a: { action: string }) => a.action === 'restart_ollama');
      if (restartAction) {
        setRestartOk(!!restartAction.ok);
        setRestartMsg(restartAction.message);
      }
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setBusy(true);
    try {
      await fetch(`${BACKEND_URL}/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clear: ['ollama_models_dir'] }),
      });
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section
      title="Models directory"
      subtitle="Where Ollama keeps the multi-GB model files. Pick a folder with plenty of free space."
      icon={<HardDriveIcon size={16} />}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-zinc-500">Currently using:</span>
          <SourceBadge source={settings.computed.models_dir_source} />
        </div>
        <PathPicker
          value={draft}
          onChange={setDraft}
          placeholder="C:\Users\You\.ollama\models"
          title="Choose Lucy's models directory"
        />
        {typeof settings.computed.free_disk_models_gb === 'number' && (
          <div className="text-[11px] text-zinc-500">
            {settings.computed.free_disk_models_gb} GB free on this volume
          </div>
        )}

        {dirty && (
          <div className="flex items-start gap-2 text-[12px] px-3 py-2 rounded-xl border border-amber-400/20 bg-amber-500/[0.06] text-amber-200">
            <AlertIcon size={14} className="mt-0.5 shrink-0" />
            <span>
              Models already downloaded stay at the old path. To move them, close Ollama, copy{' '}
              <code className="font-mono">{settings.computed.models_dir}</code> to your new folder, then delete the old one.
            </span>
          </div>
        )}

        {err && <div className="text-[12px] text-rose-300 flex items-center gap-1"><AlertIcon size={12} /> {err}</div>}
        {done && (
          <div className="text-[12px] text-emerald-300 flex items-center gap-1">
            <CheckIcon size={12} /> {done}
          </div>
        )}
        {restartMsg && (
          <div className={
            'text-[12px] flex items-start gap-1 ' +
            (restartOk ? 'text-emerald-300' : 'text-amber-300')
          }>
            {restartOk ? <CheckIcon size={12} className="mt-0.5" /> : <AlertIcon size={12} className="mt-0.5" />}
            <span>{restartMsg}</span>
          </div>
        )}

        <div className="flex items-center justify-between pt-3 border-t border-white/[0.05]">
          {settings.saved.ollama_models_dir ? (
            <button onClick={reset} disabled={busy} className="btn-ghost text-[12px]">
              Reset to default
            </button>
          ) : <span />}
          <div className="flex items-center gap-2">
            <button
              onClick={() => save(false)}
              disabled={!dirty || busy}
              className="btn-ghost"
            >
              Save
            </button>
            <button
              onClick={() => save(true)}
              disabled={!dirty || busy}
              className="btn-primary"
              title="Save and try to restart Ollama so the change takes effect now"
            >
              {busy ? 'Working…' : 'Save & restart Ollama'}
            </button>
          </div>
        </div>
      </div>
    </Section>
  );
}

// ─── Installed models ──────────────────────────────────────────────────────

function InstalledModelsSection({ ollamaReachable, refreshKey }: { ollamaReachable: boolean; refreshKey: number }) {
  const [data, setData] = useState<InstalledResp | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    api<InstalledResp>('/settings/installed-models')
      .then(setData)
      .catch(() => setData({ reachable: false, models: [], reason: 'Unreachable' }));
  }, [ollamaReachable, refreshKey, reloadKey]);

  return (
    <Section
      title="Installed models"
      subtitle="What's already on disk and where each one lives."
      icon={<FolderIcon size={16} />}
      action={
        <button onClick={() => setReloadKey((k) => k + 1)} className="btn-ghost text-[12px]">
          <RefreshIcon size={12} /> Refresh
        </button>
      }
    >
      {!data ? (
        <div className="text-zinc-500 text-sm">Looking up models…</div>
      ) : !data.reachable ? (
        <div className="text-zinc-500 text-sm">
          Ollama isn't reachable yet. After the inference engine is installed, models you've pulled will appear here.
        </div>
      ) : data.models.length === 0 ? (
        <div className="text-zinc-500 text-sm">
          No models downloaded yet. Run the wizard's <span className="font-mono">Pull model</span> step.
        </div>
      ) : (
        <ul className="space-y-2">
          {data.models.map((m) => <InstalledRow key={m.model_id} m={m} />)}
        </ul>
      )}
    </Section>
  );
}

function InstalledRow({ m }: { m: InstalledModel }) {
  const [copied, setCopied] = useState<'id' | 'path' | null>(null);
  const copy = async (text: string, kind: 'id' | 'path') => {
    await navigator.clipboard.writeText(text);
    setCopied(kind);
    setTimeout(() => setCopied(null), 1200);
  };

  return (
    <li className="rounded-xl border border-white/[0.05] bg-white/[0.02] px-4 py-3">
      <div className="flex items-baseline justify-between gap-4">
        <button
          onClick={() => copy(m.model_id, 'id')}
          className="font-mono text-[13px] text-zinc-100 hover:text-violet-200 transition-colors truncate text-left"
          title="Click to copy"
        >
          {m.model_id}
        </button>
        <div className="shrink-0 flex items-center gap-3 text-[11px] text-zinc-400">
          {typeof m.size_gb === 'number' && <span>{m.size_gb} GB</span>}
          {m.modified_at && <span>{new Date(m.modified_at).toLocaleDateString()}</span>}
        </div>
      </div>
      {m.digest && (
        <div className="mt-1 font-mono text-[10px] text-zinc-500 truncate">{m.digest}</div>
      )}
      {m.blob_path && (
        <div className="mt-1 flex items-center gap-2 text-[11px] text-zinc-500">
          <FolderIcon size={11} />
          <span className="font-mono truncate" title={m.blob_path}>{m.blob_path}</span>
          <button
            onClick={() => copy(m.blob_path!, 'path')}
            className="ml-auto text-zinc-500 hover:text-zinc-100"
            title="Copy path"
          >
            <CopyIcon size={11} />
            {copied === 'path' ? ' Copied' : ''}
          </button>
        </div>
      )}
      {copied === 'id' && <div className="mt-1 text-[10px] text-emerald-300">Model id copied.</div>}
    </li>
  );
}

// ─── Installer download dir ────────────────────────────────────────────────

function InstallerSection({ settings, onChanged }: { settings: SettingsResp; onChanged: () => void }) {
  const [draft, setDraft] = useState(settings.computed.installer_dir);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => { setDraft(settings.computed.installer_dir); }, [settings.computed.installer_dir]);
  const dirty = draft.trim() !== settings.computed.installer_dir.trim();

  const save = async () => {
    setBusy(true); setErr(null); setDone(null);
    try {
      const r = await fetch(`${BACKEND_URL}/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ installer_download_dir: draft }),
      });
      if (!r.ok) {
        const body = await r.json().catch(() => ({}));
        throw new Error(body.detail ?? `${r.status} ${r.statusText}`);
      }
      setDone('Saved.');
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setBusy(true);
    try {
      await fetch(`${BACKEND_URL}/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clear: ['installer_download_dir'] }),
      });
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section
      title="Installer download location"
      subtitle="Where Lucy parks `OllamaSetup.exe` while she's downloading it. Smaller than the models directory — usually just a few hundred MB."
      icon={<FolderIcon size={16} />}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-zinc-500">Currently using:</span>
          <SourceBadge source={settings.computed.installer_dir_source} />
        </div>
        <PathPicker
          value={draft}
          onChange={setDraft}
          title="Choose installer download directory"
        />
        {typeof settings.computed.free_disk_installer_gb === 'number' && (
          <div className="text-[11px] text-zinc-500">
            {settings.computed.free_disk_installer_gb} GB free on this volume
          </div>
        )}

        {err && <div className="text-[12px] text-rose-300 flex items-center gap-1"><AlertIcon size={12} /> {err}</div>}
        {done && <div className="text-[12px] text-emerald-300 flex items-center gap-1"><CheckIcon size={12} /> {done}</div>}

        <div className="flex items-center justify-between pt-3 border-t border-white/[0.05]">
          {settings.saved.installer_download_dir ? (
            <button onClick={reset} disabled={busy} className="btn-ghost text-[12px]">
              Reset to default
            </button>
          ) : <span />}
          <button onClick={save} disabled={!dirty || busy} className="btn-primary">
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </Section>
  );
}

// ─── Layout helpers ────────────────────────────────────────────────────────

function Section({
  title, subtitle, icon, action, children,
}: {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="glass p-6 mb-5 animate-slide-up">
      <header className="flex items-start justify-between gap-4 mb-4 pb-4 border-b border-white/[0.05]">
        <div className="flex items-start gap-3 min-w-0">
          {icon && (
            <span className="shrink-0 h-9 w-9 rounded-xl bg-white/[0.04] border border-white/[0.06] text-violet-200 flex items-center justify-center">
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <div className="font-medium text-zinc-100">{title}</div>
            {subtitle && <p className="text-sm text-zinc-500 mt-0.5">{subtitle}</p>}
          </div>
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

function SourceBadge({ source }: { source: 'settings' | 'env' | 'default' }) {
  const map = {
    settings: { label: 'custom', cls: 'bg-violet-500/15 text-violet-300 border-violet-400/20' },
    env:      { label: 'OLLAMA_MODELS env', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/20' },
    default:  { label: 'platform default', cls: 'bg-white/[0.04] text-zinc-400 border-white/[0.08]' },
  } as const;
  const m = map[source];
  return (
    <span className={'text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-md border ' + m.cls}>
      {m.label}
    </span>
  );
}
