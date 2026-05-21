import { SITE } from '@/lib/seo';

export function Footer() {
  return (
    <footer className="container-page border-t border-white/[0.06] py-12">
      <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/lucy-mark.svg" alt="" className="h-9 w-9" />
          <div>
            <div className="text-sm font-semibold text-zinc-100">lucy</div>
            <div className="text-xs text-zinc-500">Local AI coding agent · MIT licensed</div>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-zinc-400">
          <a href="#features" className="hover:text-zinc-100 transition-colors">
            Features
          </a>
          <a href="#how-it-works" className="hover:text-zinc-100 transition-colors">
            How it works
          </a>
          <a href="#providers" className="hover:text-zinc-100 transition-colors">
            Providers
          </a>
          <a href="#faq" className="hover:text-zinc-100 transition-colors">
            FAQ
          </a>
          <a
            href={SITE.github}
            target="_blank"
            rel="noreferrer"
            className="hover:text-zinc-100 transition-colors"
          >
            GitHub
          </a>
          <a
            href="https://opensource.org/licenses/MIT"
            target="_blank"
            rel="noreferrer"
            className="hover:text-zinc-100 transition-colors"
          >
            License
          </a>
        </nav>
      </div>

      <div className="mt-8 flex flex-col gap-2 text-xs text-zinc-600 md:flex-row md:items-center md:justify-between">
        <div>© 2026 Lucy. Built with Next.js + Tailwind.</div>
        <div className="font-mono uppercase tracking-[0.18em]">v0.0.1 · public alpha</div>
      </div>
    </footer>
  );
}
