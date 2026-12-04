import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Bell, Check, CheckCircle2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth';

interface AlertRow {
  id: string;
  service_key: string;
  title: string;
  message: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  fired_at?: string;
  created_at?: string;
}

interface AlertRuleRow {
  id: string;
  name: string;
  service_key: string | null;
  metric_name: string;
  operator: string;
  threshold_value: string | number;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  is_enabled: boolean;
}

const SEV_STYLE: Record<string, string> = {
  CRITICAL: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  WARNING: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  INFO: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
};

export function AlertCentrePage() {
  const { notify } = useAuth();
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [rules, setRules] = useState<AlertRuleRow[]>([]);
  const [tab, setTab] = useState<'alerts' | 'rules'>('alerts');
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('High CPU Spike Guard');
  const [metricName, setMetricName] = useState<'cpu_percent' | 'memory_percent' | 'latency_ms' | 'error_rate_percent'>('cpu_percent');
  const [operator, setOperator] = useState<'GT' | 'GTE' | 'LT'>('GT');
  const [thresholdValue, setThresholdValue] = useState(85);
  const [severity, setSeverity] = useState<'CRITICAL' | 'WARNING' | 'INFO'>('WARNING');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, r] = await Promise.all([
        apiRequest<AlertRow[]>('/alerts'),
        apiRequest<AlertRuleRow[]>('/alert-rules').catch(() => []),
      ]);
      setAlerts(Array.isArray(a) ? a : []);
      setRules(Array.isArray(r) ? r : []);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load alerts', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const actAlert = async (id: string, action: 'acknowledge' | 'resolve') => {
    try {
      await apiRequest(`/alerts/${id}/${action}`, {
        method: 'POST',
        body: JSON.stringify({ note: `${action} from Alert Centre` }),
      });
      notify(`Alert ${action}d`, 'success');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : `Failed to ${action} alert`, 'error');
    }
  };

  const createRule = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/alert-rules', {
        method: 'POST',
        body: JSON.stringify({
          name,
          metricName,
          operator,
          thresholdValue: Number(thresholdValue),
          severity,
        }),
      });
      notify(`Created rule "${name}"`, 'success');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create rule', 'error');
    }
  };

  const toggleRule = async (rule: AlertRuleRow) => {
    try {
      await apiRequest(`/alert-rules/${rule.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isEnabled: !rule.is_enabled }),
      });
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update rule', 'error');
    }
  };

  const deleteRule = async (id: string) => {
    try {
      await apiRequest(`/alert-rules/${id}`, { method: 'DELETE' });
      notify('Alert rule deleted', 'success');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete rule', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Alerting & Threshold Policies</h1>
          <p className="mt-1 text-sm text-slate-400">
            Real-time threshold breaches, Alertmanager webhooks, and automated SRE escalation policies.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('alerts')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tab === 'alerts' ? 'bg-cyan-500 text-slate-950' : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            Fired Alerts ({alerts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('rules')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tab === 'rules' ? 'bg-cyan-500 text-slate-950' : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            Alert Rules ({rules.length})
          </button>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {tab === 'alerts' ? (
        <div className="space-y-3">
          {alerts.map((al) => (
            <div
              key={al.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/75 p-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${SEV_STYLE[al.severity]}`}>
                    {al.severity}
                  </span>
                  <span className="font-mono text-xs text-cyan-300">{al.service_key}</span>
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">{al.status}</span>
                </div>
                <h3 className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-white">
                  <Bell className="h-4 w-4 text-amber-400" />
                  {al.title}
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">{al.message}</p>
              </div>

              <div className="flex items-center gap-2">
                {al.status === 'OPEN' && (
                  <button
                    type="button"
                    onClick={() => void actAlert(al.id, 'acknowledge')}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-300 hover:bg-amber-500/20"
                  >
                    <Check className="h-3.5 w-3.5" /> Acknowledge
                  </button>
                )}
                {al.status !== 'RESOLVED' && (
                  <button
                    type="button"
                    onClick={() => void actAlert(al.id, 'resolve')}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300 hover:bg-emerald-500/20"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Resolve
                  </button>
                )}
              </div>
            </div>
          ))}
          {!alerts.length && !loading && (
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 py-12 text-center text-sm text-slate-500">
              All clear — no active alerts triggered.
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <form
            onSubmit={(e) => void createRule(e)}
            className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-900/80 p-4 md:grid-cols-6"
          >
            <input
              required
              minLength={3}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Rule Name"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white md:col-span-2"
            />
            <select
              value={metricName}
              onChange={(e) => setMetricName(e.target.value as typeof metricName)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              <option value="cpu_percent">cpu_percent</option>
              <option value="memory_percent">memory_percent</option>
              <option value="latency_ms">latency_ms</option>
              <option value="error_rate_percent">error_rate_percent</option>
            </select>
            <div className="flex gap-2">
              <select
                value={operator}
                onChange={(e) => setOperator(e.target.value as typeof operator)}
                className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white"
              >
                <option value="GT">&gt;</option>
                <option value="GTE">&gt;=</option>
                <option value="LT">&lt;</option>
              </select>
              <input
                type="number"
                value={thresholdValue}
                onChange={(e) => setThresholdValue(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white"
              />
            </div>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as typeof severity)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              <option value="CRITICAL">CRITICAL</option>
              <option value="WARNING">WARNING</option>
              <option value="INFO">INFO</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <Plus className="h-3.5 w-3.5" /> Add Rule
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/75">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
                  <th className="py-3 px-4">Rule</th>
                  <th className="py-3 px-3">Condition</th>
                  <th className="py-3 px-3">Severity</th>
                  <th className="py-3 px-3">State</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {rules.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 font-medium text-white">{r.name}</td>
                    <td className="py-3 px-3 font-mono text-xs text-cyan-300">
                      {r.metric_name} {r.operator} {r.threshold_value}
                    </td>
                    <td className="py-3 px-3">
                      <span className={`rounded border px-2 py-0.5 text-[11px] ${SEV_STYLE[r.severity]}`}>
                        {r.severity}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => void toggleRule(r)}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          r.is_enabled ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {r.is_enabled ? 'Enabled' : 'Paused'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void deleteRule(r.id)}
                        className="rounded p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
