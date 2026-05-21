import { Reveal } from './Reveal';
import { SITE } from '@/lib/seo';

const targets = [
  { os: 'Windows', href: SITE.download.windows, sub: 'NSIS · ~110 MB', primary: true },
  { os: 'macOS', href: SITE.download.macos, sub: '.dmg · soon' },
  { os: 'Linux', href: SITE.download.linux, sub: 'AppImage · soon' },
];

export function DownloadCTA() {
  return (
    <section id="download" className="container-page section-pad">
      <Reveal>
        <div className="glass relative overflow-hidden p-10 sm:p-14">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-0 opacity-80"
            style={{
              background:
                'radial-gradient(60% 60% at 80% 20%, rgba(139,92,246,0.18), transparent 70%), radial-gradient(60% 60% at 10% 90%, rgba(217,70,239,0.16), transparent 70%)',
            }}
          />
          <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[1fr_auto]">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                <span className="gradient-text">Ready when you are.</span>
              </h2>
              <p className="mt-3 max-w-xl text-zinc-400">
                Download Lucy, run the wizard, and have a working local coding agent before your
                coffee goes cold. No account. No card. No catch.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              {targets.map((t) =>
                t.primary ? (
                  <a key={t.os} href={t.href} download className="btn-primary">
                    <OsIcon os={t.os} />
                    Download for {t.os}
                  </a>
                ) : (
                  <a key={t.os} href={t.href} className="btn-ghost">
                    <OsIcon os={t.os} />
                    {t.os}
                    <span className="ml-1 font-mono text-[10.5px] uppercase tracking-[0.18em] text-zinc-500">
                      {t.sub}
                    </span>
                  </a>
                ),
              )}
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function OsIcon({ os }: { os: string }) {
  if (os === 'Windows') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
        <path fill="currentColor" d="M3 5.5 11 4.4v7.1H3V5.5Zm0 7h8v7.1L3 18.5v-6ZM12 4.3 22 3v8.5H12V4.3ZM12 12.5h10V21l-10-1.3v-7.2Z" />
      </svg>
    );
  }
  if (os === 'macOS') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
        <path
          fill="currentColor"
          d="M16.4 12.7c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.2-2.8.9-3.5.9-.7 0-1.9-.8-3.1-.8-1.6 0-3 .9-3.9 2.4-1.7 2.9-.4 7.2 1.2 9.5.8 1.2 1.7 2.5 2.9 2.4 1.2 0 1.6-.7 3-.7s1.8.8 3 .7c1.2 0 2-1.2 2.8-2.3.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.5-.9-2.5-3.9zM14.1 5.7c.6-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1.1.1 2.2-.6 2.8-1.4z"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path
        fill="currentColor"
        d="M12 2c-1.4 0-2.5 1.2-2.5 2.7 0 .8.3 1.4.6 1.9-1.4 1-2.6 3-2.6 6.7 0 1 .2 1.9.5 2.8-.8.8-1.6 2.1-1.8 3-.2 1 0 1.7.6 2.1.7.4 1.7.4 2.6-.2.5 1 1.6 1.7 3 1.7h.4c1.4 0 2.5-.7 3-1.7.9.6 1.9.6 2.6.2.6-.4.8-1.1.6-2.1-.2-.9-1-2.2-1.8-3 .3-.9.5-1.8.5-2.8 0-3.7-1.2-5.7-2.6-6.7.3-.5.6-1.1.6-1.9C14.5 3.2 13.4 2 12 2zm0 4c-.5 0-.9-.4-.9-.9s.4-.9.9-.9.9.4.9.9-.4.9-.9.9z"
      />
    </svg>
  );
}
