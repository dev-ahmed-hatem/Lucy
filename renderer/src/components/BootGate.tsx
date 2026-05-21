import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api';

type Status = { complete: boolean; state: unknown };

/**
 * On every Lucy launch, ask the backend whether the wizard has been finished
 * (`%APPDATA%/Lucy/wizard-complete.json`). If yes, route the user straight to
 * /chat the first time they hit a wizard URL. If no, leave the wizard intact.
 *
 * The check happens once per app launch — after the initial decision, the user
 * is free to navigate back into the wizard manually (e.g. via Settings →
 * "Re-run setup", whenever we ship that).
 *
 * Renders a tiny loading veil for the moment between mount and the status
 * answer to avoid a flash of the wizard before we redirect.
 */
export function BootGate({ children }: { children: React.ReactNode }) {
  const [resolved, setResolved] = useState(false);
  const [didRedirect, setDidRedirect] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();

  useEffect(() => {
    let cancelled = false;
    api<Status>('/wizard/status')
      .then((s) => {
        if (cancelled) return;
        // Only redirect if we landed on a wizard URL — preserve deep links
        // like /chat (e.g. from Electron deep-link handling, or the CLI
        // opening the GUI to a specific session later).
        if (s.complete && loc.pathname.startsWith('/wizard')) {
          nav('/chat', { replace: true });
          setDidRedirect(true);
        }
      })
      .catch(() => {
        // Backend not reachable yet — let the page render. The existing
        // BackendError component will surface the issue.
      })
      .finally(() => {
        if (!cancelled) setResolved(true);
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!resolved && !didRedirect) {
    return (
      <div className="h-screen w-screen flex items-center justify-center text-zinc-500 text-sm">
        <span className="dot bg-violet-400 animate-pulse-soft mr-2" /> Loading…
      </div>
    );
  }

  return <>{children}</>;
}
