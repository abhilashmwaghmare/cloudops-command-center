import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Flame,
  Gauge,
  RefreshCw,
  Rocket,
  Server,
  ShieldAlert,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DataSourceBadge } from '@/components/ui/DataSourceBadge';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth';
import type { DataSource, HealthStatus } from '@/types/domain';

interface OverviewResponse {
  appMode: string;
  dataSource: DataSource;
  totalServices: number;
  healthyServices: number;
  degradedServices: number;
  unhealthyServices: number;
  avgCpuPercent: number;
  avgMemoryPercent: number;
  avgLatencyMs: number;
  avgErrorRatePercent: number;
  networkInMbps: number;
  networkOutMbps: number;
  simulator?: {
    active_scenario: string;
    target_service_key: string | null;
    updated_at: string;
  };
}

interface MetricRow {
  service_key: string;
  display_name?: string;
  cpu_percent: string | number;
  memory_percent: string | number;
  disk_percent: string | number;
  network_in_mbps: string | number;
  network_out_mbps: string | number;
  latency_ms: string | number;
  error_rate_percent: string | number;
  health_status: HealthStatus;
  data_source: DataSource;
  recorded_at: string;
}

interface AnalyticsSummary {
  availabilityPercent: number;
  deployments: {
    total_deployments: number;
    succeeded_count: number;
    failed_count: number;
    rolled_back_count: number;
    success_rate_percent: number;
  };
  incidents: {
    total_incidents: number;
    active_incidents: number;
    resolved_incidents: number;
    mttr_minutes: number;
    mtta_minutes: number;
  };
}

const HEALTH_BADGE: Record<string, string> = {
  HEALTHY: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  DEGRADED: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  UNHEALTHY: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
  MAINTENANCE: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30',
  UNKNOWN: 'bg-slate-700/40 text-slate-400 border-slate-600/40',
};

export function ExecutiveOverviewPage() {
  const { notify } = useAuth();
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [metrics, setMetrics] = useState<MetricRow[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async (quiet = false) => {
    if (!quiet) setRefreshing(true);
    try {
      const [ov, met, an] = await Promise.all([
        apiRequest<OverviewResponse>('/monitoring/overview'),
        apiRequest<MetricRow[]>('/monitoring/metrics'),
        apiRequest<AnalyticsSummary>('/analytics/summary').catch(() => null),
      ]);
      setOverview(ov);
      setMetrics(Array.isArray(met) ? met : []);
      if (an) setAnalytics(an);
    } catch (err) {
      if (!quiet) {
        notify(err instanceof Error ? err.message : 'Failed to load telemetry', 'error');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadData(false);
    const id = window.setInterval(() => void loadData(true), 5000);
    return () => window.clearInterval(id);
  }, [loadData]);

  const chartData = metrics.map((m) => ({
    name: m.service_key.replace('-service', ''),
    cpu: Number(Number(m.cpu_percent || 0).toFixed(1)),
    memory: Number(Number(m.memory_percent || 0).toFixed(1)),
    latency: Math.round(Number(m.latency_ms || 0)),
    errorRate: Number(Number(m.error_rate_percent || 0).toFixed(2)),
  }));

  const scenario = overview?.simulator?.active_scenario ?? 'NORMAL';
  const scenarioActive = scenario !== 'NORMAL';

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-white">Executive Command Overview</h1>
            {overview && <DataSourceBadge source={overview.dataSource} />}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                scenarioActive
                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${scenarioActive ? 'bg-rose-400 animate-ping' : 'bg-emerald-400'}`} />
              Scenario: {scenario}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Real-time fleet telemetry, deployment posture, and active incident SLA metrics across {overview?.totalServices ?? 10} microservices.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/demo-control"
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-300 hover:bg-amber-500/20 transition"
          >
            <Flame className="h-3.5 w-3.5" />
            Chaos Control
          </Link>
          <button
            type="button"
            onClick={() => void loadData(false)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-800/80 bg-slate-900/75 p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Fleet Availability</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-white">
              {analytics ? `${Number(analytics.availabilityPercent).toFixed(2)}%` : loading ? '...' : '100.00%'}
            </span>
            <span className="text-xs text-emerald-400">
              {overview?.healthyServices ?? 0}/{overview?.totalServices ?? 10} healthy
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
              style={{
                width: `${
                  overview && overview.totalServices > 0
                    ? Math.round((overview.healthyServices / overview.totalServices) * 100)
                    : 100
                }%`,
              }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-slate-900/75 p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Avg CPU / Memory</span>
            <Cpu className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="text-3xl font-bold text-white">
              {overview ? `${overview.avgCpuPercent.toFixed(1)}%` : '...'}
            </span>
            <span className="text-sm text-slate-400">
              RAM {overview ? `${overview.avgMemoryPercent.toFixed(1)}%` : '...'}
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Network I/O: {overview ? `${overview.networkInMbps.toFixed(1)}↓ / ${overview.networkOutMbps.toFixed(1)}↑ Mbps` : '...'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-slate-900/75 p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Latency & Error Rate</span>
            <Gauge className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="text-3xl font-bold text-white">
              {overview ? `${Math.round(overview.avgLatencyMs)} ms` : '...'}
            </span>
            <span
              className={`text-xs font-medium ${
                (overview?.avgErrorRatePercent ?? 0) > 1 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {overview ? `${overview.avgErrorRatePercent.toFixed(2)}% err` : ''}
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Degraded: {overview?.degradedServices ?? 0} · Unhealthy: {overview?.unhealthyServices ?? 0}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-slate-900/75 p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Incidents & Deploys</span>
            <ShieldAlert className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="text-3xl font-bold text-white">
              {analytics ? analytics.incidents.active_incidents : 0}
            </span>
            <span className="text-xs text-slate-400">active incidents</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
            <span>
              MTTR: <strong className="text-slate-200">{analytics?.incidents.mttr_minutes ?? 0}m</strong>
            </span>
            <span>
              Deploy Success:{' '}
              <strong className="text-emerald-400">{analytics?.deployments.success_rate_percent ?? 100}%</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800/80 bg-slate-900/75 p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">CPU & Memory Utilization by Service (%)</h2>
              <p className="text-xs text-slate-400">Live compute pressure updated every 5 seconds</p>
            </div>
            <Activity className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="cpuGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="memGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#818cf8" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#818cf8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: 8, fontSize: 12 }}
                />
                <Area type="monotone" dataKey="cpu" name="CPU %" stroke="#22d3ee" fill="url(#cpuGrad)" strokeWidth={2} />
                <Area type="monotone" dataKey="memory" name="Memory %" stroke="#818cf8" fill="url(#memGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-slate-900/75 p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Service Response Latency (ms)</h2>
              <p className="text-xs text-slate-400">End-to-end RPC & HTTP handler latency</p>
            </div>
            <Rocket className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: 8, fontSize: 12 }}
                />
                <Bar dataKey="latency" name="Latency (ms)" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Live Service Telemetry Grid */}
      <div className="rounded-xl border border-slate-800/80 bg-slate-900/75 p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Live Service Telemetry Matrix</h2>
            <p className="text-xs text-slate-400">Real-time health and saturation across all registered backend services</p>
          </div>
          <Link
            to="/services"
            className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300"
          >
            Inspect Microservices <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-4">Service</th>
                <th className="py-2.5 px-3">Health</th>
                <th className="py-2.5 px-3">CPU</th>
                <th className="py-2.5 px-3">Memory</th>
                <th className="py-2.5 px-3">Latency</th>
                <th className="py-2.5 px-3">Error Rate</th>
                <th className="py-2.5 pl-3 text-right">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {metrics.map((m) => {
                const cpu = Number(m.cpu_percent || 0);
                const mem = Number(m.memory_percent || 0);
                const lat = Math.round(Number(m.latency_ms || 0));
                const err = Number(m.error_rate_percent || 0);
                return (
                  <tr key={m.service_key} className="hover:bg-slate-800/35 transition">
                    <td className="py-3 pr-4 font-medium text-white">
                      <div className="flex items-center gap-2">
                        <Server className="h-3.5 w-3.5 text-slate-400" />
                        <span>{m.display_name || m.service_key}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          HEALTH_BADGE[m.health_status] ?? HEALTH_BADGE.UNKNOWN
                        }`}
                      >
                        {m.health_status === 'UNHEALTHY' && <AlertTriangle className="h-3 w-3" />}
                        {m.health_status}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full ${cpu > 80 ? 'bg-rose-500' : cpu > 60 ? 'bg-amber-400' : 'bg-cyan-400'}`}
                            style={{ width: `${Math.min(100, cpu)}%` }}
                          />
                        </div>
                        <span className="text-xs text-slate-300">{cpu.toFixed(1)}%</span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full ${mem > 85 ? 'bg-rose-500' : mem > 65 ? 'bg-amber-400' : 'bg-indigo-400'}`}
                            style={{ width: `${Math.min(100, mem)}%` }}
                          />
                        </div>
                        <span className="text-xs text-slate-300">{mem.toFixed(1)}%</span>
                      </div>
                    </td>
                    <td className={`py-3 px-3 text-xs font-medium ${lat > 300 ? 'text-amber-300' : 'text-slate-300'}`}>
                      {lat} ms
                    </td>
                    <td className={`py-3 px-3 text-xs font-medium ${err > 1 ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {err.toFixed(2)}%
                    </td>
                    <td className="py-3 pl-3 text-right text-xs text-slate-500">
                      {new Date(m.recorded_at).toLocaleTimeString()}
                    </td>
                  </tr>
                );
              })}
              {!metrics.length && !loading && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-sm text-slate-500">
                    No metric snapshots available yet.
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
