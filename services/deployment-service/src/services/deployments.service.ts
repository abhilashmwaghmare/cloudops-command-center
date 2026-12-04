import { HttpError, type DualEventBus } from '@cloudops/shared';
import { env } from '../config/env';
import type { DeploymentRow, DeploymentsRepository } from '../repositories/deployments.repository';

export class DeploymentsService {
  constructor(
    private readonly repository: DeploymentsRepository,
    private readonly eventBus?: DualEventBus,
  ) {}

  async getServiceMetadata() {
    return {
      service: env.SERVICE_NAME,
      domain: 'deployments',
      appMode: env.APP_MODE,
      ownedSchema: 'deployments',
      status: 'OPERATIONAL',
    };
  }

  listDeployments(filters: { serviceKey?: string; environment?: string; status?: string }) {
    return this.repository.listDeployments(filters);
  }

  async getDeployment(id: string) {
    const record = await this.repository.getById(id);
    if (!record) throw new HttpError(404, 'DEPLOYMENT_NOT_FOUND', `Deployment ${id} not found`);
    return record;
  }

  async createDeployment(input: {
    serviceKey: string;
    version: string;
    gitCommitSha: string;
    environment: 'dev' | 'staging' | 'production';
    initiatedBy?: string | null;
    initiatedByEmail: string;
    releaseNotes?: string;
  }) {
    const initialStatus = input.environment === 'production' ? 'PENDING_APPROVAL' : 'SUCCEEDED';
    const created = await this.repository.createDeployment({
      ...input,
      status: initialStatus,
    });
    await this.emitUpdate(created, `Deployment ${created.service_key}@${created.version} created (${initialStatus})`);
    return created;
  }

  async approveDeployment(id: string, approverId: string | null, approverEmail: string, comment?: string) {
    const current = await this.getDeployment(id);
    if (current.status !== 'PENDING_APPROVAL') {
      throw new HttpError(400, 'INVALID_STATE', `Deployment is ${current.status}, expected PENDING_APPROVAL`);
    }
    await this.repository.recordApproval(id, approverId, approverEmail, 'APPROVED', comment);
    const updated = await this.repository.updateStatus(
      id,
      'SUCCEEDED',
      `Approved by ${approverEmail} and deployed successfully`,
    );
    await this.emitUpdate(updated!, `Production deployment ${current.service_key}@${current.version} succeeded`);
    return updated;
  }

  async rejectDeployment(id: string, approverId: string | null, approverEmail: string, comment?: string) {
    const current = await this.getDeployment(id);
    if (current.status !== 'PENDING_APPROVAL') {
      throw new HttpError(400, 'INVALID_STATE', `Deployment is ${current.status}, expected PENDING_APPROVAL`);
    }
    await this.repository.recordApproval(id, approverId, approverEmail, 'REJECTED', comment);
    const updated = await this.repository.updateStatus(
      id,
      'REJECTED',
      `Rejected by ${approverEmail}: ${comment || 'No reason provided'}`,
    );
    await this.emitUpdate(updated!, `Deployment ${current.service_key}@${current.version} rejected`);
    return updated;
  }

  async rollbackDeployment(id: string, actorId: string | null, actorEmail: string, reason?: string) {
    const target = await this.getDeployment(id);
    await this.repository.updateStatus(
      id,
      'ROLLED_BACK',
      `Rolled back by ${actorEmail}: ${reason || 'Operational rollback'}`,
    );

    const rollbackRelease = await this.repository.createDeployment({
      serviceKey: target.service_key,
      version: `${target.version}-rollback`,
      gitCommitSha: target.git_commit_sha,
      environment: target.environment,
      status: 'SUCCEEDED',
      initiatedBy: actorId,
      initiatedByEmail: actorEmail,
      rollbackOfId: target.id,
      releaseNotes: reason || `Rollback of ${target.version}`,
    });

    await this.emitUpdate(
      rollbackRelease,
      `Rollback executed for ${target.service_key} (${target.environment}) by ${actorEmail}`,
      'WARNING',
    );
    return rollbackRelease;
  }

  private async emitUpdate(
    deployment: DeploymentRow,
    message: string,
    severity: 'INFO' | 'WARNING' = 'INFO',
  ) {
    await this.eventBus
      ?.publish('cloudops:events:deployments', 'cloudops.deployments', 'deployments.updated', deployment)
      .catch(() => undefined);

    await this.eventBus
      ?.publish('cloudops:events:notifications', 'cloudops.notifications', 'notifications.dispatch', {
        category: 'DEPLOYMENT',
        severity,
        title: `Deployment Update: ${deployment.service_key}`,
        message,
        sourceService: String(deployment.service_key || 'deployment-service'),
        linkPath: '/deployments',
      })
      .catch(() => undefined);
  }
}
