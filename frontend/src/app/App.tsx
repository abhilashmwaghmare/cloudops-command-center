import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/lib/auth';
import { AppShell } from '@/components/layout/AppShell';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { ExecutiveOverviewPage } from '@/features/overview/ExecutiveOverviewPage';
import { InfrastructureMonitoringPage } from '@/features/infrastructure/InfrastructureMonitoringPage';
import { MicroservicesHealthPage } from '@/features/services/MicroservicesHealthPage';
import { DeploymentManagementPage } from '@/features/deployments/DeploymentManagementPage';
import { IncidentManagementPage } from '@/features/incidents/IncidentManagementPage';
import { AlertCentrePage } from '@/features/alerts/AlertCentrePage';
import { ApplicationLogsPage } from '@/features/logs/ApplicationLogsPage';
import { AnalyticsReportsPage } from '@/features/analytics/AnalyticsReportsPage';
import { TeamManagementPage } from '@/features/teams/TeamManagementPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { InstructorDemoControlPage } from '@/features/demo-control/InstructorDemoControlPage';

const RequireAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-slate-400">
        Verifying session...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <AppShell>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/" element={<RequireAuth><ExecutiveOverviewPage /></RequireAuth>} />
          <Route path="/infrastructure" element={<RequireAuth><InfrastructureMonitoringPage /></RequireAuth>} />
          <Route path="/services" element={<RequireAuth><MicroservicesHealthPage /></RequireAuth>} />
          <Route path="/deployments" element={<RequireAuth><DeploymentManagementPage /></RequireAuth>} />
          <Route path="/incidents" element={<RequireAuth><IncidentManagementPage /></RequireAuth>} />
          <Route path="/alerts" element={<RequireAuth><AlertCentrePage /></RequireAuth>} />
          <Route path="/logs" element={<RequireAuth><ApplicationLogsPage /></RequireAuth>} />
          <Route path="/analytics" element={<RequireAuth><AnalyticsReportsPage /></RequireAuth>} />
          <Route path="/teams" element={<RequireAuth><TeamManagementPage /></RequireAuth>} />
          <Route path="/settings" element={<RequireAuth><SettingsPage /></RequireAuth>} />
          <Route path="/demo-control" element={<RequireAuth><InstructorDemoControlPage /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </AuthProvider>
  );
};
