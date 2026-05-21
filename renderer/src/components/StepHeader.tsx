type Props = {
  step: string;
  title: string;
  subtitle: string;
};

export function StepHeader({ step, title, subtitle }: Props) {
  return (
    <header className="mb-10 animate-slide-up">
      <div className="flex items-center gap-3 mb-4">
        <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-zinc-500">
          Step {step}
        </span>
        <span className="h-px flex-1 bg-gradient-to-r from-white/[0.12] to-transparent" />
      </div>
      <h1 className="text-4xl font-semibold tracking-tight gradient-text leading-[1.05]">
        {title}
      </h1>
      <p className="mt-3 text-zinc-400 max-w-xl leading-relaxed">{subtitle}</p>
    </header>
  );
}
