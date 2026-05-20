import { Link, Outlet, useLocation } from 'react-router-dom';

const NAV = [
  { to: '/wizard/probe',     label: '1. Hardware' },
  { to: '/wizard/deps',      label: '2. Dependencies' },
  { to: '/wizard/recommend', label: '3. Model' },
  { to: '/chat',             label: 'Chat' },
];

export function App() {
  const loc = useLocation();
  return (
    <div className="min-h-screen flex">
      <aside className="w-60 border-r border-slate-800 p-4">
        <h1 className="text-lg font-semibold mb-6">Lucy</h1>
        <nav className="flex flex-col gap-1">
          {NAV.map((n) => {
            const active = loc.pathname.startsWith(n.to);
            return (
              <Link
                key={n.to}
                to={n.to}
                className={
                  'px-3 py-2 rounded text-sm ' +
                  (active ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900')
                }
              >
                {n.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <main className="flex-1 p-8 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
