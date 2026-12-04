import { useCallback, useEffect, useState } from 'react';
import { Activity, CheckCircle2, HeartPulse, RefreshCw, Server, XCircle } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth';
import type { HealthStatus } from '@/types/domain';

interface GatewayProbe {
  service: string;
  status: string;
  httpStatus: number;
  latencyMs: number;
}

interface GatewaySummary {
  gateway: string;
  appMode: string;
  totalDownstream: number;
  healthyDownstream: number;
  unhealthyDownstream: number;
  services: GatewayProbe[];
}

interface MonitoredServiceRow {
  service_key: string;
  display_name: string;
  team_name?: string;
  runtime?: string;
  environment?: string;
  health_status: HealthStatus;
  base_url?: string;
  port?: number;
  last_heartbeat_at?: string;
}

export function MicroservicesHealthPage() {
  const { notify } = useAuth();
  const [gateway, setGateway] = useState<GatewaySummary | null>(null);
  const [services, setServices] = useState<MonitoredServiceRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const [gw, svcs] = await Promise.all([
        apiRequest<GatewaySummary>('/gateway/health-summary'),
        apiRequest<MonitoredServiceRow[]>('/services').catch(() => []),
      ]);
      setGateway(gw);
      setServices(Array.isArray(svcs) ? svcs : []);
    } catch (err) {
      if (!quiet) notify(err instanceof Error ? err.message : 'Failed to load service health', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load(false);
    const id = window.setInterval(() => void load(true), 6000);
    return () => window.clearInterval(id);
  }, [load]);

  const serviceMap = new Map(services.map((s) => [s.service_key, s]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Microservices Health & Probes</h1>
          <p className="mt-1 text-sm text-slate-400">
            Live HTTP `/health` probes executed directly from the API Gateway across all downstream containers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void load(false)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Probe All Services
        </button>
      </div>

      {/* Summary Banner */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
          <div className="flex items-center gap-2 text-xs font-medium uppercase text-slate-400">
            <Server className="h-4 w-4 text-cyan-400" /> Total Downstream
          </div>
          <div className="mt-2 text-2xl font-bold text-white">{gateway?.totalDownstream ?? services.length}</div>
        </div>
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
          <div className="flex items-center gap-2 text-xs font-medium uppercase text-emerald-300">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Passing Probes
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-400">{gateway?.healthyDownstream ?? 0}</div>
        </div>
        <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-4">
          <div className="flex items-center gap-2 text-xs font-medium uppercase text-rose-300">
            <XCircle className="h-4 w-4 text-rose-400" /> Failing Probes
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-400">{gateway?.unhealthyDownstream ?? 0}</div>
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {(gateway?.services ?? []).map((probe) => {
          const meta = serviceMap.get(probe.service);
          const ok = probe.status.toLowerCase() === 'healthy' || probe.status.toUpperCase() === 'HEALTHY';
          return (
            <div
              key={probe.service}
              className="rounded-xl border border-slate-800/80 bg-slate-900/75 p-5 shadow-md hover:border-slate-700 transition"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                      ok
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                        : 'border-rose-500/30 bg-rose-500/10 text-rose-400'
                    }`}
                  >
                    <HeartPulse className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      {meta?.display_name || probe.service}
                    </h3>
                    <p className="font-mono text-[11px] text-slate-400">{probe.service}</p>
                  </div>
                </div>

                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                    ok
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                  }`}
                >
                  {ok ? 'HEALTHY' : probe.status.toUpperCase()}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-slate-800/80 bg-slate-950/60 p-3 text-xs">
                <div>
                  <span className="text-slate-500 block">HTTP</span>
                  <span className="font-mono font-semibold text-slate-200">{probe.httpStatus}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Probe Latency</span>
                  <span className="font-mono font-semibold text-cyan-300">{probe.latencyMs} ms</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Runtime</span>
                  <span className="font-medium text-slate-200">{meta?.runtime || 'Container'}</span>
                </div>
              </div>

              {meta?.team_name && (
                <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                  <span>Owner: {meta.team_name}</span>
                  <span className="flex items-center gap-1 text-slate-500">
                    <Activity className="h-3 w-3" /> {meta.environment || 'docker'}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
