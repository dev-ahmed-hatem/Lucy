import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useStreamingPost } from '../hooks/useSSE';
import { Progress, fmtBytes } from '../components/Progress';
import { StepHeader } from '../components/StepHeader';
import { DownloadControls, DownloadState } from '../components/DownloadControls';
import { Loading } from './WizardProbe';
import { SELECTED_MODEL_KEY } from './WizardRecommend';
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, AlertIcon, HardDriveIcon } from '../icons';

// Ollama /api/pull events
type PullEvent =
  | { status: 'pulling manifest' }
  | { status: 'downloading'; digest: string; total: number; completed?: number }
  | { status: 'verifying sha256 digest' }
  | { status: 'writing manifest' }
  | { status: 'removing any unused layers' }
  | { status: 'success' }
  | { status: 'error'; message?: string }
  | { status: 'log'; raw: string };

type Storage = { models_dir: string; blobs_dir: string; free_disk_gb: number | null };
type InstalledResp = { reachable: boolean; models: Record<string, { size_gb: number }> };
type Catalog = { recommended_id: string; options: { model_id: string }[] };

export function WizardModel() {
  const [modelId, setModelId] = useState<string | null>(null);
  const [storage, setStorage] = useState<Storage | null>(null);
  const [installed, setInstalled] = useState<InstalledResp | null>(null);
  const [uiState, setUiState] = useState<DownloadState>('idle');
  const [pulse, setPulse] = useState(0);   // bump to force-restart the SSE hook
  const navigate = useNavigate();

  // Resolve which model to pull — localStorage from step 02, else catalog's recommended
  useEffect(() => {
    const stored = localStorage.getItem(SELECTED_MODEL_KEY);
    if (stored) {
      setModelId(stored);
    } else {
      api<Catalog>('/wizard/models/catalog').then((c) => setModelId(c.recommended_id));
    }
    api<Storage>('/wizard/models/storage').then(setStorage).catch(() => {});
    api<InstalledResp>('/wizard/models/installed').then(setInstalled).catch(() => {});
  }, []);

  // If the model is already fully installed, skip the download surface entirely
  const alreadyInstalled = !!(modelId && installed?.models?.[modelId]);
  useEffect(() => {
    if (alreadyInstalled) setUiState('complete');
  }, [alreadyInstalled]);

  // SSE hook — toggled via uiState. Each (re)start increments `pulse` so the
  // hook's effect re-runs and a fresh stream opens. Ollama is content-addressed
  // by sha256, so resuming a pull is just re-issuing it.
  const sse = useStreamingPost<PullEvent>(
    '/wizard/model/pull',
    useMemo(() => ({ model: modelId, _pulse: pulse }), [modelId, pulse]),
    { enabled: uiState === 'running' && !!modelId },
  );

  // Watch the SSE stream → UI state machine
  useEffect(() => {
    const last = sse.last;
    if (!last) return;
    if (last.status === 'success') setUiState('complete');
    else if (last.status === 'error') setUiState('error');
  }, [sse.last]);

  if (!modelId) return <Loading label="Looking up your model pick…" />;

  // Compute aggregate download progress
  const downloadEvents = sse.events.filter(
    (e): e is Extract<PullEvent, { status: 'downloading' }> => e.status === 'downloading',
  );
  const byDigest = new Map<string, { completed: number; total: number }>();
  for (const e of downloadEvents) {
    byDigest.set(e.digest, { completed: e.completed ?? 0, total: e.total });
  }
  const totals = [...byDigest.values()];
  const totalBytes = totals.reduce((s, x) => s + x.total, 0);
  const doneBytes = totals.reduce((s, x) => s + Math.min(x.completed, x.total), 0);
  const downloadPct = totalBytes > 0 ? (doneBytes / totalBytes) * 100 : 0;

  const last = sse.last;
  const phase = last?.status ?? 'idle';
  const isDone = uiState === 'complete';

  // Phase → bar percent (most of the bar is the download stretch)
  let percent = 0;
  if (uiState === 'complete') percent = 100;
  else if (uiState === 'paused') percent = 5 + downloadPct * 0.90;
  else if (phase === 'pulling manifest') percent = 1;
  else if (phase === 'downloading') percent = 5 + downloadPct * 0.90;
  else if (phase === 'verifying sha256 digest') percent = 96;
  else if (phase === 'writing manifest' || phase === 'removing any unused layers') percent = 98;

  // Handlers
  const start = () => { setUiState('running'); setPulse((p) => p + 1); };
  const pause = () => { sse.stop(); setUiState('paused'); };
  const resume = () => { setUiState('running'); setPulse((p) => p + 1); };
  const stop = () => { sse.stop(); navigate('/wizard/recommend'); };

  const labelFor = () => {
    if (uiState === 'paused') return 'Paused — partial blobs are kept on disk. Click Resume to continue.';
    if (uiState === 'complete') return `${modelId} is ready.`;
    if (uiState === 'error') return last && 'message' in last && last.message ? last.message : 'Pull failed.';
    if (phase === 'downloading') return `Downloading ${byDigest.size} layer${byDigest.size > 1 ? 's' : ''}…`;
    if (phase === 'success') return 'Model ready.';
    if (phase === 'idle' && uiState === 'running') return 'Connecting to Ollama…';
    return (last as { status: string } | undefined)?.status ?? 'Ready to start';
  };

  return (
    <div>
      <StepHeader
        step="04"
        title="Pull the model."
        subtitle="Lucy needs her weights. Pause anytime — Ollama keeps partial layers on disk and resumes from where you left off."
      />

      <div className="glass p-7 animate-slide-up space-y-6">
        {/* Model + storage location strip */}
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-white/[0.05]">
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-[0.22em] text-zinc-500 mb-1">Model</div>
            <div className="font-mono text-zinc-100 break-all">{modelId}</div>
          </div>
          {storage && (
            <div className="text-right shrink-0">
              <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-zinc-500 justify-end mb-1">
                <HardDriveIcon size={11} /> Saving to
              </div>
              <div
                className="font-mono text-[12px] text-zinc-300 max-w-[36ch] truncate"
                title={storage.blobs_dir}
              >
                {storage.models_dir}
              </div>
              {typeof storage.free_disk_gb === 'number' && (
                <div className="text-[11px] text-zinc-500 mt-0.5">
                  {storage.free_disk_gb} GB free on this volume
                </div>
              )}
              <Link
                to="/settings"
                className="inline-block mt-1.5 text-[11px] text-violet-300 hover:text-violet-200 transition-colors"
              >
                Change location →
              </Link>
            </div>
          )}
        </div>

        {/* Progress + state */}
        <Progress
          percent={percent}
          phase={uiState === 'paused' ? 'paused' : (phase === 'idle' ? undefined : phase)}
          label={labelFor()}
          byteReadout={totalBytes > 0 ? `${fmtBytes(doneBytes)} / ${fmtBytes(totalBytes)}` : undefined}
          tone={uiState === 'error' ? 'error' : isDone ? 'success' : 'brand'}
        />

        {/* Controls */}
        <div className="flex items-center justify-between pt-2 border-t border-white/[0.05]">
          <DownloadControls
            state={uiState}
            onStart={start}
            onPause={pause}
            onResume={resume}
            onStop={stop}
          />

          {isDone && (
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-2 text-sm text-emerald-300">
                <CheckIcon size={14} /> Ready
              </span>
              <button onClick={() => navigate('/wizard/github')} className="btn-primary">
                Connect GitHub <ArrowRightIcon size={16} />
              </button>
            </div>
          )}

          {uiState === 'error' && (
            <span className="flex items-center gap-2 text-sm text-rose-300">
              <AlertIcon size={14} /> Is Ollama running?
            </span>
          )}
        </div>
      </div>

      <div className="mt-10 flex justify-between items-center animate-slide-up">
        <Link to="/wizard/recommend" className="btn-ghost">
          <ArrowLeftIcon size={14} /> Back
        </Link>
      </div>
    </div>
  );
}
