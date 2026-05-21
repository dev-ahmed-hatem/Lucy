import { CheckIcon, SparkleIcon, AlertIcon, DownloadIcon } from '../icons';

export type ModelOption = {
  model_id: string;
  params_b: number;
  quant: string;
  estimated_vram_gb: number;
  expected_tok_per_sec: number;
  mode: 'gpu' | 'cpu' | 'partial-offload';
  download_size_gb: number;
  rationale: string;
  drawback: string | null;
};

export type InstallStatus = 'installed' | 'partial' | 'absent' | 'unknown';

type Props = {
  option: ModelOption;
  recommended: boolean;
  selected: boolean;
  status: InstallStatus;
  partialBytesGb?: number;  // only when status === 'partial'
  onSelect: () => void;
};

export function ModelCard({ option, recommended, selected, status, partialBytesGb, onSelect }: Props) {
  return (
    <button
      onClick={onSelect}
      aria-pressed={selected}
      className={
        'group w-full text-left rounded-2xl border transition-all duration-200 relative overflow-hidden ' +
        (selected
          ? recommended
            ? 'border-violet-400/40 bg-gradient-brand-soft shadow-glow'
            : 'border-violet-400/30 bg-white/[0.04] shadow-glow-sm'
          : recommended
            ? 'border-violet-400/20 bg-glass hover:border-violet-400/40 hover:bg-white/[0.04]'
            : 'border-white/[0.07] bg-glass hover:border-white/[0.14] hover:bg-white/[0.03]')
      }
    >
      {recommended && (
        <span className="absolute top-3 right-3 text-[10px] uppercase tracking-[0.22em] text-violet-200 font-mono">
          ★ Recommended
        </span>
      )}

      <div className="p-6 space-y-4">
        {/* Header */}
        <div className="flex items-start gap-3">
          <span
            className={
              'shrink-0 h-9 w-9 rounded-xl flex items-center justify-center ' +
              (selected
                ? 'bg-gradient-brand text-white shadow-glow-sm'
                : 'bg-white/[0.04] border border-white/[0.08] text-zinc-400 group-hover:text-zinc-200')
            }
          >
            {selected ? <CheckIcon size={16} /> : <SparkleIcon size={16} />}
          </span>
          <div className="flex-1 min-w-0">
            <div className="font-mono text-base text-zinc-100 break-all">{option.model_id}</div>
            <div className="text-[12px] text-zinc-400 mt-1 leading-relaxed">{option.rationale}</div>
          </div>
          <StatusBadge status={status} partialBytesGb={partialBytesGb} />
        </div>

        {/* Stat grid */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 text-sm">
          <Stat label="Parameters"   value={`${option.params_b}B`} />
          <Stat label="Quantization" value={option.quant} mono />
          <Stat label="VRAM use"     value={`~${option.estimated_vram_gb} GB`} />
          <Stat label="Throughput"   value={`~${option.expected_tok_per_sec} tok/s`} />
          <Stat label="Download"     value={`${option.download_size_gb} GB`} icon={<DownloadIcon size={11} />} />
        </div>

        {/* Mode chip */}
        <div className="flex items-center gap-2">
          <ModeChip mode={option.mode} />
        </div>

        {/* Drawback (only when selected and present) */}
        {selected && option.drawback && (
          <div className="flex items-start gap-2 text-[12px] px-3 py-2 rounded-xl border border-amber-400/20 bg-amber-500/[0.06] text-amber-200">
            <AlertIcon size={14} className="mt-0.5 shrink-0" />
            <span>{option.drawback}</span>
          </div>
        )}
      </div>
    </button>
  );
}

function Stat({ label, value, mono, icon }: { label: string; value: string; mono?: boolean; icon?: React.ReactNode }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-[0.18em] text-zinc-500">{label}</div>
      <div className={'mt-1 text-zinc-100 font-medium flex items-center gap-1.5 ' + (mono ? 'font-mono text-[13px]' : '')}>
        {icon}
        {value}
      </div>
    </div>
  );
}

function ModeChip({ mode }: { mode: ModelOption['mode'] }) {
  const map = {
    gpu: { label: 'GPU', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/20' },
    cpu: { label: 'CPU', cls: 'bg-amber-500/15 text-amber-300 border-amber-400/20' },
    'partial-offload': { label: 'Partial offload', cls: 'bg-violet-500/15 text-violet-300 border-violet-400/20' },
  } as const;
  const m = map[mode];
  return (
    <span className={'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-mono uppercase tracking-wider ' + m.cls}>
      <span className="dot bg-current" /> {m.label}
    </span>
  );
}

function StatusBadge({ status, partialBytesGb }: { status: InstallStatus; partialBytesGb?: number }) {
  if (status === 'unknown') return null;
  const map = {
    installed: { label: 'Installed', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/20' },
    partial:   { label: partialBytesGb ? `Partial · ${partialBytesGb} GB` : 'Partial', cls: 'bg-violet-500/15 text-violet-300 border-violet-400/20' },
    absent:    { label: 'Not downloaded', cls: 'bg-white/[0.04] text-zinc-500 border-white/[0.08]' },
  } as const;
  const m = map[status];
  return (
    <span className={'shrink-0 text-[10px] font-mono uppercase tracking-wider px-2 py-1 rounded-md border ' + m.cls}>
      {m.label}
    </span>
  );
}
