import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Shield, UserCheck, Users } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth';

interface UserRow {
  id: string;
  email: string;
  full_name: string;
  job_title?: string;
  role_code: string;
  status: string;
}

interface TeamRow {
  id: string;
  name: string;
  description?: string;
  oncall_channel?: string;
}

export function TeamManagementPage() {
  const { notify } = useAuth();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [u, t] = await Promise.all([
        apiRequest<UserRow[]>('/users').catch(() => []),
        apiRequest<TeamRow[]>('/teams').catch(() => []),
      ]);
      setUsers(Array.isArray(u) ? u : []);
      setTeams(Array.isArray(t) ? t : []);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load directory', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Teams & RBAC Directory</h1>
          <p className="mt-1 text-sm text-slate-400">
            Engineering squads, on-call escalation channels, and platform role assignments.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Teams Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {teams.map((team) => (
          <div key={team.id} className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Users className="h-4 w-4 text-cyan-400" />
              {team.name}
            </div>
            <p className="mt-1.5 text-xs text-slate-400">{team.description || 'Platform reliability & operations squad'}</p>
            {team.oncall_channel && (
              <div className="mt-3 inline-block rounded border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 font-mono text-[11px] text-indigo-300">
                {team.oncall_channel}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Users Table */}
      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/75">
        <div className="flex items-center gap-2 border-b border-slate-800 px-4 py-3 text-sm font-semibold text-white">
          <UserCheck className="h-4 w-4 text-emerald-400" /> Registered Operators ({users.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-3">Email</th>
                <th className="py-3 px-3">Title</th>
                <th className="py-3 px-3">RBAC Role</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 px-4 font-medium text-white">{u.full_name}</td>
                  <td className="py-3 px-3 font-mono text-xs text-slate-300">{u.email}</td>
                  <td className="py-3 px-3 text-xs text-slate-400">{u.job_title || 'Cloud Operator'}</td>
                  <td className="py-3 px-3">
                    <span className="inline-flex items-center gap-1 rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-medium text-cyan-300">
                      <Shield className="h-3 w-3" /> {u.role_code}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs text-emerald-400">{u.status}</td>
                </tr>
              ))}
              {!users.length && !loading && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    Sign in to view full RBAC operator directory.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
