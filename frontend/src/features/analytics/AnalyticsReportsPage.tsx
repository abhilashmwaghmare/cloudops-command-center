import { FormEvent, useCallback, useEffect, useState } from 'react';
import { BarChart3, Download, FileSpreadsheet, Plus, RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiDownload, apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth';

interface AvailabilityRow {
  service_key: string;
  availability_percent: number;
  avg_latency_ms: number;
}

interface ReportRow {
  id: string;
  report_name: string;
  report_type: string;
  created_by_email?: string;
  created_at: string;
}

export function AnalyticsReportsPage() {
  const { notify } = useAuth();
  const [availability, setAvailability] = useState<AvailabilityRow[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [reportName, setReportName] = useState('Weekly SRE Reliability Digest');
  const [reportType, setReportType] = useState('EXECUTIVE_SUMMARY');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [avail, reps] = await Promise.all([
        apiRequest<AvailabilityRow[]>('/analytics/availability').catch(() => []),
        apiRequest<ReportRow[]>('/reports').catch(() => []),
      ]);
      setAvailability(Array.isArray(avail) ? avail : []);
      setReports(Array.isArray(reps) ? reps : []);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load analytics', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const generateReport = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/reports', {
        method: 'POST',
        body: JSON.stringify({
          report_name: reportName,
          report_type: reportType,
          export_to_s3: false,
        }),
      });
      notify('Analytics report snapshot generated', 'success');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to generate report', 'error');
    }
  };

  const downloadReport = async (rep: ReportRow, fmt: 'csv' | 'json') => {
    try {
      await apiDownload(`/reports/${rep.id}/export?fmt=${fmt}`, `${rep.report_name.replace(/\s+/g, '_')}.${fmt}`);
      notify(`Exported ${fmt.toUpperCase()} report`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Analytics & SLA Reports</h1>
          <p className="mt-1 text-sm text-slate-400">
            Service uptime percentages, latency baselines, and downloadable CSV / JSON executive compliance snapshots.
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

      {/* Availability Chart */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
          <BarChart3 className="h-4 w-4 text-cyan-400" /> Per-Service SLA Availability (%)
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={availability.map((a) => ({
                service: a.service_key.replace('-service', ''),
                uptime: Number(Number(a.availability_percent || 100).toFixed(2)),
              }))}
              margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="service" tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: 8 }} />
              <Bar dataKey="uptime" name="Availability %" fill="#10b981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Generate Report */}
      <form
        onSubmit={(e) => void generateReport(e)}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-4"
      >
        <div className="flex-1 min-w-[220px]">
          <label className="block text-xs text-slate-400">Report Title</label>
          <input
            required
            value={reportName}
            onChange={(e) => setReportName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        </div>
        <div className="w-56">
          <label className="block text-xs text-slate-400">Report Template</label>
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            <option value="EXECUTIVE_SUMMARY">EXECUTIVE_SUMMARY</option>
            <option value="AVAILABILITY_SLA">AVAILABILITY_SLA</option>
            <option value="DEPLOYMENT_DORA">DEPLOYMENT_DORA</option>
            <option value="INCIDENT_POSTMORTEM">INCIDENT_POSTMORTEM</option>
          </select>
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
        >
          <Plus className="h-3.5 w-3.5" /> Generate Snapshot
        </button>
      </form>

      {/* Saved Reports List */}
      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/75">
        <div className="border-b border-slate-800 px-4 py-3 text-sm font-semibold text-white flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4 text-indigo-400" /> Exportable Reports ({reports.length})
        </div>
        <div className="divide-y divide-slate-800">
          {reports.map((rep) => (
            <div key={rep.id} className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5">
              <div>
                <div className="text-sm font-medium text-white">{rep.report_name}</div>
                <div className="text-xs text-slate-400">
                  {rep.report_type} · Generated {new Date(rep.created_at).toLocaleString()}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void downloadReport(rep, 'csv')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-400" /> CSV
                </button>
                <button
                  type="button"
                  onClick={() => void downloadReport(rep, 'json')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5 text-cyan-400" /> JSON
                </button>
              </div>
            </div>
          ))}
          {!reports.length && !loading && (
            <div className="py-10 text-center text-sm text-slate-500">No reports generated yet.</div>
          )}
        </div>
      </div>
    </div>
  );
}
