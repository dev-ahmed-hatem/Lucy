import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useSSE } from '../hooks/useSSE';
import { Progress, fmtBytes } from '../components/Progress';
import { StepHeader } from '../components/StepHeader';
import { Loading, BackendError } from './WizardProbe';
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, AlertIcon } from '../icons';

type Status = { installed: boolean };
type Event = {
  phase: 'download' | 'verify' | 'install' | 'done' | 'error';
  percent: number;
  message: string;
  detail?: { bytes_so_far?: number; total?: number; sha256?: string; exit_code?: number };
};

export function WizardInstall() {
  const [status, setStatus] = useState<Status | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    api<Status>('/wizard/ollama/status').then(setStatus).catch((e) => setErr(String(e)));
  }, []);

  const sse = useSSE<Event>('/wizard/install/ollama', { enabled: started });

  if (err) return <BackendError msg={err} />;
  if (!status) return <Loading label="Checking the inference engine…" />;

  // Already installed — let the user skip forward
  if (status.installed && !started) {
    return (
      <Layout>
        <StepHeader
          step="03"
          title="Inference engine is already here."
          subtitle="Ollama is installed on this machine — Lucy can run models locally. Nothing to do this step."
        />
        <div className="glass p-6 flex items-center gap-4 animate-slide-up">
          <span className="h-10 w-10 rounded-xl bg-emerald-500/10 border border-emerald-400/20 text-emerald-300 flex items-center justify-center">
            <CheckIcon size={18} />
          </span>
          <div className="flex-1">
            <div className="font-medium">Ollama detected on localhost:11434</div>
            <div className="text-sm text-zinc-500">We'll skip the install and use what's already configured.</div>
          </div>
        </div>
        <Nav back="/wizard/recommend" forwardLabel="Pull the model" forward="/wizard/model" />
      </Layout>
    );
  }

  const last = sse.last;
  const isError = sse.phase === 'error' || last?.phase === 'error';
  const isDone = last?.phase === 'done' && sse.phase !== 'error';

  // Compute byte readout from latest download event
  const bytes = last?.detail?.bytes_so_far ?? 0;
  const total = last?.detail?.total ?? 0;
  const byteReadout = (last?.phase === 'download' && total > 0)
    ? `${fmtBytes(bytes)} / ${fmtBytes(total)}`
    : undefined;

  return (
    <Layout>
      <StepHeader
        step="03"
        title="Installing Lucy's inference engine."
        subtitle="She runs your local model through Ollama. This step downloads + silently installs it — no terminal needed."
      />

      {!started && (
        <div className="glass p-7 animate-slide-up">
          <h3 className="text-lg font-medium mb-1">Ready when you are.</h3>
          <p className="text-sm text-zinc-400 mb-6">
            Lucy will fetch the official Ollama installer from ollama.com, verify it, and run it for you.
            Takes about a minute on a normal connection.
          </p>
          <button onClick={() => setStarted(true)} className="btn-primary">
            Install inference engine
            <ArrowRightIcon size={16} />
          </button>
        </div>
      )}

      {started && (
        <div className="glass p-7 animate-slide-up space-y-5">
          <Progress
            percent={last?.percent ?? 0}
            phase={last?.phase}
            label={last?.message ?? 'Starting…'}
            byteReadout={byteReadout}
            tone={isError ? 'error' : isDone ? 'success' : 'brand'}
          />

          {isError && last?.detail && (
            <details className="text-xs">
              <summary className="cursor-pointer text-rose-300/80 hover:text-rose-200">View error details</summary>
              <pre className="mt-2 p-3 rounded-lg bg-black/40 border border-white/[0.05] text-rose-200/70 whitespace-pre-wrap font-mono">{JSON.stringify(last.detail, null, 2)}</pre>
            </details>
          )}

          {isError && (
            <div className="flex items-center justify-between pt-2 border-t border-white/[0.05]">
              <span className="flex items-center gap-2 text-sm text-rose-300">
                <AlertIcon size={14} /> Install didn't complete.
              </span>
              <div className="flex items-center gap-3">
                <a
                  href="https://ollama.com/download"
                  target="_blank"
                  rel="noreferrer"
                  className="btn-ghost text-[12px]"
                >
                  Install manually ↗
                </a>
                <button onClick={() => { setStarted(false); setTimeout(() => setStarted(true), 50); }} className="btn-primary">
                  Retry
                </button>
              </div>
            </div>
          )}

          {isDone && (
            <div className="flex items-center justify-between pt-2 border-t border-white/[0.05]">
              <span className="flex items-center gap-2 text-sm text-emerald-300">
                <CheckIcon size={14} /> Inference engine ready.
              </span>
              <button onClick={() => navigate('/wizard/model')} className="btn-primary">
                Pull the model <ArrowRightIcon size={16} />
              </button>
            </div>
          )}
        </div>
      )}

      {!started && <Nav back="/wizard/recommend" />}
    </Layout>
  );
}

function Layout({ children }: { children: React.ReactNode }) {
  return <div>{children}</div>;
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
