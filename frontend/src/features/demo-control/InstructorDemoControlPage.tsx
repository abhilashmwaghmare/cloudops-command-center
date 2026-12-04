import { useCallback, useEffect, useState } from 'react';
import { Activity, Cpu, Flame, Gauge, RotateCcw, ServerCrash, Zap } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth';

type ScenarioKey =
  | 'NORMAL'
  | 'HIGH_CPU'
  | 'HIGH_MEMORY'
  | 'HIGH_LATENCY'
  | 'SERVICE_FAILURE'
  | 'RECOVERY';

interface SimulatorStatus {
  id?: string;
  active_scenario: ScenarioKey;
  target_service_key: string | null;
  triggered_by: string | null;
  updated_at: string;
}

interface ServiceItem {
  service_key: string;
  display_name: string;
}

const SCENARIOS: Array<{
  key: ScenarioKey;
  label: string;
  desc: string;
  tone: string;
  icon: typeof Activity;
}> = [
  {
    key: 'HIGH_CPU',
    label: 'High CPU Saturation',
    desc: 'Spikes CPU above 90% on target service to trigger CPU threshold alerts and autoscaling runbooks.',
    tone: 'border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20',
    icon: Cpu,
  },
  {
    key: 'HIGH_MEMORY',
    label: 'Memory Leak / OOM Pressure',
    desc: 'Ramps resident heap memory past 92% to simulate JVM/Node memory leaks and GC thrashing.',
    tone: 'border-orange-500/35 bg-orange-500/10 text-orange-300 hover:bg-orange-500/20',
    icon: Zap,
  },
  {
    key: 'HIGH_LATENCY',
    label: 'Database / Network Latency Spike',
    desc: 'Injects >900ms p99 tail latency across downstream calls to demonstrate SLA degradation.',
    tone: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20',
    icon: Gauge,
  },
  {
    key: 'SERVICE_FAILURE',
    label: 'Hard Service Outage',
    desc: 'Forces UNHEALTHY state and high HTTP 5xx error rates, firing real-time alerts and Socket.IO broadcasts.',
    tone: 'border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25',
    icon: ServerCrash,
  },
  {
    key: 'RECOVERY',
    label: 'Gradual Recovery',
    desc: 'Drains chaos load smoothly back toward healthy baseline thresholds.',
    tone: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20',
    icon: Activity,
  },
];

export function InstructorDemoControlPage() {
  const { notify, user } = useAuth();
  const [status, setStatus] = useState<SimulatorStatus | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [targetServiceKey, setTargetServiceKey] = useState('monitoring-service');
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [sim, svcs] = await Promise.all([
        apiRequest<SimulatorStatus>('/simulator/status'),
        apiRequest<ServiceItem[]>('/services').catch(() => []),
      ]);
      setStatus(sim);
      if (Array.isArray(svcs) && svcs.length) {
        setServices(svcs);
        if (sim.target_service_key) setTargetServiceKey(sim.target_service_key);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load simulator state', 'error');
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const triggerScenario = async (scenario: ScenarioKey) => {
    setBusy(scenario);
    try {
      const updated = await apiRequest<SimulatorStatus>('/simulator/scenario', {
        method: 'POST',
        body: JSON.stringify({ scenario, targetServiceKey }),
      });
      setStatus(updated);
      notify(`Scenario ${scenario} activated on ${targetServiceKey}`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Scenario injection failed (login as Instructor/Admin)', 'error');
    } finally {
      setBusy(null);
    }
  };

  const resetAll = async () => {
    setBusy('RESET');
    try {
      const updated = await apiRequest<SimulatorStatus>('/simulator/reset', { method: 'POST' });
      setStatus(updated);
      notify('Simulator reset to NORMAL baseline', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Reset failed', 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Flame className="h-6 w-6 text-amber-400" />
            <h1 className="text-2xl font-bold tracking-tight text-white">Chaos & Simulator Control</h1>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Inject live fault scenarios to test alerting rules, incident response, and real-time charts.
          </p>
        </div>

        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void resetAll()}
          className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 transition disabled:opacity-50"
        >
          <RotateCcw className={`h-3.5 w-3.5 ${busy === 'RESET' ? 'animate-spin' : ''}`} />
          Reset All to NORMAL
        </button>
      </div>

      {/* Active state + target selector */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Active Fault State</span>
          <div className="mt-2 flex items-center gap-3">
            <span
              className={`rounded-lg border px-3 py-1.5 text-lg font-bold ${
                status?.active_scenario && status.active_scenario !== 'NORMAL'
                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                  : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
              }`}
            >
              {status?.active_scenario ?? 'NORMAL'}
            </span>
            <div className="text-xs text-slate-400">
              <div>Target: <strong className="text-slate-200">{status?.target_service_key || 'All / None'}</strong></div>
              <div>Updated: {status?.updated_at ? new Date(status.updated_at).toLocaleString() : '—'}</div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
          <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
            Target Microservice
          </label>
          <select
            value={targetServiceKey}
            onChange={(e) => setTargetServiceKey(e.target.value)}
            className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
          >
            {(services.length
              ? services
              : [
                  { service_key: 'api-gateway', display_name: 'API Gateway' },
                  { service_key: 'auth-service', display_name: 'Auth Service' },
                  { service_key: 'monitoring-service', display_name: 'Monitoring Service' },
                  { service_key: 'deployment-service', display_name: 'Deployment Service' },
                  { service_key: 'incident-service', display_name: 'Incident Service' },
                ]
            ).map((s) => (
              <option key={s.service_key} value={s.service_key}>
                {s.display_name} ({s.service_key})
              </option>
            ))}
          </select>
          {!user && (
            <p className="mt-2 text-xs text-amber-400">
              Sign in as Admin, Instructor, or SRE to execute chaos mutations.
            </p>
          )}
        </div>
      </div>

      {/* Scenario Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {SCENARIOS.map((sc) => {
          const Icon = sc.icon;
          const active = status?.active_scenario === sc.key;
          return (
            <div
              key={sc.key}
              className={`flex flex-col justify-between rounded-xl border p-5 transition ${
                active ? 'border-amber-400/60 bg-slate-900 shadow-lg shadow-amber-500/5' : 'border-slate-800 bg-slate-900/75'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Icon className="h-4 w-4 text-cyan-400" />
                    {sc.label}
                  </div>
                  {active && (
                    <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                      ACTIVE
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{sc.desc}</p>
              </div>

              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void triggerScenario(sc.key)}
                className={`mt-4 w-full rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${sc.tone}`}
              >
                {busy === sc.key ? 'Injecting...' : `Trigger ${sc.key}`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
