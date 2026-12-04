import React from 'react';
import { NavLink } from 'react-router-dom';

const NAV_ITEMS = [
  { to: '/', label: 'Executive Overview' },
  { to: '/infrastructure', label: 'Infrastructure' },
  { to: '/services', label: 'Microservices Health' },
  { to: '/deployments', label: 'Deployments' },
  { to: '/incidents', label: 'Incidents' },
  { to: '/alerts', label: 'Alert Centre' },
  { to: '/logs', label: 'Application Logs' },
  { to: '/analytics', label: 'Analytics & Reports' },
  { to: '/teams', label: 'Team Management' },
  { to: '/demo-control', label: 'Instructor Demo Panel' },
  { to: '/settings', label: 'Settings' },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <aside className="w-64 border-r border-slate-800 bg-slate-900/60 p-4">
        <div className="mb-6 px-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-400">CloudOps</p>
          <h1 className="text-lg font-bold">Command Center</h1>
        </div>
        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive ? 'bg-blue-600/20 text-blue-300' : 'text-slate-300 hover:bg-slate-800'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
};
