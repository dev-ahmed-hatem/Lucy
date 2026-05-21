import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useSSE } from '../hooks/useSSE';
import { StepHeader } from '../components/StepHeader';
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, AlertIcon, CopyIcon } from '../icons';

type GhStatus = { gh_installed: boolean; authenticated: boolean };
type AuthEvent = {
  phase: 'starting' | 'code' | 'waiting' | 'authenticated' | 'error' | 'timeout';
  message: string;
  detail?: { code?: string; verification_url?: string };
};

export function WizardGitHub() {
  const [status, setStatus] = useState<GhStatus | null>(null);
  const [installing, setInstalling] = useState(false);
  const [installError, setInstallError] = useState<string | null>(null);
  const [authStarted, setAuthStarted] = useState(false);
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();

  const refreshStatus = () =>
    api<GhStatus>('/wizard/github/status').then(setStatus);

  useEffect(() => { refreshStatus(); }, []);

  const installGh = async () => {
    setInstalling(true);
    setInstallError(null);
    try {
      await api<unknown>('/wizard/install/gh');
      await refreshStatus();
    } catch (e) {
      setInstallError(String(e));
    } finally {
      setInstalling(false);
    }
  };

  const sse = useSSE<AuthEvent>('/wizard/github/login', { enabled: authStarted });

  // Find the device code event in the stream
  const codeEvent = sse.events.find((e) => e.phase === 'code');
  const code = codeEvent?.detail?.code;
  const verifyUrl = codeEvent?.detail?.verification_url ?? 'https://github.com/login/device';

  const lastPhase = sse.last?.phase;
  const isAuthenticated = lastPhase === 'authenticated' || status?.authenticated;
  const isError = lastPhase === 'error' || lastPhase === 'timeout';

  // Auto-refresh status on auth success
  useEffect(() => {
    if (lastPhase === 'authenticated') refreshStatus();
  }, [lastPhase]);

  const copy = async () => {
    if (!code) return;
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div>
      <StepHeader
        step="05"
        title="Connect GitHub."
        subtitle="Lets Lucy open pull requests, comment on issues, and clone private repos. Optional — you can skip and add this later."
      />

      {isAuthenticated ? (
        <div className="glass p-7 animate-slide-up">
          <div className="flex items-center gap-4">
            <span className="h-10 w-10 rounded-xl bg-emerald-500/10 border border-emerald-400/20 text-emerald-300 flex items-center justify-center">
              <CheckIcon size={18} />
            </span>
            <div className="flex-1">
              <div className="font-medium">Signed in to GitHub.</div>
              <div className="text-sm text-zinc-500">Lucy can now run <code className="font-mono text-zinc-300">gh</code> on your behalf.</div>
            </div>
          </div>
        </div>
      ) : !status ? (
        <div className="text-zinc-400 text-sm">Checking GitHub CLI…</div>
      ) : !status.gh_installed ? (
        <div className="glass p-7 animate-slide-up space-y-5">
          <div>
            <div className="font-medium">GitHub CLI isn't installed yet.</div>
            <p className="text-sm text-zinc-400 mt-1">
              Lucy will install it via <code className="font-mono text-zinc-300">winget</code>. Windows will ask for permission — that's expected.
            </p>
          </div>
          {installError && (
            <pre className="text-[11px] text-rose-300/90 bg-rose-500/[0.06] border border-rose-400/20 rounded-lg p-3 whitespace-pre-wrap font-mono">{installError}</pre>
          )}
          <div className="flex items-center justify-between">
            <Link to="/wizard/apikeys" className="btn-ghost">Skip for now</Link>
            <button onClick={installGh} disabled={installing} className="btn-primary">
              {installing ? 'Installing…' : 'Install GitHub CLI'}
            </button>
          </div>
        </div>
      ) : !authStarted ? (
        <div className="glass p-7 animate-slide-up space-y-5">
          <div>
            <div className="font-medium">Sign in with your GitHub account.</div>
            <p className="text-sm text-zinc-400 mt-1">
              We'll generate a one-time code. You'll enter it at <span className="font-mono text-zinc-300">github.com/login/device</span> and approve it from your browser.
            </p>
          </div>
          <div className="flex items-center justify-between">
            <Link to="/wizard/apikeys" className="btn-ghost">Skip for now</Link>
            <button onClick={() => setAuthStarted(true)} className="btn-primary">
              Start sign-in
              <ArrowRightIcon size={16} />
            </button>
          </div>
        </div>
      ) : (
        <div className="glass p-7 animate-slide-up space-y-6">
          {code ? (
            <div className="space-y-4">
              <div className="text-[11px] uppercase tracking-[0.22em] text-zinc-500">Your one-time code</div>
              <div className="flex items-center gap-3">
                <div className="flex-1 font-mono text-3xl tracking-[0.18em] text-zinc-100 bg-black/40 border border-white/[0.06] rounded-xl px-5 py-4">
                  {code}
                </div>
                <button onClick={copy} className="btn-ghost h-full px-4">
                  <CopyIcon size={14} />
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="flex items-center justify-between">
                <a
                  href={verifyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary"
                >
                  Open GitHub <ArrowRightIcon size={16} />
                </a>
                <span className="flex items-center gap-2 text-sm text-zinc-400">
                  <span className="dot bg-violet-400 animate-pulse-soft" />
                  Waiting for approval…
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 text-zinc-400">
              <span className="dot bg-violet-400 animate-pulse-soft" />
              <span>{sse.last?.message ?? 'Talking to GitHub…'}</span>
            </div>
          )}

          {isError && (
            <div className="pt-3 border-t border-white/[0.05] flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm text-rose-300">
                <AlertIcon size={14} /> {sse.last?.message ?? 'Sign-in failed.'}
              </span>
              <button
                onClick={() => { setAuthStarted(false); setTimeout(() => setAuthStarted(true), 50); }}
                className="btn-primary"
              >
                Retry
              </button>
            </div>
          )}
        </div>
      )}

      <div className="mt-10 flex justify-between items-center animate-slide-up">
        <Link to="/wizard/model" className="btn-ghost">
          <ArrowLeftIcon size={14} /> Back
        </Link>
        <button onClick={() => navigate('/wizard/apikeys')} className="btn-primary">
          {isAuthenticated ? 'Next' : 'Skip for now'} <ArrowRightIcon size={16} />
        </button>
      </div>
    </div>
  );
}
