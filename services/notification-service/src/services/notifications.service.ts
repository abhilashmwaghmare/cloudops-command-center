import { HttpError, type DualEventBus } from '@cloudops/shared';
import { env } from '../config/env';
import type { NotificationsRepository } from '../repositories/notifications.repository';
import { EmailDispatcher } from './email.provider';
import type { RealtimeSocketHub } from './socket.hub';

export class NotificationsService {
  private readonly emailDispatcher = new EmailDispatcher();

  constructor(
    private readonly repository: NotificationsRepository,
    private readonly socketHub: RealtimeSocketHub,
    private readonly eventBus?: DualEventBus,
  ) {}

  async getServiceMetadata() {
    return {
      service: env.SERVICE_NAME,
      domain: 'notifications',
      appMode: env.APP_MODE,
      ownedSchema: 'notifications',
      emailProvider: env.EMAIL_PROVIDER,
      connectedClients: this.socketHub.getConnectedCount(),
      status: 'OPERATIONAL',
    };
  }

  listNotifications(filters: { recipientId?: string | null; unreadOnly?: boolean; limit?: number }) {
    return this.repository.listNotifications(filters);
  }

  async markRead(id: string) {
    const updated = await this.repository.markRead(id);
    if (!updated) throw new HttpError(404, 'NOTIFICATION_NOT_FOUND', `Notification ${id} not found`);
    return updated;
  }

  async markAllRead(recipientId?: string | null) {
    const updatedCount = await this.repository.markAllRead(recipientId);
    return { updatedCount };
  }

  getPreferences(userId: string) {
    return this.repository.getPreferences(userId);
  }

  updatePreferences(
    userId: string,
    patch: { emailEnabled?: boolean; inAppEnabled?: boolean; minSeverity?: 'CRITICAL' | 'WARNING' | 'INFO' },
  ) {
    return this.repository.upsertPreferences(userId, patch);
  }

  async dispatchNotification(input: {
    recipientId?: string | null;
    recipientEmail?: string | null;
    category: 'ALERT' | 'INCIDENT' | 'DEPLOYMENT' | 'SYSTEM' | 'SECURITY';
    severity: 'CRITICAL' | 'WARNING' | 'INFO' | 'SUCCESS';
    title: string;
    message: string;
    sourceService: string;
    linkPath?: string | null;
  }) {
    const saved = await this.repository.createNotification(input);
    this.socketHub.broadcast('notification:new', saved);
    this.socketHub.broadcast('activity:new', {
      id: saved.id,
      category: saved.category,
      severity: saved.severity,
      title: saved.title,
      message: saved.message,
      sourceService: saved.source_service,
      createdAt: saved.created_at,
    });

    if (input.severity === 'CRITICAL' || input.recipientEmail) {
      const targetEmail = input.recipientEmail || 'oncall@cloudops.local';
      const delivery = await this.emailDispatcher.send(targetEmail, `[CloudOps ${input.severity}] ${input.title}`, input.message);
      await this.repository.recordEmailDelivery({
        notificationId: saved.id,
        recipientEmail: targetEmail,
        provider: delivery.provider,
        subject: `[CloudOps ${input.severity}] ${input.title}`,
        status: delivery.status,
        errorMessage: delivery.errorMessage,
      });
    }

    return saved;
  }

  async startEventConsumers(): Promise<void> {
    if (!this.eventBus) return;

    await this.eventBus.subscribe('cloudops:events:metrics', (event) => {
      this.socketHub.broadcast('metrics:update', event.payload);
    });

    await this.eventBus.subscribe('cloudops:events:health', (event) => {
      this.socketHub.broadcast('service:health', event.payload);
    });

    await this.eventBus.subscribe('cloudops:events:alerts', (event) => {
      const wsEvent = event.eventType === 'alerts.triggered' ? 'alert:new' : 'alert:updated';
      this.socketHub.broadcast(wsEvent, event.payload);
    });

    await this.eventBus.subscribe('cloudops:events:deployments', (event) => {
      this.socketHub.broadcast('deployment:updated', event.payload);
    });

    await this.eventBus.subscribe('cloudops:events:incidents', (event) => {
      this.socketHub.broadcast('incident:updated', event.payload);
    });

    await this.eventBus.subscribe('cloudops:events:logs', (event) => {
      this.socketHub.broadcast('log:new', event.payload);
    });

    await this.eventBus.subscribe('cloudops:events:notifications', async (event) => {
      const payload = event.payload as {
        category?: 'ALERT' | 'INCIDENT' | 'DEPLOYMENT' | 'SYSTEM' | 'SECURITY';
        severity?: 'CRITICAL' | 'WARNING' | 'INFO' | 'SUCCESS';
        title?: string;
        message?: string;
        sourceService?: string;
        linkPath?: string;
      };
      await this.dispatchNotification({
        category: payload.category || 'SYSTEM',
        severity: payload.severity || 'INFO',
        title: payload.title || 'CloudOps Event',
        message: payload.message || event.eventType,
        sourceService: payload.sourceService || event.sourceService,
        linkPath: payload.linkPath || '/',
      });
    });
  }
}
