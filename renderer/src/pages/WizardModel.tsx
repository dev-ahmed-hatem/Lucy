import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useStreamingPost } from '../hooks/useSSE';
import { Progress, fmtBytes } from '../components/Progress';
import { StepHeader } from '../components/StepHeader';
import { Loading } from './WizardProbe';
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, AlertIcon } from '../icons';

type Rec = { model_id: string; alternatives: string[] };
type RecResp = { recommendation: Rec };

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

export function WizardModel() {
  const [rec, setRec] = useState<Rec | null>(null);
  const [pick, setPick] = useState<string>('');
  const [started, setStarted] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    api<RecResp>('/wizard/recommend').then((r) => {
      setRec(r.recommendation);
      setPick(r.recommendation.model_id);
    });
  }, []);

  const sse = useStreamingPost<PullEvent>(
    '/wizard/model/pull',
    useMemo(() => ({ model: pick }), [pick]),
    { enabled: started },
  );

  if (!rec) return <Loading label="Looking up Lucy's pick…" />;

  // Aggregate progress across all "downloading" events (each layer can be its own digest)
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
  const isError = phase === 'error' || sse.phase === 'error';
  const isDone = phase === 'success';

  // Map phase → percent. Most of the bar is the download.
  let percent = 0;
  if (phase === 'pulling manifest') percent = 1;
  else if (phase === 'downloading') percent = 5 + downloadPct * 0.90;
  else if (phase === 'verifying sha256 digest') percent = 96;
  else if (phase === 'writing manifest' || phase === 'removing any unused layers') percent = 98;
  else if (phase === 'success') percent = 100;
  else if (isError) percent = 0;

  return (
    <div>
      <StepHeader
        step="04"
        title="Pull the model."
        subtitle="Lucy needs her weights. This is a big download (a few GB) — pick a tag and grab a coffee."
      />

      {!started && (
        <div className="glass p-7 animate-slide-up space-y-5">
          <div>
            <div className="text-[11px] uppercase tracking-[0.22em] text-zinc-500 mb-2">Model to pull</div>
            <select
              value={pick}
              onChange={(e) => setPick(e.target.value)}
              className="w-full font-mono text-sm bg-black/40 border border-white/[0.06] rounded-xl px-4 py-3 focus:outline-none focus:border-violet-400/40"
            >
              <option value={rec.model_id}>{rec.model_id}  ← recommended</option>
              {rec.alternatives.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
            <p className="text-[12px] text-zinc-500 mt-2">
              On a slow connection or for a faster smoke-test, pick the <span className="font-mono">1.5b</span> alternative.
            </p>
          </div>
          <button onClick={() => setStarted(true)} className="btn-primary">
            Pull model
            <ArrowRightIcon size={16} />
          </button>
        </div>
      )}

      {started && (
        <div className="glass p-7 animate-slide-up space-y-5">
          <Progress
            percent={percent}
            phase={phase === 'idle' ? undefined : phase}
            label={
              phase === 'downloading' ? `Downloading ${byDigest.size} layer${byDigest.size > 1 ? 's' : ''}…`
              : phase === 'success' ? 'Model ready.'
              : isError ? (last && 'message' in last ? last.message : 'Pull failed.') ?? 'Pull failed.'
              : phase === 'idle' ? 'Connecting…'
              : (last as { status: string })?.status ?? 'Working…'
            }
            byteReadout={totalBytes > 0 ? `${fmtBytes(doneBytes)} / ${fmtBytes(totalBytes)}` : undefined}
            tone={isError ? 'error' : isDone ? 'success' : 'brand'}
          />

          {isDone && (
            <div className="flex items-center justify-between pt-2 border-t border-white/[0.05]">
              <span className="flex items-center gap-2 text-sm text-emerald-300">
                <CheckIcon size={14} /> {pick}
              </span>
              <button onClick={() => navigate('/wizard/github')} className="btn-primary">
                Connect GitHub <ArrowRightIcon size={16} />
              </button>
            </div>
          )}

          {isError && (
            <div className="flex items-center justify-between pt-2 border-t border-white/[0.05]">
              <span className="flex items-center gap-2 text-sm text-rose-300">
                <AlertIcon size={14} /> Pull failed — is Ollama running?
              </span>
              <button onClick={() => { setStarted(false); setTimeout(() => setStarted(true), 50); }} className="btn-primary">
                Retry
              </button>
            </div>
          )}
        </div>
      )}

      {!started && (
        <div className="mt-10 flex justify-between items-center animate-slide-up">
          <Link to="/wizard/install" className="btn-ghost"><ArrowLeftIcon size={14} /> Back</Link>
        </div>
      )}
    </div>
  );
}
