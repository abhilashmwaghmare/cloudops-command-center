import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, ArrowRight, Lock, Mail, Shield } from 'lucide-react';
import { useAuth } from '@/lib/auth';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@cloudops.local', role: 'ADMIN' },
  { label: 'Instructor', email: 'instructor@cloudops.local', role: 'INSTRUCTOR' },
  { label: 'SRE Lead', email: 'sre@cloudops.local', role: 'SRE_LEAD' },
  { label: 'DevOps', email: 'devops@cloudops.local', role: 'DEVOPS_ENGINEER' },
  { label: 'Viewer', email: 'viewer@cloudops.local', role: 'VIEWER' },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@cloudops.local');
  const [password, setPassword] = useState('CloudOps@2026!');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/80 p-8 shadow-2xl shadow-blue-950/40 backdrop-blur-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-400 text-slate-950 shadow-lg shadow-blue-500/25">
            <Activity className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-cyan-400">CloudOps Command Center</p>
            <h2 className="text-xl font-bold text-white">Operator Sign In</h2>
          </div>
        </div>

        {/* 1-Click Seeded Demo Accounts */}
        <div className="mb-5 rounded-2xl border border-slate-800 bg-slate-950/70 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
            <Shield className="h-3.5 w-3.5 text-cyan-400" />
            Quick-Fill Local Demo Role (Password prefilled)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword('CloudOps@2026!');
                  setError('');
                }}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  email === acc.email
                    ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                }`}
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">Work Email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-white outline-none focus:border-cyan-400"
                placeholder="admin@cloudops.local"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">Password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-white outline-none focus:border-cyan-400"
                placeholder="••••••••••••"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">{error}</div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-blue-500/25 transition hover:opacity-95 disabled:opacity-60"
          >
            {submitting ? 'Authenticating...' : 'Sign In to Console'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-4 text-xs text-slate-400">
          <span>New engineer on the team?</span>
          <Link to="/register" className="font-semibold text-cyan-400 hover:underline">
            Create Account →
          </Link>
        </div>
      </div>
    </div>
  );
};
