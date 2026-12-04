import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search, Terminal } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth';

interface LogEntry {
  id: string;
  service_key: string;
  severity: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'FATAL';
  message: string;
  request_id?: string | null;
  trace_id?: string | null;
  environment?: string;
  created_at?: string;
  timestamp?: string;
}

const LOG_COLOR: Record<string, string> = {
  FATAL: 'text-rose-400 bg-rose-500/15 border-rose-500/30',
  ERROR: 'text-rose-300 bg-rose-500/10 border-rose-500/30',
  WARN: 'text-amber-300 bg-amber-500/10 border-amber-500/30',
  INFO: 'text-cyan-300 bg-cyan-500/10 border-cyan-500/30',
  DEBUG: 'text-slate-400 bg-slate-800 border-slate-700',
};

export function ApplicationLogsPage() {
  const { notify } = useAuth();
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [severity, setSeverity] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (severity) params.set('severity', severity);
      if (search.trim()) params.set('search', search.trim());
      const rows = await apiRequest<LogEntry[]>(`/logs?${params.toString()}`);
      setLogs(Array.isArray(rows) ? rows : []);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to query logs', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify, search, severity]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Centralized Log Explorer</h1>
          <p className="mt-1 text-sm text-slate-400">
            Structured request logs, correlation trace IDs, and audit streams aggregated across microservices.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh Stream
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void load()}
            placeholder="Search log messages, trace IDs, or service names..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs text-white focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
        >
          <option value="">All Levels</option>
          <option value="FATAL">FATAL</option>
          <option value="ERROR">ERROR</option>
          <option value="WARN">WARN</option>
          <option value="INFO">INFO</option>
          <option value="DEBUG">DEBUG</option>
        </select>

        <button
          type="button"
          onClick={() => void load()}
          className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
        >
          Query
        </button>
      </div>

      {/* Log Stream Terminal */}
      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 font-mono text-xs">
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-2.5 text-slate-400">
          <span className="flex items-center gap-2">
            <Terminal className="h-3.5 w-3.5 text-cyan-400" /> Showing {logs.length} structured events
          </span>
        </div>

        <div className="max-h-[540px] divide-y divide-slate-900 overflow-y-auto">
          {logs.map((entry) => {
            const ts = entry.created_at || entry.timestamp;
            return (
              <div key={entry.id} className="flex flex-wrap items-baseline gap-3 px-4 py-2.5 hover:bg-slate-900/70">
                <span className="shrink-0 text-[11px] text-slate-500">
                  {ts ? new Date(ts).toLocaleTimeString() : '--:--:--'}
                </span>
                <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold ${LOG_COLOR[entry.severity] || LOG_COLOR.INFO}`}>
                  {entry.severity}
                </span>
                <span className="shrink-0 text-indigo-300">[{entry.service_key}]</span>
                <span className="flex-1 text-slate-200 break-words">{entry.message}</span>
                {entry.request_id && (
                  <span className="shrink-0 text-[10px] text-slate-500">req:{entry.request_id.slice(0, 8)}</span>
                )}
              </div>
            );
          })}
          {!logs.length && !loading && (
            <div className="py-12 text-center text-slate-500">No log entries found for the current query.</div>
          )}
        </div>
      </div>
    </div>
  );
}
