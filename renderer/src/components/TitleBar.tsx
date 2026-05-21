import { useEffect, useState } from 'react';
import {
  LucyMark,
  MinimizeWinIcon,
  MaximizeWinIcon,
  RestoreWinIcon,
  CloseWinIcon,
} from '../icons';

/**
 * Custom titlebar rendered at the top of the app.
 *
 * Left half is a drag region with the Lucy mark + wordmark.
 * Right half is no-drag and hosts minimize / maximize-or-restore / close.
 *
 * Hides itself entirely when not running inside Electron (no `window.lucy.window`).
 * That way the renderer still works in a plain browser tab during dev.
 */
export function TitleBar() {
  const ctrl = typeof window !== 'undefined' ? window.lucy?.window : undefined;
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    if (!ctrl) return;
    ctrl.isMaximized().then(setIsMaximized).catch(() => {});
    const unsubscribe = ctrl.onMaximizeChanged(setIsMaximized);
    return () => { unsubscribe(); };
  }, [ctrl]);

  if (!ctrl) return null;

  const toggle = async () => {
    const next = await ctrl.toggleMaximize();
    setIsMaximized(!!next);
  };

  return (
    <header
      className="drag-region shrink-0 h-9 flex items-center justify-between border-b border-white/[0.05] bg-ink-900/40 backdrop-blur-xl select-none"
      onDoubleClick={toggle}
    >
      {/* Brand strip — entirely draggable */}
      <div className="flex items-center gap-2 pl-3 pr-2 h-full">
        <LucyMark size={16} />
        <span className="text-[12px] font-medium tracking-tight text-zinc-200">
          Lucy
        </span>
        <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-600 ml-2">
          coding agent
        </span>
      </div>

      {/* Window controls — no-drag so clicks actually register */}
      <div className="no-drag flex items-stretch h-full">
        <WindowButton onClick={() => ctrl.minimize()} aria-label="Minimize">
          <MinimizeWinIcon size={11} />
        </WindowButton>

        <WindowButton onClick={toggle} aria-label={isMaximized ? 'Restore' : 'Maximize'}>
          {isMaximized ? <RestoreWinIcon size={11} /> : <MaximizeWinIcon size={11} />}
        </WindowButton>

        <WindowButton onClick={() => ctrl.close()} aria-label="Close" danger>
          <CloseWinIcon size={11} />
        </WindowButton>
      </div>
    </header>
  );
}

function WindowButton({
  onClick, children, danger, ...rest
}: {
  onClick: () => void;
  children: React.ReactNode;
  danger?: boolean;
  'aria-label': string;
}) {
  return (
    <button
      onClick={onClick}
      className={
        'h-full w-12 inline-flex items-center justify-center transition-colors text-zinc-400 ' +
        (danger
          ? 'hover:bg-rose-500/90 hover:text-white active:bg-rose-600/90'
          : 'hover:bg-white/[0.06] hover:text-zinc-100 active:bg-white/[0.10]')
      }
      {...rest}
    >
      {children}
    </button>
  );
}
