export function LetterIntro() {
  return (
    <section
      id="intro"
      className="letter-intro relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-4 py-16 sm:py-20"
    >
      {/* radial haze behind the wordmark */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(45% 45% at 50% 45%, rgba(139,92,246,0.22), transparent 70%), radial-gradient(35% 35% at 50% 60%, rgba(217,70,239,0.16), transparent 70%)',
        }}
      />

      {/* faint grid texture so the section never reads as "empty" */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.6) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage:
            'radial-gradient(60% 50% at 50% 50%, black 30%, transparent 80%)',
          WebkitMaskImage:
            'radial-gradient(60% 50% at 50% 50%, black 30%, transparent 80%)',
        }}
      />

      <div className="flex flex-col items-center text-center">
        {/* Logo orb with halo + ring */}
        <div className="li-logo relative flex h-20 w-20 items-center justify-center sm:h-24 sm:w-24 md:h-28 md:w-28">
          <span aria-hidden className="li-logo-halo absolute inset-[-30%] rounded-full" />
          <span aria-hidden className="li-logo-ring absolute inset-0 rounded-full" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/lucy-mark.svg"
            alt=""
            className="li-logo-img relative h-full w-full drop-shadow-[0_0_22px_rgba(168,85,247,0.55)]"
          />
        </div>

        {/* "meet" eyebrow */}
        <div className="li-meet mt-6 font-mono text-[10px] uppercase tracking-[0.46em] text-zinc-500 sm:mt-8 sm:text-[11px]">
          meet
        </div>

        {/* Animated wordmark: L slides left, "ucy" emerges from behind L sliding right */}
        <div
          className="li-wordmark mt-3 inline-flex items-baseline leading-none sm:mt-4"
          style={{ fontSize: 'clamp(120px, 26vw, 240px)' }}
          aria-label="Lucy"
        >
          <svg
            className="li-L block h-[1em] w-auto"
            viewBox="0 0 136 210"
            aria-hidden
          >
            <defs>
              <linearGradient id="li-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#8b5cf6" />
                <stop offset="50%" stopColor="#d946ef" />
                <stop offset="100%" stopColor="#ec4899" />
              </linearGradient>
              <linearGradient id="li-sheen" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="50%" stopColor="#ffffff" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
              <clipPath id="li-clip">
                <path d="M0 0 L40 0 L40 166 L136 166 L136 210 L0 210 Z" />
              </clipPath>
            </defs>

            <g clipPath="url(#li-clip)">
              <path
                d="M0 0 L40 0 L40 166 L136 166 L136 210 L0 210 Z"
                fill="url(#li-grad)"
              />
              <g className="li-L-sheen">
                <rect x="-60" y="-20" width="50" height="260" fill="url(#li-sheen)" />
              </g>
            </g>

            <path
              d="M0 0 L40 0 L40 166 L136 166 L136 210 L0 210 Z"
              fill="none"
              stroke="rgba(255,255,255,0.10)"
              strokeWidth="0.8"
              strokeLinejoin="round"
            />
          </svg>

          <span
            className="li-ucy li-wordmark-fill block font-semibold leading-none tracking-[-0.05em] p-5"
            aria-hidden
          >
            ucy
          </span>
        </div>

        {/* tagline below */}
        <div className="li-tagline mt-5 max-w-md px-4 sm:mt-7">
          <p className="text-sm uppercase tracking-[0.32em] text-zinc-500 sm:text-[13px]">
            Your{' '}
            <span className="gradient-text font-semibold">Coding Agent</span>
          </p>
          <p className="mt-3 text-sm leading-relaxed text-zinc-400 sm:text-base">
            A local-first AI coworker that reads your repos, writes the code,
            and waits for your sign-off.
          </p>
        </div>

        {/* feature pills — keeps the section visually full without crowding the splash */}
        <ul className="li-pills mt-8 flex flex-wrap items-center justify-center gap-2 sm:mt-10">
          {[
            { dot: 'bg-accent-violet', label: 'local-first' },
            { dot: 'bg-accent-fuchsia', label: '$0 costs' },
            { dot: 'bg-accent-pink', label: 'open source' },
          ].map((p) => (
            <li
              key={p.label}
              className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-[10.5px] font-medium uppercase tracking-[0.18em] text-zinc-300 backdrop-blur-sm"
            >
              <span className={`dot ${p.dot}`} />
              {p.label}
            </li>
          ))}
        </ul>
      </div>

      <a
        href="#features"
        aria-label="Scroll to features"
        className="letter-l-hint absolute bottom-6 left-1/2 -translate-x-1/2 text-zinc-500 transition-colors hover:text-zinc-300 sm:bottom-8"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 5v14M5 12l7 7 7-7"
          />
        </svg>
      </a>
    </section>
  );
}
