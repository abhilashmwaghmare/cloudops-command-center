import React from 'react';
import { DataSourceBadge } from '@/components/ui/DataSourceBadge';

export const InstructorDemoControlPage: React.FC = () => {
  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Instructor Demo Control Panel</h2>
          <p className="text-sm text-slate-400">Trigger NORMAL, HIGH_CPU, HIGH_MEMORY, HIGH_LATENCY, SERVICE_FAILURE, and RECOVERY scenarios.</p>
        </div>
        <DataSourceBadge source="SIMULATED" />
      </header>
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 text-sm text-slate-300">
        Feature module mounted at <code className="text-blue-400">/demo-control</code>. Full interactive charts, tables, and live Socket.IO bindings connect in Phase 6 &amp; Phase 7.
      </div>
    </section>
  );
};
