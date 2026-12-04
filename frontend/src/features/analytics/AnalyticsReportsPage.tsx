import React from 'react';
import { DataSourceBadge } from '@/components/ui/DataSourceBadge';

export const AnalyticsReportsPage: React.FC = () => {
  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Analytics & Reports</h2>
          <p className="text-sm text-slate-400">FastAPI availability SLOs, MTTR, deployment success rates, and exportable reports.</p>
        </div>
        <DataSourceBadge source="SIMULATED" />
      </header>
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 text-sm text-slate-300">
        Feature module mounted at <code className="text-blue-400">/analytics</code>. Full interactive charts, tables, and live Socket.IO bindings connect in Phase 6 &amp; Phase 7.
      </div>
    </section>
  );
};
