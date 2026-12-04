import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Cpu,
  FileText,
  Flame,
  LayoutDashboard,
  LogIn,
  LogOut,
  Rocket,
  Server,
  Settings,
  ShieldCheck,
  Terminal,
  Users,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';

const NAV_ITEMS = [
  { to: '/', label: 'Executive Overview', icon: LayoutDashboard },
  { to: '/infrastructure', label: 'Infrastructure', icon: Cpu },
  { to: '/services', label: 'Microservices Health', icon: Server },
  { to: '/deployments', label: 'Deployments', icon: Rocket },
  { to: '/incidents', label: 'Incidents', icon: Flame },
  { to: '/alerts', label: 'Alert Centre', icon: AlertTriangle },
  { to: '/logs', label: 'Application Logs', icon: FileText },
  { to: '/analytics', label: 'Analytics & Reports', icon: BarChart3 },
  { to: '/teams', label: 'Team & RBAC', icon: Users },
  { to: '/demo-control', label: 'Chaos Simulator', icon: Terminal },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout, wsConnected, notifications, unreadCount, markNotificationRead, markAllNotificationsRead, toast } =
    useAuth();
  const [bellOpen, setBellOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';

  const currentTitle = NAV_ITEMS.find((i) => i.to === location.pathname)?.label || 'CloudOps Command Center';

  if (isAuthPage) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100">
        {children}
        {toast && (
          <div
            className={`fixed bottom-5 right-5 z-50 rounded-xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur-md ${
              toast.tone === 'error'
                ? 'border-rose-500/40 bg-rose-950/90 text-rose-200'
                : toast.tone === 'success'
                  ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-200'
                  : 'border-blue-500/40 bg-slate-900/95 text-slate-100'
            }`}
          >
            {toast.message}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-slate-800/80 bg-slate-900/70 p-4 backdrop-blur-xl lg:flex">
        <div>
          <div className="mb-6 flex items-center gap-3 px-2 pt-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 text-slate-950 shadow-lg shadow-blue-500/25">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-cyan-400">CloudOps SRE</p>
              <h1 className="text-base font-bold tracking-tight text-white">Command Center</h1>
            </div>
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? 'bg-gradient-to-r from-blue-600/25 to-cyan-500/10 text-cyan-300 ring-1 ring-blue-500/30'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Bottom Auth Card */}
        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950/80 p-3">
          {user ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-white">{user.email}</div>
                  <div className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold text-blue-300">
                    <ShieldCheck className="h-3 w-3" />
                    {user.role}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-rose-500/50 hover:text-rose-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-slate-400">Sign in to manage alerts, deployments &amp; chaos scenarios.</p>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 shadow-md shadow-blue-500/20 hover:opacity-95"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In / Demo Login
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-800/80 bg-slate-950/80 px-6 py-3 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-slate-200">{currentTitle}</span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                wsConnected
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${wsConnected ? 'animate-pulse bg-emerald-400' : 'bg-slate-500'}`} />
              {wsConnected ? 'Live WebSocket' : 'Polling Mode'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {user && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setBellOpen((o) => !o)}
                  className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 transition hover:border-blue-500/50 hover:text-white"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>
                {bellOpen && (
                  <div className="absolute right-0 top-11 z-50 w-80 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
                    <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                        Live Notifications ({unreadCount})
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => markAllNotificationsRead()}
                          className="text-xs font-semibold text-cyan-400 hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 divide-y divide-slate-800/70 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-400">No notifications yet.</div>
                      ) : (
                        notifications.slice(0, 12).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (!n.is_read) markNotificationRead(n.id);
                              setBellOpen(false);
                              if (n.link_path) navigate(n.link_path);
                            }}
                            className={`block w-full px-4 py-3 text-left transition hover:bg-slate-800/60 ${
                              n.is_read ? 'opacity-70' : 'bg-blue-950/20'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white">{n.title}</span>
                              {!n.is_read && <span className="h-2 w-2 shrink-0 rounded-full bg-cyan-400" />}
                            </div>
                            <p className="mt-1 line-clamp-2 text-xs text-slate-400">{n.message}</p>
                            <div className="mt-1 text-[10px] text-slate-500">
                              {n.source_service} • {new Date(n.created_at).toLocaleTimeString()}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {user ? (
              <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs">
                <span className="font-semibold text-slate-200">{user.email}</span>
                <span className="rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-bold text-blue-300">{user.role}</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                >
                  Register
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-3.5 py-1.5 text-xs font-bold text-slate-950"
                >
                  Sign In
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-6">
          {!user ? (
            <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center shadow-2xl backdrop-blur-xl">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-400">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-bold text-white">Sign In to CloudOps Command Center</h2>
              <p className="mt-2 text-sm text-slate-400">
                All 10 microservices require JWT authentication. Sign in with a seeded account or register a new user to explore live metrics, simulator chaos, alerts, deployments, and analytics.
              </p>
              <div className="mt-6 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-blue-500/25"
                >
                  Open Login Console
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
                >
                  Create Account
                </button>
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-md rounded-xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur-md ${
            toast.tone === 'error'
              ? 'border-rose-500/40 bg-rose-950/90 text-rose-200'
              : toast.tone === 'success'
                ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-200'
                : 'border-blue-500/40 bg-slate-900/95 text-slate-100'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};
