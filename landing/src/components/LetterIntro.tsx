export function LetterIntro() {
  return (
    <section
      id="intro"
      className="letter-intro relative flex min-h-[88vh] items-center justify-center overflow-hidden"
    >
      {/* radial haze behind the letter */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(45% 45% at 50% 45%, rgba(139,92,246,0.20), transparent 70%), radial-gradient(35% 35% at 50% 55%, rgba(217,70,239,0.14), transparent 70%)',
        }}
      />

      <div className="flex flex-col items-center">
        <div className="letter-l">
          <svg
            viewBox="0 0 220 300"
            className="block h-[44vh] max-h-[460px] min-h-[260px] w-auto"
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
                <path d="M40 30 L82 30 L82 222 L186 222 L186 264 L40 264 Z" />
              </clipPath>
            </defs>

            <g clipPath="url(#li-clip)">
              {/* filled L */}
              <path
                d="M40 30 L82 30 L82 222 L186 222 L186 264 L40 264 Z"
                fill="url(#li-grad)"
              />
              {/* sheen rectangle that slides across, clipped to the L */}
              <g className="letter-l-sheen">
                <rect
                  x="-80"
                  y="-30"
                  width="60"
                  height="360"
                  fill="url(#li-sheen)"
                />
              </g>
            </g>

            {/* hairline rim for extra crispness against the dark bg */}
            <path
              d="M40 30 L82 30 L82 222 L186 222 L186 264 L40 264 Z"
              fill="none"
              stroke="rgba(255,255,255,0.10)"
              strokeWidth="0.8"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <div className="letter-l-caption mt-10 text-center">
          <div className="font-mono text-[10.5px] uppercase tracking-[0.42em] text-zinc-500">
            meet
          </div>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            <span className="gradient-text">Lucy.</span>
          </h2>
        </div>
      </div>

      <a
        href="#features"
        aria-label="Scroll to features"
        className="letter-l-hint absolute bottom-8 left-1/2 -translate-x-1/2 text-zinc-500 transition-colors hover:text-zinc-300"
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
