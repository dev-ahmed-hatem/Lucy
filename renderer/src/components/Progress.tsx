type Props = {
  percent: number;          // 0–100
  phase?: string;           // small chip on the right (e.g. "downloading", "verifying")
  label?: string;           // line of context underneath ("Downloading inference engine…")
  byteReadout?: string;     // optional "120 MB / 4.8 GB" type line
  tone?: 'brand' | 'success' | 'error';
};

export function Progress({ percent, phase, label, byteReadout, tone = 'brand' }: Props) {
  const pct = Math.max(0, Math.min(100, Math.round(percent)));

  const fill = tone === 'success'
    ? 'bg-gradient-to-r from-emerald-400 to-teal-400'
    : tone === 'error'
      ? 'bg-gradient-to-r from-rose-500 to-orange-500'
      : 'bg-gradient-brand';

  const phaseChip = tone === 'error'
    ? 'bg-rose-500/15 text-rose-300 border-rose-400/20'
    : tone === 'success'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/20'
      : 'bg-violet-500/15 text-violet-200 border-violet-400/20';

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-4">
        <div className="min-w-0 truncate text-sm text-zinc-300">{label}</div>
        <div className="flex items-center gap-2 shrink-0">
          {phase && (
            <span className={'text-[10px] uppercase tracking-wider font-mono px-2 py-0.5 rounded-md border ' + phaseChip}>
              {phase}
            </span>
          )}
          <span className="font-mono text-sm text-zinc-100 tabular-nums">{pct}%</span>
        </div>
      </div>

      <div className="relative h-2 rounded-full overflow-hidden bg-white/[0.05] border border-white/[0.05]">
        <div
          className={'absolute inset-y-0 left-0 ' + fill + ' transition-[width] duration-200 ease-out'}
          style={{ width: pct + '%' }}
        />
        {/* glowing tip */}
        <div
          className="absolute top-1/2 -translate-y-1/2 h-3 w-3 rounded-full bg-fuchsia-300 blur-[6px] opacity-70 transition-[left] duration-200 ease-out"
          style={{ left: `calc(${pct}% - 6px)`, display: tone === 'brand' && pct > 0 && pct < 100 ? 'block' : 'none' }}
        />
      </div>

      {byteReadout && (
        <div className="text-[11px] font-mono text-zinc-500">{byteReadout}</div>
      )}
    </div>
  );
}

export function fmtBytes(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(v < 10 && i > 0 ? 1 : 0)} ${units[i]}`;
}
