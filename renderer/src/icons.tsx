// Tiny inline SVG icon set so we don't pull in a dep.
// All icons are 20×20 by default and inherit currentColor.

type IconProps = React.SVGProps<SVGSVGElement> & { size?: number };

const base = (size = 20): IconProps => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
});

export function CpuIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <rect x="9" y="9" width="6" height="6" />
      <path d="M9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3" />
    </svg>
  );
}

export function PackageIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <path d="M16.5 9.4 7.55 4.24M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <path d="M3.27 6.96 12 12.01l8.73-5.05M12 22.08V12" />
    </svg>
  );
}

export function SparkleIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" />
    </svg>
  );
}

export function ChatIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  );
}

export function ArrowRightIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <path d="M5 12h14M13 5l7 7-7 7" />
    </svg>
  );
}

export function ArrowLeftIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <path d="M19 12H5M11 5l-7 7 7 7" />
    </svg>
  );
}

export function CheckIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function AlertIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01" />
    </svg>
  );
}

export function RefreshIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <path d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
    </svg>
  );
}

export function CopyIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

export function SendIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z" />
    </svg>
  );
}

export function TerminalIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <polyline points="4 17 10 11 4 5" />
      <line x1="12" y1="19" x2="20" y2="19" />
    </svg>
  );
}

export function FileIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  );
}

export function SearchIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

export function GitHubIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />
    </svg>
  );
}

export function XIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

export function ChevronDownIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

export function PauseIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <rect x="6" y="4" width="4" height="16" rx="1" />
      <rect x="14" y="4" width="4" height="16" rx="1" />
    </svg>
  );
}

export function PlayIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <polygon points="6 4 20 12 6 20 6 4" />
    </svg>
  );
}

export function HardDriveIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <line x1="22" y1="12" x2="2" y2="12" />
      <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
      <line x1="6" y1="16" x2="6.01" y2="16" />
      <line x1="10" y1="16" x2="10.01" y2="16" />
    </svg>
  );
}

export function DownloadIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

export function SettingsIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

export function FolderIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
    </svg>
  );
}

export function FolderOpenIcon({ size, ...rest }: IconProps) {
  return (
    <svg {...base(size)} {...rest}>
      <path d="M6 14l1.45-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.55 6a2 2 0 0 1-1.94 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.93a2 2 0 0 1 1.66.9l.82 1.2a2 2 0 0 0 1.66.9H18a2 2 0 0 1 2 2v2" />
    </svg>
  );
}

// ─── Window control icons ─────────────────────────────────────────────────
// Drawn at fine stroke weight to match the Windows convention; centered in
// their own no-drag click target inside TitleBar.tsx.

export function MinimizeWinIcon({ size = 10, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" fill="none"
         stroke="currentColor" strokeWidth="1" strokeLinecap="round" {...rest}>
      <line x1="1.5" y1="5" x2="8.5" y2="5" />
    </svg>
  );
}

export function MaximizeWinIcon({ size = 10, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" fill="none"
         stroke="currentColor" strokeWidth="1" strokeLinejoin="round" {...rest}>
      <rect x="1.5" y="1.5" width="7" height="7" rx="0.5" />
    </svg>
  );
}

export function RestoreWinIcon({ size = 10, ...rest }: IconProps) {
  // Two stacked squares — the standard "restore from maximized" glyph.
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" fill="none"
         stroke="currentColor" strokeWidth="1" strokeLinejoin="round" {...rest}>
      <rect x="2.5" y="1" width="6" height="6" rx="0.5" />
      <path d="M1.5 3.5 L1.5 8.5 L6.5 8.5" />
    </svg>
  );
}

export function CloseWinIcon({ size = 10, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" fill="none"
         stroke="currentColor" strokeWidth="1" strokeLinecap="round" {...rest}>
      <line x1="2" y1="2" x2="8" y2="8" />
      <line x1="8" y1="2" x2="2" y2="8" />
    </svg>
  );
}

export function LucyMark({ size = 24, ...rest }: IconProps) {
  // Lucy mark v2 — "Obsidian Orb." Deep violet inner glow falling to near-black
  // at the rim, with a small bright fuchsia "consciousness pupil" inside, and
  // an anodized violet rim light that suggests a glossy black gemstone. Inner
  // L monogram removed — pure abstract reads more premium. Scales 16→1024px.
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" {...rest}>
      <defs>
        <radialGradient id="lucy-core" cx="35%" cy="28%" r="78%">
          <stop offset="0%"   stopColor="#2D0B5C" />
          <stop offset="20%"  stopColor="#1A0731" />
          <stop offset="55%"  stopColor="#0A0414" />
          <stop offset="90%"  stopColor="#050208" />
          <stop offset="100%" stopColor="#000000" />
        </radialGradient>
        <radialGradient id="lucy-pupil" cx="33%" cy="26%" r="14%">
          <stop offset="0%"   stopColor="#FBA8D9" stopOpacity="0.95" />
          <stop offset="30%"  stopColor="#F472B6" stopOpacity="0.75" />
          <stop offset="65%"  stopColor="#A21CAF" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#A21CAF" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="lucy-rim" cx="50%" cy="50%" r="50%">
          <stop offset="86%"  stopColor="#A855F7" stopOpacity="0" />
          <stop offset="96%"  stopColor="#A855F7" stopOpacity="0.55" />
          <stop offset="99%"  stopColor="#C084FC" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.2" />
        </radialGradient>
        <radialGradient id="lucy-aura" cx="50%" cy="50%" r="50%">
          <stop offset="55%"  stopColor="#9333EA" stopOpacity="0.10" />
          <stop offset="100%" stopColor="#9333EA" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="lucy-spec" cx="30%" cy="18%" r="28%">
          <stop offset="0%"   stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="70%"  stopColor="#FFFFFF" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="32" cy="32" r="32" fill="url(#lucy-aura)" />
      <circle cx="32" cy="32" r="26" fill="url(#lucy-core)" />
      <circle cx="32" cy="32" r="26" fill="url(#lucy-pupil)" />
      <circle cx="32" cy="32" r="26" fill="url(#lucy-rim)" />
      <ellipse cx="22" cy="18" rx="9" ry="5" transform="rotate(-22 22 18)" fill="url(#lucy-spec)" />
      <circle cx="44" cy="44" r="1" fill="#FFFFFF" opacity="0.18" />
    </svg>
  );
}
