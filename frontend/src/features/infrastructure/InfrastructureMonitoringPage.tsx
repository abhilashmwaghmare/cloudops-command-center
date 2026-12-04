import { useCallback, useEffect, useState } from 'react';
import { Cloud, Cpu, HardDrive, Network, RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DataSourceBadge } from '@/components/ui/DataSourceBadge';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth';
import type { DataSource, HealthStatus } from '@/types/domain';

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

interface CloudWatchStatus {
  mode?: string;
  dataSource?: DataSource;
  enabled?: boolean;
  region?: string;
  namespace?: string;
  message?: string;
}

export function InfrastructureMonitoringPage() {
  const { notify } = useAuth();
  const [metrics, setMetrics] = useState<MetricRow[]>([]);
  const [cw, setCw] = useState<CloudWatchStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const [m, c] = await Promise.all([
        apiRequest<MetricRow[]>('/monitoring/metrics'),
        apiRequest<CloudWatchStatus>('/monitoring/aws-cloudwatch').catch(() => null),
      ]);
      setMetrics(Array.isArray(m) ? m : []);
      if (c) setCw(c);
    } catch (err) {
      if (!quiet) notify(err instanceof Error ? err.message : 'Failed to fetch infrastructure metrics', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load(false);
    const id = window.setInterval(() => void load(true), 5000);
    return () => window.clearInterval(id);
  }, [load]);

  const computeChart = metrics.map((m) => ({
    service: m.service_key.replace('-service', ''),
    CPU: Number(Number(m.cpu_percent || 0).toFixed(1)),
    Memory: Number(Number(m.memory_percent || 0).toFixed(1)),
    Disk: Number(Number(m.disk_percent || 0).toFixed(1)),
  }));

  const netChart = metrics.map((m) => ({
    service: m.service_key.replace('-service', ''),
    Inbound: Number(Number(m.network_in_mbps || 0).toFixed(2)),
    Outbound: Number(Number(m.network_out_mbps || 0).toFixed(2)),
  }));

  const avgDisk = metrics.length
    ? metrics.reduce((s, m) => s + Number(m.disk_percent || 0), 0) / metrics.length
    : 0;
  const totalNetIn = metrics.reduce((s, m) => s + Number(m.network_in_mbps || 0), 0);
  const totalNetOut = metrics.reduce((s, m) => s + Number(m.network_out_mbps || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-white">Infrastructure Telemetry</h1>
            <DataSourceBadge source={metrics[0]?.data_source ?? 'SIMULATED'} />
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Host & container compute saturation, storage headroom, and network throughput per node.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void load(false)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Sync Telemetry
        </button>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
          <div className="flex items-center gap-2 text-xs font-medium uppercase text-slate-400">
            <Cpu className="h-4 w-4 text-cyan-400" /> Active Compute Nodes
          </div>
          <div className="mt-2 text-2xl font-bold text-white">{metrics.length} Pods / Containers</div>
          <p className="mt-1 text-xs text-slate-500">Live polling every 5 seconds</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
          <div className="flex items-center gap-2 text-xs font-medium uppercase text-slate-400">
            <HardDrive className="h-4 w-4 text-indigo-400" /> Mean Disk Utilization
          </div>
          <div className="mt-2 text-2xl font-bold text-white">{avgDisk.toFixed(1)}%</div>
          <p className="mt-1 text-xs text-slate-500">EBS & container overlay volumes</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
          <div className="flex items-center gap-2 text-xs font-medium uppercase text-slate-400">
            <Network className="h-4 w-4 text-emerald-400" /> Aggregate Network I/O
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {totalNetIn.toFixed(1)}↓ / {totalNetOut.toFixed(1)}↑ Mbps
          </div>
          <p className="mt-1 text-xs text-slate-500">
            CloudWatch Adapter: {cw?.enabled ? `Enabled (${cw.region})` : 'Local Simulated Telemetry'}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
          <h2 className="mb-3 text-sm font-semibold text-white">CPU, Memory & Disk Saturation (%)</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={computeChart} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="service" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="CPU" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Memory" fill="#818cf8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Disk" fill="#34d399" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
          <h2 className="mb-3 text-sm font-semibold text-white">Network Bandwidth In / Out (Mbps)</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={netChart} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="service" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Inbound" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Outbound" fill="#a78bfa" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* CloudWatch Adapter Notice */}
      <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs text-slate-300">
        <Cloud className="h-4 w-4 shrink-0 text-cyan-400" />
        <div>
          <span className="font-semibold text-white">Telemetry Collector Status:</span>{' '}
          {cw?.message || 'Collecting high-resolution host & container metrics across the Docker service mesh.'}
        </div>
      </div>
    </div>
  );
}
