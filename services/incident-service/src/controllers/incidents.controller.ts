import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { HttpError } from '@cloudops/shared';
import type { IncidentsService } from '../services/incidents.service';

const createIncidentSchema = z.object({
  title: z.string().min(4).max(240),
  description: z.string().min(4),
  serviceKey: z.string().min(2).max(80),
  linkedAlertId: z.string().uuid().nullable().optional(),
  priority: z.enum(['P1', 'P2', 'P3', 'P4']).default('P2'),
  assigneeEmail: z.string().email().nullable().optional(),
});

const statusSchema = z.object({
  status: z.enum(['OPEN', 'INVESTIGATING', 'MITIGATED', 'RESOLVED', 'POSTMORTEM']),
  note: z.string().max(1000).optional(),
});

export class IncidentsController {
  constructor(private readonly service: IncidentsService) {}

  getStatus = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.getServiceMetadata() });
    } catch (err) {
      next(err);
    }
  };

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({
        data: await this.service.listIncidents({
          status: typeof req.query.status === 'string' ? req.query.status : undefined,
          priority: typeof req.query.priority === 'string' ? req.query.priority : undefined,
          serviceKey: typeof req.query.serviceKey === 'string' ? req.query.serviceKey : undefined,
        }),
      });
    } catch (err) {
      next(err);
    }
  };

  getById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.getIncident(req.params.id) });
    } catch (err) {
      next(err);
    }
  };

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = createIncidentSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid incident payload', parsed.error.flatten());
      }
      const reporterEmail = (req.headers['x-user-email'] as string) || 'sre@cloudops.local';
      res.status(201).json({ data: await this.service.createIncident({ ...parsed.data, reporterEmail }) });
    } catch (err) {
      next(err);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.updateIncident(req.params.id, req.body || {}) });
    } catch (err) {
      next(err);
    }
  };

  assign = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = z.object({ assigneeEmail: z.string().email() }).safeParse(req.body);
      if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Valid assigneeEmail required');
      const actorEmail = (req.headers['x-user-email'] as string) || 'sre@cloudops.local';
      res.status(200).json({
        data: await this.service.assignIncident(req.params.id, parsed.data.assigneeEmail, actorEmail),
      });
    } catch (err) {
      next(err);
    }
  };

  updateStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = statusSchema.safeParse(req.body);
      if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid status payload');
      const actorEmail = (req.headers['x-user-email'] as string) || 'sre@cloudops.local';
      res.status(200).json({
        data: await this.service.updateStatus(req.params.id, parsed.data.status, actorEmail, parsed.data.note),
      });
    } catch (err) {
      next(err);
    }
  };

  addTimeline = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = z.object({ summary: z.string().min(2), addAsNote: z.boolean().optional() }).safeParse(req.body);
      if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Timeline summary required');
      const actorEmail = (req.headers['x-user-email'] as string) || 'sre@cloudops.local';
      res.status(201).json({
        data: await this.service.addTimelineUpdate(
          req.params.id,
          actorEmail,
          parsed.data.summary,
          parsed.data.addAsNote,
        ),
      });
    } catch (err) {
      next(err);
    }
  };

  resolve = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = z.object({ resolutionNotes: z.string().min(4) }).safeParse(req.body);
      if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'resolutionNotes required');
      const actorEmail = (req.headers['x-user-email'] as string) || 'sre@cloudops.local';
      res.status(200).json({
        data: await this.service.resolveIncident(req.params.id, actorEmail, parsed.data.resolutionNotes),
      });
    } catch (err) {
      next(err);
    }
  };
}
