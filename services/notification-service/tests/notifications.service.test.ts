import { describe, expect, it, vi } from 'vitest';
import type { NotificationsRepository } from '../src/repositories/notifications.repository';
import { EmailDispatcher } from '../src/services/email.provider';
import { NotificationsService } from '../src/services/notifications.service';
import type { RealtimeSocketHub } from '../src/services/socket.hub';

describe('NotificationsService & EmailDispatcher', () => {
  it('mocks email delivery cleanly in local mode without SMTP credentials', async () => {
    const dispatcher = new EmailDispatcher();
    const res = await dispatcher.send('sre@cloudops.local', 'Test Alert', 'Body');
    expect(res.provider).toBe('mock');
    expect(res.status).toBe('MOCKED');
  });

  it('persists and broadcasts real-time notifications over Socket.IO hub', async () => {
    const repo = {
      createNotification: vi.fn().mockResolvedValue({
        id: 'n1',
        category: 'ALERT',
        severity: 'CRITICAL',
        title: 'Payment Service Down',
        message: 'Unhealthy',
        source_service: 'payment-service',
        created_at: new Date().toISOString(),
      }),
      recordEmailDelivery: vi.fn().mockResolvedValue(undefined),
    } as unknown as NotificationsRepository;
    const hub = { broadcast: vi.fn(), getConnectedCount: () => 2 } as unknown as RealtimeSocketHub;
    const service = new NotificationsService(repo, hub);

    await service.dispatchNotification({
      category: 'ALERT',
      severity: 'CRITICAL',
      title: 'Payment Service Down',
      message: 'Unhealthy',
      sourceService: 'payment-service',
    });

    expect(hub.broadcast).toHaveBeenCalledWith('notification:new', expect.objectContaining({ id: 'n1' }));
    expect(repo.recordEmailDelivery).toHaveBeenCalledTimes(1);
  });
});
