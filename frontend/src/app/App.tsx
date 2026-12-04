import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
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

export const App: React.FC = () => {
  return (
    <AppShell>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/" element={<ExecutiveOverviewPage />} />
        <Route path="/infrastructure" element={<InfrastructureMonitoringPage />} />
        <Route path="/services" element={<MicroservicesHealthPage />} />
        <Route path="/deployments" element={<DeploymentManagementPage />} />
        <Route path="/incidents" element={<IncidentManagementPage />} />
        <Route path="/alerts" element={<AlertCentrePage />} />
        <Route path="/logs" element={<ApplicationLogsPage />} />
        <Route path="/analytics" element={<AnalyticsReportsPage />} />
        <Route path="/teams" element={<TeamManagementPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/demo-control" element={<InstructorDemoControlPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
};
