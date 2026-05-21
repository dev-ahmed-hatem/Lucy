import { SITE } from '@/lib/seo';
import { softwareApplicationLd } from '@/lib/jsonld';

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* slow gradient pan glow behind hero — sits underneath everything */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[120%] animate-gradient-pan opacity-60"
        style={{
          background:
            'radial-gradient(60% 50% at 70% 20%, rgba(139,92,246,0.22), transparent 60%), radial-gradient(50% 40% at 20% 80%, rgba(217,70,239,0.18), transparent 60%)',
          backgroundSize: '200% 200%',
        }}
      />

      <div className="container-page pt-20 pb-16 sm:pt-28 sm:pb-24">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
          <div className="animate-fade-in">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-xs text-zinc-300">
              <span className="dot animate-pulse-soft bg-accent-fuchsia" />
              <span className="font-mono uppercase tracking-[0.18em] text-[10.5px] text-zinc-400">
                v0.0.1 · public alpha
              </span>
            </div>

            <h1 className="text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              <span className="gradient-text">Your local AI coding agent.</span>
              <br />
              <span className="text-zinc-300">Free, private, fast.</span>
            </h1>

            <p className="mt-6 max-w-xl text-base text-zinc-400 sm:text-lg">
              Lucy reads your repos, refactors codebases, writes tests, and pushes commits — driven
              by a local LLM on your machine. No subscription. No telemetry. No cloud lock-in.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a href={SITE.download.windows} className="btn-primary" download>
                <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
                  <path
                    fill="currentColor"
                    d="M3 5.5 11 4.4v7.1H3V5.5Zm0 7h8v7.1L3 18.5v-6ZM12 4.3 22 3v8.5H12V4.3ZM12 12.5h10V21l-10-1.3v-7.2Z"
                  />
                </svg>
                Download for Windows
              </a>
              <a href={SITE.github} target="_blank" rel="noreferrer" className="btn-ghost">
                <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
                  <path
                    fill="currentColor"
                    d="M12 .5a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1.1-.8.1-.8.1-.8 1.3.1 2 1.3 2 1.3 1.1 1.9 3 1.4 3.7 1 .1-.8.4-1.4.8-1.7-2.7-.3-5.5-1.3-5.5-6 0-1.3.5-2.4 1.2-3.3-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.4 11.4 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.7.2 2.9.1 3.2.8.9 1.2 2 1.2 3.3 0 4.7-2.8 5.7-5.5 6 .4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5Z"
                  />
                </svg>
                View on GitHub
              </a>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              <span className="font-mono uppercase tracking-[0.18em]">also for</span>
              <a
                href={SITE.download.macos}
                className="rounded-full border border-white/[0.06] bg-white/[0.02] px-3 py-1 hover:border-white/[0.12] hover:text-zinc-200 transition-colors"
              >
                macOS
              </a>
              <a
                href={SITE.download.linux}
                className="rounded-full border border-white/[0.06] bg-white/[0.02] px-3 py-1 hover:border-white/[0.12] hover:text-zinc-200 transition-colors"
              >
                Linux
              </a>
              <span className="ml-2 text-zinc-600">·</span>
              <span>~110 MB installer · ~5 GB model on first launch</span>
            </div>
          </div>

          {/* Hero illustration — a glass-framed "Lucy chat" mockup */}
          <div className="animate-fade-in [animation-delay:120ms]">
            <HeroMockup />
          </div>
        </div>
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareApplicationLd()) }}
      />
    </section>
  );
}

function HeroMockup() {
  return (
    <div className="glass relative overflow-hidden p-4 shadow-glow">
      {/* faux titlebar */}
      <div className="mb-3 flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-white/[0.12]" />
        <span className="h-2.5 w-2.5 rounded-full bg-white/[0.12]" />
        <span className="h-2.5 w-2.5 rounded-full bg-white/[0.12]" />
        <span className="ml-3 font-mono text-[10.5px] uppercase tracking-[0.2em] text-zinc-500">
          lucy · workspace/agent
        </span>
      </div>

      <div className="space-y-3">
        {/* user bubble */}
        <div className="ml-auto max-w-[88%] rounded-2xl bg-gradient-brand-soft px-4 py-2.5 text-[13.5px] text-zinc-100">
          Refactor <span className="font-mono text-brand-400">auth.py</span> to use the new session
          token format and add tests.
        </div>

        {/* agent bubble: plan */}
        <div className="max-w-[92%] rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-[13.5px] text-zinc-300">
          <div className="mb-2 flex items-center gap-2 text-[10.5px] uppercase tracking-[0.2em] text-zinc-500">
            <span className="dot bg-accent-violet animate-pulse-soft" />
            plan
          </div>
          <ul className="space-y-1.5 text-zinc-300">
            <li>1. Read <span className="font-mono text-brand-400">backend/app/auth.py</span></li>
            <li>2. Update token serializer + signature check</li>
            <li>3. Generate <span className="font-mono text-brand-400">tests/test_auth.py</span></li>
            <li>4. Run pytest, report diffs</li>
          </ul>
        </div>

        {/* tool call card */}
        <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] px-3 py-2.5 font-mono text-[11.5px] text-emerald-200">
          <div className="flex items-center gap-2">
            <span className="dot bg-emerald-400" />
            <span className="uppercase tracking-[0.18em] text-emerald-300/80">edit</span>
            <span className="text-zinc-400">backend/app/auth.py</span>
          </div>
          <pre className="mt-1.5 text-[11px] leading-snug text-emerald-200/90">
{`+ from .session import sign_session
+ def issue_token(user):
+     return sign_session({"uid": user.id})`}
          </pre>
        </div>

        {/* agent reply: done */}
        <div className="max-w-[80%] rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-2.5 text-[13.5px] text-zinc-300">
          Done — 1 file edited, 4 tests added, all green.{' '}
          <span className="text-emerald-300">pytest 8/8 passed</span>.
        </div>
      </div>

      {/* glow underlay */}
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-accent-fuchsia/20 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -left-16 h-64 w-64 rounded-full bg-accent-violet/20 blur-3xl"
      />
    </div>
  );
}
