import { useCallback, useEffect, useState } from 'react';
import { BellRing, Save, Settings } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth';

interface PreferencesState {
  email_enabled: boolean;
  in_app_enabled: boolean;
  slack_webhook_url: string;
  critical_only: boolean;
}

export function SettingsPage() {
  const { user, notify } = useAuth();
  const [prefs, setPrefs] = useState<PreferencesState>({
    email_enabled: true,
    in_app_enabled: true,
    slack_webhook_url: '',
    critical_only: false,
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiRequest<Partial<PreferencesState>>('/notifications/preferences');
      setPrefs((prev) => ({
        ...prev,
        email_enabled: res.email_enabled ?? prev.email_enabled,
        in_app_enabled: res.in_app_enabled ?? prev.in_app_enabled,
        slack_webhook_url: res.slack_webhook_url ?? '',
        critical_only: res.critical_only ?? false,
      }));
    } catch {
      // keep defaults
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiRequest('/notifications/preferences', {
        method: 'PATCH',
        body: JSON.stringify(prefs),
      });
      notify('Notification preferences saved', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save preferences', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Platform & Operator Settings</h1>
        <p className="mt-1 text-sm text-slate-400">
          Configure session identity, real-time alert routing, and webhook integrations.
        </p>
      </div>

      {/* Session Card */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Settings className="h-4 w-4 text-cyan-400" /> Authenticated Session
        </div>
        {user ? (
          <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
              <span className="block text-slate-500">Operator</span>
              <span className="font-semibold text-white">{user.name || user.email}</span>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
              <span className="block text-slate-500">Email</span>
              <span className="font-mono text-slate-200">{user.email}</span>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
              <span className="block text-slate-500">RBAC Role</span>
              <span className="font-semibold text-cyan-300">{user.role}</span>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-xs text-amber-400">Sign in to inspect and save personal preferences.</p>
        )}
      </div>

      {/* Notification Preferences */}
      <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/75 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <BellRing className="h-4 w-4 text-amber-400" /> Alert Routing Channels
        </div>

        <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-4 py-3 text-sm text-slate-200">
          <span>Real-time In-App Socket.IO Toasts</span>
          <input
            type="checkbox"
            checked={prefs.in_app_enabled}
            onChange={(e) => setPrefs((p) => ({ ...p, in_app_enabled: e.target.checked }))}
            className="h-4 w-4 accent-cyan-500"
          />
        </label>

        <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-4 py-3 text-sm text-slate-200">
          <span>Email Escalations (CRITICAL & P1 Incidents)</span>
          <input
            type="checkbox"
            checked={prefs.email_enabled}
            onChange={(e) => setPrefs((p) => ({ ...p, email_enabled: e.target.checked }))}
            className="h-4 w-4 accent-cyan-500"
          />
        </label>

        <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-4 py-3 text-sm text-slate-200">
          <span>Critical-Only Quiet Mode</span>
          <input
            type="checkbox"
            checked={prefs.critical_only}
            onChange={(e) => setPrefs((p) => ({ ...p, critical_only: e.target.checked }))}
            className="h-4 w-4 accent-cyan-500"
          />
        </label>

        <div>
          <label className="block text-xs text-slate-400">Slack / Webhook Endpoint (Optional)</label>
          <input
            value={prefs.slack_webhook_url}
            onChange={(e) => setPrefs((p) => ({ ...p, slack_webhook_url: e.target.value }))}
            placeholder="https://hooks.slack.com/services/..."
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        </div>

        <button
          type="button"
          disabled={!user || saving}
          onClick={() => void handleSave()}
          className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? 'Saving...' : 'Save Preferences'}
        </button>
      </div>
    </div>
  );
}
