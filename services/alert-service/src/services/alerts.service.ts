import { HttpError, type DualEventBus } from '@cloudops/shared';
import { env } from '../config/env';
import type { AlertsRepository } from '../repositories/alerts.repository';
import {
  evaluateRulesAgainstMetric,
  type AlertRule,
  type IncomingMetricEvent,
} from './evaluator';

export class AlertsService {
  constructor(
    private readonly repository: AlertsRepository,
    private readonly eventBus?: DualEventBus,
  ) {}

  async getServiceMetadata() {
    return {
      service: env.SERVICE_NAME,
      domain: 'alerts',
      appMode: env.APP_MODE,
      ownedSchema: 'alerts',
      status: 'OPERATIONAL',
    };
  }

  listRules() {
    return this.repository.listRules();
  }

  createRule(input: {
    name: string;
    serviceKey?: string | null;
    metricName: AlertRule['metric_name'];
    operator: AlertRule['operator'];
    thresholdValue: number;
    severity: AlertRule['severity'];
    createdBy?: string | null;
  }) {
    return this.repository.createRule(input);
  }

  async updateRule(id: string, patch: { thresholdValue?: number; severity?: string; isEnabled?: boolean }) {
    const updated = await this.repository.updateRule(id, patch);
    if (!updated) throw new HttpError(404, 'RULE_NOT_FOUND', `Alert rule ${id} not found`);
    return updated;
  }

  async deleteRule(id: string) {
    const deleted = await this.repository.deleteRule(id);
    if (!deleted) throw new HttpError(404, 'RULE_NOT_FOUND', `Alert rule ${id} not found`);
    return { deleted: true, id };
  }

  listAlerts(filters: { status?: string; severity?: string; serviceKey?: string }) {
    return this.repository.listAlerts(filters);
  }

  async getAlert(id: string) {
    const alert = await this.repository.getAlertById(id);
    if (!alert) throw new HttpError(404, 'ALERT_NOT_FOUND', `Alert ${id} not found`);
    return alert;
  }

  async acknowledgeAlert(id: string, actorId?: string | null, note?: string) {
    const updated = await this.repository.acknowledgeAlert(id, actorId, note);
    if (!updated) throw new HttpError(404, 'ALERT_NOT_OPEN', `Alert ${id} not found or not open`);
    await this.publishAlertEvent('alerts.updated', updated);
    return updated;
  }

  async resolveAlert(id: string, actorId?: string | null, note?: string) {
    const updated = await this.repository.resolveAlert(id, actorId, note);
    if (!updated) throw new HttpError(404, 'ALERT_NOT_ACTIVE', `Alert ${id} not found or already resolved`);
    await this.publishAlertEvent('alerts.updated', updated);
    return updated;
  }

  async processMetricEvent(metric: IncomingMetricEvent, correlationId?: string) {
    const rules = await this.repository.listRules();
    const { breached, healthy } = evaluateRulesAgainstMetric(rules, metric);

    for (const { rule, value } of breached) {
      const { alert, created } = await this.repository.upsertActiveAlert({
        ruleId: rule.id,
        serviceKey: metric.serviceKey,
        title: `${rule.name} on ${metric.serviceKey}`,
        message: `[${metric.dataSource}] ${rule.metric_name} reached ${value} (threshold ${rule.operator} ${rule.threshold_value})`,
        severity: rule.severity,
        metricValue: value,
        thresholdValue: Number(rule.threshold_value),
        dataSource: metric.dataSource,
      });

      if (created) {
        await this.publishAlertEvent('alerts.triggered', alert, correlationId);
        await this.eventBus
          ?.publish(
            'cloudops:events:notifications',
            'cloudops.notifications',
            'notifications.dispatch',
            {
              category: 'ALERT',
              severity: alert.severity,
              title: alert.title,
              message: alert.message,
              sourceService: metric.serviceKey,
              linkPath: '/alerts',
            },
            correlationId,
          )
          .catch(() => undefined);
      }
    }

    for (const { rule } of healthy) {
      const resolved = await this.repository.autoResolveRuleAlert(rule.id, metric.serviceKey);
      if (resolved) {
        await this.publishAlertEvent('alerts.updated', resolved, correlationId);
      }
    }
  }

  async ingestAlertmanagerWebhook(alertsPayload: Array<Record<string, unknown>>) {
    const processed = [];
    for (const item of alertsPayload) {
      const labels = (item.labels as Record<string, string>) || {};
      const annotations = (item.annotations as Record<string, string>) || {};
      const severityRaw = (labels.severity || 'warning').toUpperCase();
      const severity = severityRaw === 'CRITICAL' ? 'CRITICAL' : severityRaw === 'INFO' ? 'INFO' : 'WARNING';

      const { alert } = await this.repository.upsertActiveAlert({
        ruleId: null,
        serviceKey: labels.service || labels.instance || 'platform',
        title: annotations.summary || labels.alertname || 'Prometheus Alert',
        message: annotations.description || 'Alert received from Alertmanager webhook',
        severity,
        metricValue: null,
        thresholdValue: null,
        dataSource: 'PROMETHEUS',
      });
      processed.push(alert);
      await this.publishAlertEvent('alerts.triggered', alert);
    }
    return processed;
  }

  async startEventConsumer(): Promise<void> {
    if (!this.eventBus) return;
    await this.eventBus.subscribe('cloudops:events:metrics', async (event) => {
      if (event.eventType === 'metrics.ingested') {
        await this.processMetricEvent(event.payload as unknown as IncomingMetricEvent, event.correlationId);
      }
    });
  }

  private async publishAlertEvent(eventType: string, alert: Record<string, unknown>, correlationId?: string) {
    await this.eventBus
      ?.publish('cloudops:events:alerts', 'cloudops.alerts', eventType, alert, correlationId)
      .catch(() => undefined);
  }
}
