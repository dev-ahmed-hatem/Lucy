import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="container-page flex min-h-[70vh] flex-col items-center justify-center text-center">
      <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-500">404</div>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">
        <span className="gradient-text">Lost in the workspace.</span>
      </h1>
      <p className="mt-3 max-w-md text-zinc-400">
        That page is not in the index. Head back home — Lucy is waiting.
      </p>
      <Link href="/" className="btn-primary mt-7">
        Take me home
      </Link>
    </main>
  );
}
