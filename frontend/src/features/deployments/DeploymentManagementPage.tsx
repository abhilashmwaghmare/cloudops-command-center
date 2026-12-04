import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Check, GitCommit, Plus, RefreshCw, Rocket, RotateCcw, X } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth';

interface DeploymentRow {
  id: string;
  service_key: string;
  version: string;
  git_commit_sha: string;
  environment: 'dev' | 'staging' | 'production';
  status: string;
  approval_status?: string;
  initiated_by_email?: string;
  release_notes?: string;
  created_at: string;
  updated_at?: string;
}

const STATUS_STYLE: Record<string, string> = {
  SUCCEEDED: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  PENDING_APPROVAL: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  IN_PROGRESS: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300',
  FAILED: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
  REJECTED: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
  ROLLED_BACK: 'border-purple-500/35 bg-purple-500/10 text-purple-300',
};

export function DeploymentManagementPage() {
  const { notify } = useAuth();
  const [deployments, setDeployments] = useState<DeploymentRow[]>([]);
  const [envFilter, setEnvFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [serviceKey, setServiceKey] = useState('monitoring-service');
  const [version, setVersion] = useState('v2.4.1');
  const [gitCommitSha, setGitCommitSha] = useState('a1b2c3d4e');
  const [environment, setEnvironment] = useState<'dev' | 'staging' | 'production'>('staging');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = envFilter ? `?environment=${encodeURIComponent(envFilter)}` : '';
      const rows = await apiRequest<DeploymentRow[]>(`/deployments${qs}`);
      setDeployments(Array.isArray(rows) ? rows : []);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load deployments', 'error');
    } finally {
      setLoading(false);
    }
  }, [envFilter, notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/deployments', {
        method: 'POST',
        body: JSON.stringify({ serviceKey, version, gitCommitSha, environment, releaseNotes }),
      });
      notify(`Deployment ${version} created for ${serviceKey} (${environment})`, 'success');
      setShowForm(false);
      setReleaseNotes('');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to trigger deployment', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const actOnDeployment = async (id: string, action: 'approve' | 'reject' | 'rollback') => {
    try {
      await apiRequest(`/deployments/${id}/${action}`, {
        method: 'POST',
        body: JSON.stringify({ comment: `${action.toUpperCase()} via CloudOps Console` }),
      });
      notify(`Deployment ${action} action completed`, 'success');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : `Failed to ${action} deployment`, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">CI/CD Deployment Pipelines</h1>
          <p className="mt-1 text-sm text-slate-400">
            Track releases, enforce staging-to-production approval gates, and execute instant rollbacks.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={envFilter}
            onChange={(e) => setEnvFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
          >
            <option value="">All Environments</option>
            <option value="dev">dev</option>
            <option value="staging">staging</option>
            <option value="production">production</option>
          </select>

          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>

          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110"
          >
            <Plus className="h-3.5 w-3.5" /> New Deployment
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="grid grid-cols-1 gap-4 rounded-xl border border-cyan-500/30 bg-slate-900/90 p-5 md:grid-cols-2 lg:grid-cols-4"
        >
          <div>
            <label className="block text-xs text-slate-400">Service</label>
            <input
              required
              value={serviceKey}
              onChange={(e) => setServiceKey(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400">Version Tag</label>
            <input
              required
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400">Git Commit SHA (min 7 chars)</label>
            <input
              required
              minLength={7}
              value={gitCommitSha}
              onChange={(e) => setGitCommitSha(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400">Target Environment</label>
            <select
              value={environment}
              onChange={(e) => setEnvironment(e.target.value as 'dev' | 'staging' | 'production')}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              <option value="dev">dev</option>
              <option value="staging">staging</option>
              <option value="production">production</option>
            </select>
          </div>
          <div className="md:col-span-2 lg:col-span-3">
            <label className="block text-xs text-slate-400">Release Notes</label>
            <input
              value={releaseNotes}
              onChange={(e) => setReleaseNotes(e.target.value)}
              placeholder="Zero-downtime rollout with automated canary health gate"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="flex items-end gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              {submitting ? 'Triggering...' : 'Trigger Rollout'}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/75">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">Service & Release</th>
                <th className="py-3 px-3">Environment</th>
                <th className="py-3 px-3">Commit</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Initiated By</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {deployments.map((d) => (
                <tr key={d.id} className="hover:bg-slate-800/30">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2 font-semibold text-white">
                      <Rocket className="h-3.5 w-3.5 text-cyan-400" />
                      {d.service_key}
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-cyan-300">
                        {d.version}
                      </span>
                    </div>
                    {d.release_notes && <p className="mt-0.5 text-xs text-slate-400">{d.release_notes}</p>}
                  </td>
                  <td className="py-3.5 px-3">
                    <span className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-xs uppercase text-slate-300">
                      {d.environment}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 font-mono text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <GitCommit className="h-3.5 w-3.5" />
                      {d.git_commit_sha.slice(0, 8)}
                    </span>
                  </td>
                  <td className="py-3.5 px-3">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                        STATUS_STYLE[d.status] ?? 'border-slate-700 bg-slate-800 text-slate-300'
                      }`}
                    >
                      {d.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-xs text-slate-400">
                    <div>{d.initiated_by_email || 'system'}</div>
                    <div className="text-[11px] text-slate-500">{new Date(d.created_at).toLocaleString()}</div>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {d.status === 'PENDING_APPROVAL' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void actOnDeployment(d.id, 'approve')}
                            className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-xs text-emerald-300 hover:bg-emerald-500/20"
                          >
                            <Check className="h-3 w-3" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => void actOnDeployment(d.id, 'reject')}
                            className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-xs text-rose-300 hover:bg-rose-500/20"
                          >
                            <X className="h-3 w-3" /> Reject
                          </button>
                        </>
                      )}
                      {d.status === 'SUCCEEDED' && (
                        <button
                          type="button"
                          onClick={() => void actOnDeployment(d.id, 'rollback')}
                          className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-xs text-amber-300 hover:bg-amber-500/20"
                        >
                          <RotateCcw className="h-3 w-3" /> Rollback
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!deployments.length && !loading && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    No deployments recorded for the current filter.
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
