import { describe, expect, it, vi } from 'vitest';
import type { UsersRepository } from '../src/repositories/users.repository';
import { UsersService } from '../src/services/users.service';

describe('UsersService', () => {
  it('throws 404 when requested user profile does not exist', async () => {
    const repo = { getUserById: vi.fn().mockResolvedValue(null) } as unknown as UsersRepository;
    const service = new UsersService(repo);
    await expect(service.getUser('missing-id')).rejects.toMatchObject({
      statusCode: 404,
      code: 'USER_NOT_FOUND',
    });
  });

  it('lists teams from repository', async () => {
    const repo = {
      listTeams: vi.fn().mockResolvedValue([{ name: 'Platform SRE', member_count: 4 }]),
    } as unknown as UsersRepository;
    const service = new UsersService(repo);
    const teams = await service.listTeams();
    expect(teams).toHaveLength(1);
    expect(teams[0].name).toBe('Platform SRE');
  });
});
