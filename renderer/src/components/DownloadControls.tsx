import { PauseIcon, PlayIcon, XIcon, DownloadIcon } from '../icons';

export type DownloadState = 'idle' | 'running' | 'paused' | 'complete' | 'error';

type Props = {
  state: DownloadState;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
};

export function DownloadControls({ state, onStart, onPause, onResume, onStop }: Props) {
  if (state === 'idle') {
    return (
      <button onClick={onStart} className="btn-primary">
        <DownloadIcon size={16} /> Start download
      </button>
    );
  }

  if (state === 'complete') return null;

  return (
    <div className="flex items-center gap-2">
      {state === 'running' && (
        <button
          onClick={onPause}
          className="btn-ghost !py-2 !px-3"
          aria-label="Pause download"
          title="Pause — partial blobs stay on disk"
        >
          <PauseIcon size={14} /> Pause
        </button>
      )}
      {state === 'paused' && (
        <button
          onClick={onResume}
          className="btn-primary !py-2 !px-3"
          aria-label="Resume download"
        >
          <PlayIcon size={14} /> Resume
        </button>
      )}
      {state === 'error' && (
        <button onClick={onResume} className="btn-primary !py-2 !px-3">
          <PlayIcon size={14} /> Retry
        </button>
      )}
      <button
        onClick={onStop}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12px] font-medium border text-rose-300 border-rose-400/20 bg-rose-500/[0.06] hover:bg-rose-500/[0.12] hover:border-rose-400/40 transition-colors"
        aria-label="Stop and return to model selection"
        title="Stop — return to model picker. Partial blobs stay on disk."
      >
        <XIcon size={14} /> Stop
      </button>
    </div>
  );
}
