import { useState } from 'react';
import { FolderOpenIcon } from '../icons';

type Props = {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  title?: string;
};

export function PathPicker({ value, onChange, placeholder, title }: Props) {
  const [busy, setBusy] = useState(false);
  const canBrowse = typeof window !== 'undefined' && typeof window.lucy?.pickFolder === 'function';

  const browse = async () => {
    if (!canBrowse) return;
    setBusy(true);
    try {
      const picked = await window.lucy!.pickFolder!({ title, defaultPath: value || undefined });
      if (picked) onChange(picked);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-stretch gap-2">
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? 'C:\\Path\\To\\Folder'}
        className="flex-1 font-mono text-[13px] bg-black/40 border border-white/[0.06] rounded-xl px-3 py-2 focus:outline-none focus:border-violet-400/40 placeholder:text-zinc-600"
        spellCheck={false}
      />
      {canBrowse && (
        <button
          onClick={browse}
          disabled={busy}
          className="btn-ghost shrink-0"
          title="Open native folder picker"
        >
          <FolderOpenIcon size={14} />
          {busy ? 'Opening…' : 'Browse…'}
        </button>
      )}
    </div>
  );
}
