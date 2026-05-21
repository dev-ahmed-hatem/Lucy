import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useSSE } from '../hooks/useSSE';
import { Progress, fmtBytes } from '../components/Progress';
import { DownloadControls, DownloadState } from '../components/DownloadControls';
import { StepHeader } from '../components/StepHeader';
import { Loading, BackendError } from './WizardProbe';
import {
  ArrowLeftIcon, ArrowRightIcon, CheckIcon, AlertIcon, HardDriveIcon,
} from '../icons';

type Status = { installed: boolean };
type InstallStateResp = {
  ollama_installed: boolean;
  partial_bytes: number;
  final_bytes: number;
  final_ready: boolean;
  expected_total: number | null;
  installer_url: string;
  partial_path: string;
  final_path: string;
  install_target_path: string;
  free_disk_gb: number | null;
};

type Event = {
  phase: 'download' | 'verify' | 'install' | 'done' | 'error';
  percent: number;
  message: string;
  detail?: {
    bytes_so_far?: number;
    total?: number;
    sha256?: string;
    exit_code?: number;
  };
};

export function WizardInstall() {
  const [status, setStatus] = useState<Status | null>(null);
  const [state, setState] = useState<InstallStateResp | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [uiState, setUiState] = useState<DownloadState>('idle');
  const [pulse, setPulse] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    api<Status>('/wizard/ollama/status').then(setStatus).catch((e) => setErr(String(e)));
    api<InstallStateResp>('/wizard/install/ollama/state').then(setState).catch(() => {});
  }, []);

  // Bake `pulse` into the path so the hook re-keys (opens a fresh EventSource)
  // every Resume. The backend ignores the query string. `enabled` is the only
  // on/off switch — when uiState !== 'running' the hook tears the stream down.
  const sse = useSSE<Event>(
    `/wizard/install/ollama?_pulse=${pulse}`,
    { enabled: uiState === 'running' },
  );

  // Drive UI state from SSE events
  useEffect(() => {
    const last = sse.last;
    if (!last) return;
    if (last.phase === 'done') {
      setUiState('complete');
      // Re-check status so the sidebar/launch step sees the install
      api<Status>('/wizard/ollama/status').then(setStatus).catch(() => {});
    } else if (last.phase === 'error') {
      setUiState('error');
    }
  }, [sse.last]);

  if (err) return <BackendError msg={err} />;
  if (!status || !state) return <Loading label="Checking the inference engine…" />;

  // Already installed — let the user breeze past
  if (status.installed && uiState !== 'complete') {
    return (
      <div>
        <StepHeader
          step="03"
          title="Inference engine is already here."
          subtitle="Ollama is installed and reachable on localhost:11434. Lucy will use what's already configured."
        />
        <StorageStrip state={state} />
        <div className="glass p-6 flex items-center gap-4 animate-slide-up mt-4">
          <span className="h-10 w-10 rounded-xl bg-emerald-500/10 border border-emerald-400/20 text-emerald-300 flex items-center justify-center">
            <CheckIcon size={18} />
          </span>
          <div className="flex-1">
            <div className="font-medium">Ollama detected</div>
            <div className="text-sm text-zinc-500">Nothing to install. Move on.</div>
          </div>
        </div>
        <Nav back="/wizard/recommend" forward="/wizard/model" forwardLabel="Pull the model" />
      </div>
    );
  }

  const last = sse.last;
  const phase = last?.phase;
  const isInstalling = phase === 'install';

  // Aggregate progress for the download phase
  const bytes = last?.detail?.bytes_so_far ?? 0;
  const total = last?.detail?.total ?? state.expected_total ?? 0;
  const byteReadout = (phase === 'download' && total > 0)
    ? `${fmtBytes(bytes)} / ${fmtBytes(total)}`
    : (phase === 'download' && bytes > 0)
      ? `${fmtBytes(bytes)} downloaded`
      : undefined;

  // Map phase → bar % across the whole step (download is ~85% of the bar,
  // verify is a tick, install is the last 14%)
  let percent = last?.percent ?? 0;
  if (phase === 'download') percent = (last?.percent ?? 0) * 0.85;
  else if (phase === 'verify') percent = 86;
  else if (phase === 'install') percent = 86 + ((last?.percent ?? 0) * 0.14);
  else if (phase === 'done') percent = 100;
  if (uiState === 'paused') {
    // Hold whatever % we last saw
  }

  // Handlers
  const start = () => { setUiState('running'); setPulse((p) => p + 1); };
  const pause = () => { sse.stop(); setUiState('paused'); };
  const resume = () => { setUiState('running'); setPulse((p) => p + 1); };
  const stop = () => { sse.stop(); navigate('/wizard/recommend'); };

  const partialMB = state.partial_bytes > 0 ? Math.round(state.partial_bytes / (1024 * 1024)) : 0;
  const startLabel = state.final_ready
    ? 'Run installer'
    : partialMB > 0
      ? `Resume from ${partialMB} MB`
      : 'Install inference engine';

  const labelFor = () => {
    if (uiState === 'paused') return 'Paused — partial download is kept on disk. Resume to continue.';
    if (uiState === 'complete') return 'Inference engine is ready.';
    if (uiState === 'error') return last?.message ?? 'Install failed.';
    if (uiState === 'idle') return state.final_ready ? 'Ready to run the installer.' : 'Ready when you are.';
    return last?.message ?? 'Starting…';
  };

  return (
    <div>
      <StepHeader
        step="03"
        title={state.final_ready ? 'Run the installer.' : 'Install Lucy’s inference engine.'}
        subtitle="The inference engine (Ollama) is what runs your local model. Lucy downloads the official installer, verifies it, and runs it for you — no terminal needed."
      />

      <div className="glass p-7 animate-slide-up space-y-6">
        <StorageStrip state={state} />

        <Progress
          percent={percent}
          phase={uiState === 'paused' ? 'paused' : phase}
          label={labelFor()}
          byteReadout={byteReadout}
          tone={uiState === 'error' ? 'error' : uiState === 'complete' ? 'success' : 'brand'}
        />

        {/* Install-phase warning: Pause is gone, Stop is best-effort */}
        {isInstalling && uiState === 'running' && (
          <div className="flex items-start gap-2 text-[12px] px-3 py-2 rounded-xl border border-amber-400/20 bg-amber-500/[0.06] text-amber-200">
            <AlertIcon size={14} className="mt-0.5 shrink-0" />
            <span>Installer is running — it can't be paused, and Stop will leave it finishing in the background.</span>
          </div>
        )}

        {/* Controls + status */}
        <div className="flex items-center justify-between pt-2 border-t border-white/[0.05]">
          {uiState === 'complete' ? (
            <span className="flex items-center gap-2 text-sm text-emerald-300">
              <CheckIcon size={14} /> Inference engine ready.
            </span>
          ) : (
            <DownloadControls
              state={uiState}
              onStart={start}
              onPause={isInstalling ? () => {} : pause}
              onResume={resume}
              onStop={stop}
            />
          )}

          {uiState === 'idle' && (
            <button onClick={start} className="btn-primary">
              {startLabel} <ArrowRightIcon size={16} />
            </button>
          )}

          {uiState === 'complete' && (
            <button onClick={() => navigate('/wizard/model')} className="btn-primary">
              Pull the model <ArrowRightIcon size={16} />
            </button>
          )}

          {uiState === 'error' && (
            <span className="flex items-center gap-2 text-sm text-rose-300">
              <AlertIcon size={14} /> Something went wrong.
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

// ─── Subcomponents ─────────────────────────────────────────────────────────

function StorageStrip({ state }: { state: InstallStateResp }) {
  const partialMB = state.partial_bytes > 0 ? Math.round(state.partial_bytes / (1024 * 1024)) : 0;
  return (
    <div className="flex items-start justify-between gap-6 pb-5 border-b border-white/[0.05]">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-zinc-500 mb-1">
          <HardDriveIcon size={11} /> Downloading to
        </div>
        <div className="font-mono text-[12px] text-zinc-300 break-all" title={state.partial_path}>
          {state.partial_path}
        </div>
        {partialMB > 0 && (
          <div className="text-[11px] text-violet-300 mt-0.5">
            {partialMB} MB already cached — Resume picks up from there
          </div>
        )}
        <Link
          to="/settings"
          className="inline-block mt-1.5 text-[11px] text-violet-300 hover:text-violet-200 transition-colors"
        >
          Change location →
        </Link>
      </div>
      <div className="text-right shrink-0">
        <div className="text-[11px] uppercase tracking-[0.22em] text-zinc-500 mb-1">Will install to</div>
        <div className="font-mono text-[12px] text-zinc-300 max-w-[36ch] truncate" title={state.install_target_path}>
          {state.install_target_path}
        </div>
        {typeof state.free_disk_gb === 'number' && (
          <div className="text-[11px] text-zinc-500 mt-0.5">
            {state.free_disk_gb} GB free on this volume
          </div>
        )}
      </div>
    </div>
  );
}

function Nav({ back, forward, forwardLabel }: { back?: string; forward?: string; forwardLabel?: string }) {
  return (
    <div className="mt-10 flex justify-between items-center animate-slide-up">
      {back ? (
        <Link to={back} className="btn-ghost"><ArrowLeftIcon size={14} /> Back</Link>
      ) : <span />}
      {forward && (
        <Link to={forward} className="btn-primary">{forwardLabel ?? 'Next'} <ArrowRightIcon size={16} /></Link>
      )}
    </div>
  );
}
