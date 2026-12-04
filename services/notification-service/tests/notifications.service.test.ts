import { describe, expect, it } from 'vitest';
import { NotificationsRepository } from '../src/repositories/notifications.repository';
import { NotificationsService } from '../src/services/notifications.service';

describe('Notification Service', () => {
  it('returns service metadata aligned with service catalog', async () => {
    const service = new NotificationsService(new NotificationsRepository());
    const meta = await service.getServiceMetadata();
    expect(meta.service).toBe('notification-service');
    expect(meta.status).toBe('OPERATIONAL');
  });
});
