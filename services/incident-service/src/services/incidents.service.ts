import { HttpError, type DualEventBus } from '@cloudops/shared';
import { env } from '../config/env';
import type { IncidentRow, IncidentsRepository } from '../repositories/incidents.repository';

export class IncidentsService {
  constructor(
    private readonly repository: IncidentsRepository,
    private readonly eventBus?: DualEventBus,
  ) {}

  async getServiceMetadata() {
    return {
      service: env.SERVICE_NAME,
      domain: 'incidents',
      appMode: env.APP_MODE,
      ownedSchema: 'incidents',
      status: 'OPERATIONAL',
    };
  }

  generateIncidentCode(): string {
    return `INC-${Math.floor(1000 + Math.random() * 9000)}`;
  }

  listIncidents(filters: { status?: string; priority?: string; serviceKey?: string }) {
    return this.repository.listIncidents(filters);
  }

  async getIncident(id: string) {
    const inc = await this.repository.getById(id);
    if (!inc) throw new HttpError(404, 'INCIDENT_NOT_FOUND', `Incident ${id} not found`);
    return inc;
  }

  async createIncident(input: {
    title: string;
    description: string;
    serviceKey: string;
    linkedAlertId?: string | null;
    priority: 'P1' | 'P2' | 'P3' | 'P4';
    assigneeEmail?: string | null;
    reporterEmail: string;
  }) {
    const incidentCode = this.generateIncidentCode();
    const created = await this.repository.createIncident({ ...input, incidentCode });
    await this.emitUpdate(
      created,
      `New ${created.priority} incident ${created.incident_code}: ${created.title}`,
      created.priority === 'P1' ? 'CRITICAL' : 'WARNING',
    );
    return created;
  }

  async updateIncident(id: string, patch: { title?: string; description?: string; priority?: string }) {
    const updated = await this.repository.updateIncident(id, patch);
    if (!updated) throw new HttpError(404, 'INCIDENT_NOT_FOUND', `Incident ${id} not found`);
    await this.emitUpdate(updated, `Incident ${updated.incident_code} details updated`, 'INFO');
    return updated;
  }

  async assignIncident(id: string, assigneeEmail: string, actorEmail: string) {
    const updated = await this.repository.assignIncident(id, assigneeEmail, actorEmail);
    if (!updated) throw new HttpError(404, 'INCIDENT_NOT_FOUND', `Incident ${id} not found`);
    await this.emitUpdate(updated, `Incident ${updated.incident_code} assigned to ${assigneeEmail}`, 'INFO');
    return updated;
  }

  async updateStatus(id: string, status: IncidentRow['status'], actorEmail: string, note?: string) {
    const updated = await this.repository.transitionStatus(id, status, actorEmail, note);
    if (!updated) throw new HttpError(404, 'INCIDENT_NOT_FOUND', `Incident ${id} not found`);
    await this.emitUpdate(updated, `Incident ${updated.incident_code} moved to ${status}`, 'INFO');
    return updated;
  }

  async addTimelineUpdate(id: string, actorEmail: string, summary: string, addAsNote = false) {
    await this.getIncident(id);
    const entry = await this.repository.addTimelineEntry(id, 'UPDATE', actorEmail, summary);
    if (addAsNote) {
      await this.repository.addNote(id, actorEmail, summary);
    }
    return entry;
  }

  async resolveIncident(id: string, actorEmail: string, resolutionNotes: string) {
    const resolved = await this.repository.resolveIncident(id, actorEmail, resolutionNotes);
    if (!resolved) throw new HttpError(404, 'INCIDENT_NOT_FOUND', `Incident ${id} not found`);
    await this.emitUpdate(
      resolved,
      `Incident ${resolved.incident_code} resolved by ${actorEmail}`,
      'SUCCESS',
    );
    return resolved;
  }

  private async emitUpdate(
    incident: Record<string, unknown>,
    message: string,
    severity: 'CRITICAL' | 'WARNING' | 'INFO' | 'SUCCESS',
  ) {
    await this.eventBus
      ?.publish('cloudops:events:incidents', 'cloudops.incidents', 'incidents.updated', incident)
      .catch(() => undefined);

    await this.eventBus
      ?.publish('cloudops:events:notifications', 'cloudops.notifications', 'notifications.dispatch', {
        category: 'INCIDENT',
        severity,
        title: `Incident ${incident.incident_code}`,
        message,
        sourceService: String(incident.service_key || 'incident-service'),
        linkPath: '/incidents',
      })
      .catch(() => undefined);
  }
}
