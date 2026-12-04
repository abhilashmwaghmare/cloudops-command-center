import { FormEvent, useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Plus, RefreshCw, ShieldAlert } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth';

interface IncidentRow {
  id: string;
  title: string;
  description: string;
  service_key: string;
  priority: 'P1' | 'P2' | 'P3' | 'P4';
  status: 'OPEN' | 'INVESTIGATING' | 'MITIGATED' | 'RESOLVED' | 'POSTMORTEM';
  assignee_email?: string | null;
  reporter_email?: string | null;
  created_at: string;
}

const PRIORITY_STYLE: Record<string, string> = {
  P1: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  P2: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  P3: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
  P4: 'border-slate-600 bg-slate-800 text-slate-300',
};

export function IncidentManagementPage() {
  const { notify, user } = useAuth();
  const [incidents, setIncidents] = useState<IncidentRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [serviceKey, setServiceKey] = useState('monitoring-service');
  const [priority, setPriority] = useState<'P1' | 'P2' | 'P3' | 'P4'>('P2');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
      const rows = await apiRequest<IncidentRow[]>(`/incidents${qs}`);
      setIncidents(Array.isArray(rows) ? rows : []);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load incidents', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/incidents', {
        method: 'POST',
        body: JSON.stringify({ title, description, serviceKey, priority }),
      });
      notify('Incident created and on-call team notified', 'success');
      setShowForm(false);
      setTitle('');
      setDescription('');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create incident', 'error');
    }
  };

  const assignToMe = async (id: string) => {
    if (!user?.email) {
      notify('Sign in first to assign incidents to yourself', 'error');
      return;
    }
    try {
      await apiRequest(`/incidents/${id}/assign`, {
        method: 'POST',
        body: JSON.stringify({ assigneeEmail: user.email }),
      });
      notify(`Assigned incident to ${user.email}`, 'success');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Assignment failed', 'error');
    }
  };

  const transitionStatus = async (id: string, status: IncidentRow['status']) => {
    try {
      if (status === 'RESOLVED') {
        await apiRequest(`/incidents/${id}/resolve`, {
          method: 'POST',
          body: JSON.stringify({ resolutionNotes: 'Mitigated and verified healthy in CloudOps Console' }),
        });
      } else {
        await apiRequest(`/incidents/${id}/status`, {
          method: 'POST',
          body: JSON.stringify({ status, note: `Moved to ${status} via Console` }),
        });
      }
      notify(`Incident marked ${status}`, 'success');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Status update failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Incident Response & SLA</h1>
          <p className="mt-1 text-sm text-slate-400">
            Coordinate triage, on-call ownership, mitigation workflows, and MTTR resolution.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200"
          >
            <option value="">All Statuses</option>
            <option value="OPEN">OPEN</option>
            <option value="INVESTIGATING">INVESTIGATING</option>
            <option value="MITIGATED">MITIGATED</option>
            <option value="RESOLVED">RESOLVED</option>
          </select>

          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>

          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-rose-500 to-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110"
          >
            <Plus className="h-3.5 w-3.5" /> Declare Incident
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="grid grid-cols-1 gap-4 rounded-xl border border-rose-500/30 bg-slate-900/90 p-5 md:grid-cols-3"
        >
          <div className="md:col-span-2">
            <label className="block text-xs text-slate-400">Incident Title</label>
            <input
              required
              minLength={4}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Elevated 5xx error rate on API Gateway upstream"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-slate-400">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'P1' | 'P2' | 'P3' | 'P4')}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                <option value="P1">P1 (Critical)</option>
                <option value="P2">P2 (High)</option>
                <option value="P3">P3 (Moderate)</option>
                <option value="P4">P4 (Low)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400">Service</label>
              <input
                required
                value={serviceKey}
                onChange={(e) => setServiceKey(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-slate-400">Impact & Symptoms</label>
            <input
              required
              minLength={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe customer impact, latency anomalies, or failing health probes"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-lg bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400"
            >
              Open Incident Ticket
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {incidents.map((inc) => (
          <div
            key={inc.id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/75 p-5"
          >
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded border px-2 py-0.5 text-xs font-bold ${PRIORITY_STYLE[inc.priority]}`}>
                  {inc.priority}
                </span>
                <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs text-cyan-300">
                  {inc.service_key}
                </span>
                <span className="rounded border border-slate-700 px-2 py-0.5 text-xs text-slate-300">
                  {inc.status}
                </span>
              </div>
              <h3 className="flex items-center gap-2 text-base font-semibold text-white">
                <ShieldAlert className="h-4 w-4 text-amber-400" />
                {inc.title}
              </h3>
              <p className="text-xs text-slate-400">{inc.description}</p>
              <div className="text-[11px] text-slate-500">
                Assignee: <strong className="text-slate-300">{inc.assignee_email || 'Unassigned'}</strong> · Opened{' '}
                {new Date(inc.created_at).toLocaleString()}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!inc.assignee_email && (
                <button
                  type="button"
                  onClick={() => void assignToMe(inc.id)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                >
                  Assign to Me
                </button>
              )}
              {inc.status === 'OPEN' && (
                <button
                  type="button"
                  onClick={() => void transitionStatus(inc.id, 'INVESTIGATING')}
                  className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-300 hover:bg-amber-500/20"
                >
                  Investigate
                </button>
              )}
              {inc.status !== 'RESOLVED' && inc.status !== 'POSTMORTEM' && (
                <button
                  type="button"
                  onClick={() => void transitionStatus(inc.id, 'RESOLVED')}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300 hover:bg-emerald-500/20"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Resolve
                </button>
              )}
            </div>
          </div>
        ))}
        {!incidents.length && !loading && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 py-12 text-center text-sm text-slate-500">
            Zero incidents matching current filters.
          </div>
        )}
      </div>
    </div>
  );
}
