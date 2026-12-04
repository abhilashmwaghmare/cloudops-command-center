import { describe, expect, it, vi } from 'vitest';
import type { LogsRepository } from '../src/repositories/logs.repository';
import { LogsService } from '../src/services/logs.service';

describe('LogsService', () => {
  it('passes requestId and severity filters cleanly to repository', async () => {
    const queryLogs = vi.fn().mockResolvedValue([{ id: 'l1', severity: 'ERROR', request_id: 'req-42' }]);
    const repo = { queryLogs } as unknown as LogsRepository;
    const service = new LogsService(repo);

    const rows = await service.queryLogs({ serviceKey: 'payment-service', severity: 'ERROR', requestId: 'req-42' });
    expect(rows).toHaveLength(1);
    expect(queryLogs).toHaveBeenCalledWith(expect.objectContaining({ requestId: 'req-42', severity: 'ERROR' }));
  });
});
