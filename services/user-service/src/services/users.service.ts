import { HttpError } from '@cloudops/shared';
import { env } from '../config/env';
import type { UsersRepository } from '../repositories/users.repository';

export class UsersService {
  constructor(private readonly repository: UsersRepository) {}

  async getServiceMetadata() {
    return {
      service: env.SERVICE_NAME,
      domain: 'users',
      appMode: env.APP_MODE,
      ownedSchema: 'users',
      status: 'OPERATIONAL',
    };
  }

  listUsers(search?: string) {
    return this.repository.listUsers(search);
  }

  async getUser(id: string) {
    const user = await this.repository.getUserById(id);
    if (!user) throw new HttpError(404, 'USER_NOT_FOUND', `User ${id} not found`);
    return user;
  }

  createUser(input: { id?: string; email: string; fullName: string; jobTitle?: string; roleCode?: string }) {
    return this.repository.createUser(input);
  }

  async updateUser(
    id: string,
    patch: { fullName?: string; jobTitle?: string; status?: string; roleCode?: string },
  ) {
    const updated = await this.repository.updateUser(id, patch);
    if (!updated) throw new HttpError(404, 'USER_NOT_FOUND', `User ${id} not found`);
    return updated;
  }

  async deleteUser(id: string) {
    const deleted = await this.repository.deleteUser(id);
    if (!deleted) throw new HttpError(404, 'USER_NOT_FOUND', `User ${id} not found`);
    return { deleted: true, id };
  }

  listActivity(userId: string) {
    return this.repository.listActivity(userId);
  }

  recordActivity(
    userId: string,
    input: { action: string; targetType?: string; targetId?: string; details?: Record<string, unknown> },
  ) {
    return this.repository.recordActivity(userId, input.action, input.targetType, input.targetId, input.details);
  }

  listTeams() {
    return this.repository.listTeams();
  }

  createTeam(input: { name: string; description?: string; oncallChannel?: string }) {
    return this.repository.createTeam(input);
  }

  async addTeamMember(teamId: string, userId: string, teamRole?: string) {
    await this.repository.addTeamMember(teamId, userId, teamRole);
    return { teamId, userId, teamRole: teamRole || 'MEMBER' };
  }

  async removeTeamMember(teamId: string, userId: string) {
    await this.repository.removeTeamMember(teamId, userId);
    return { removed: true, teamId, userId };
  }

  listRoles() {
    return this.repository.listRoles();
  }

  listPermissions() {
    return this.repository.listPermissions();
  }
}
