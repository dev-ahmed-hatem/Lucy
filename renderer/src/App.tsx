import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { TitleBar } from './components/TitleBar';
import {
  CpuIcon,
  SparkleIcon,
  ChatIcon,
  PackageIcon,
  SettingsIcon,
  LucyMark,
} from './icons';

type NavItem = {
  to: string;
  label: string;
  step?: string;
  Icon: React.ComponentType<{ size?: number }>;
};

const WIZARD: NavItem[] = [
  { to: '/wizard/probe',     label: 'Hardware',  step: '01', Icon: CpuIcon },
  { to: '/wizard/recommend', label: 'Model',     step: '02', Icon: SparkleIcon },
  { to: '/wizard/install',   label: 'Install',   step: '03', Icon: PackageIcon },
  { to: '/wizard/model',     label: 'Pull model', step: '04', Icon: PackageIcon },
  { to: '/wizard/github',    label: 'GitHub',    step: '05', Icon: PackageIcon },
  { to: '/wizard/apikeys',   label: 'API keys',  step: '06', Icon: SparkleIcon },
  { to: '/wizard/launch',    label: 'Launch',    step: '07', Icon: ChatIcon },
];

const TOOLS: NavItem[] = [
  { to: '/chat', label: 'Chat', Icon: ChatIcon },
];

export function App() {
  const loc = useLocation();

  return (
    <div className="relative z-10 h-screen flex flex-col">
      <TitleBar />

      <div className="flex-1 min-h-0 flex">
      {/* ── Sidebar ───────────────────────────────────────── */}
      <aside className="w-72 shrink-0 border-r border-white/[0.06] bg-ink-900/40 backdrop-blur-xl flex flex-col">
        {/* Brand */}
        <div className="px-6 pt-7 pb-5 flex items-center gap-3">
          <div className="relative">
            <LucyMark size={32} />
            <span className="absolute -bottom-0.5 -right-0.5 dot bg-emerald-400 ring-2 ring-ink-900 animate-pulse-soft" />
          </div>
          <div>
            <div className="text-[15px] font-semibold tracking-tight gradient-text">Lucy</div>
            <div className="text-[11px] uppercase tracking-[0.18em] text-zinc-500">Coding agent</div>
          </div>
        </div>

        {/* Setup section */}
        <SidebarSection label="Setup">
          {WIZARD.map((n) => {
            const active = loc.pathname.startsWith(n.to);
            return (
              <NavLink
                key={n.to}
                to={n.to}
                className={`step-pip ${active ? 'step-pip-active' : 'step-pip-idle'}`}
              >
                <span
                  className={
                    'shrink-0 h-7 w-7 rounded-lg flex items-center justify-center text-[11px] font-mono ' +
                    (active
                      ? 'bg-gradient-brand text-white shadow-glow-sm'
                      : 'bg-white/[0.03] border border-white/[0.06] text-zinc-500')
                  }
                >
                  {n.step}
                </span>
                <span className="flex-1">{n.label}</span>
              </NavLink>
            );
          })}
        </SidebarSection>

        {/* Tools section */}
        <SidebarSection label="Workspace">
          {TOOLS.map((n) => {
            const active = loc.pathname.startsWith(n.to);
            return (
              <NavLink
                key={n.to}
                to={n.to}
                className={`step-pip ${active ? 'step-pip-active' : 'step-pip-idle'}`}
              >
                <n.Icon size={16} />
                <span className="flex-1">{n.label}</span>
              </NavLink>
            );
          })}
        </SidebarSection>

        {/* Settings button (bottom, distinct from setup steps) */}
        <div className="mt-auto px-3 pt-4 pb-2 border-t border-white/[0.04]">
          <NavLink
            to="/settings"
            className={`step-pip ${loc.pathname.startsWith('/settings') ? 'step-pip-active' : 'step-pip-idle'}`}
          >
            <SettingsIcon size={16} />
            <span className="flex-1">Settings</span>
          </NavLink>
        </div>

        {/* Footer status */}
        <div className="px-6 py-4 border-t border-white/[0.06]">
          <div className="flex items-center gap-2 text-[12px] text-zinc-500">
            <span className="dot bg-emerald-400" />
            <span className="font-mono">localhost:8765</span>
          </div>
          <div className="mt-1 text-[11px] text-zinc-600">
            Lucy v0.0.1  
            <span className='mx-3'>·</span>
            Built by: <a href="https://www.linkedin.com/in/dev-ahmed-hatem/" className='hover:text-white/60 transition-all'>Dev Ahmed Helal</a>
          </div>
        </div>
      </aside>

      {/* ── Main pane ─────────────────────────────────────── */}
      <main className="flex-1 overflow-auto">
        <div className="min-h-full px-10 py-10 mx-auto max-w-4xl animate-fade-in">
          <Outlet />
        </div>
      </main>
      </div>
    </div>
  );
}

function SidebarSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="px-3 pt-4">
      <div className="px-3 mb-2 text-[10px] uppercase tracking-[0.2em] text-zinc-600">{label}</div>
      <div className="flex flex-col gap-0.5">{children}</div>
    </div>
  );
}
