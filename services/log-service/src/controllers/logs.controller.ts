import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { HttpError } from '@cloudops/shared';
import type { LogsService } from '../services/logs.service';

const ingestLogSchema = z.object({
  serviceKey: z.string().min(2).max(80),
  severity: z.enum(['DEBUG', 'INFO', 'WARN', 'ERROR', 'FATAL']),
  message: z.string().min(1),
  requestId: z.string().max(128).nullable().optional(),
  traceId: z.string().max(128).nullable().optional(),
  environment: z.string().max(32).optional(),
  metadata: z.record(z.unknown()).optional(),
});

const auditLogSchema = z.object({
  actorEmail: z.string().email(),
  actorRole: z.string().max(50).optional(),
  action: z.string().min(2).max(120),
  resourceType: z.string().min(2).max(64),
  resourceId: z.string().max(128).optional(),
  outcome: z.enum(['SUCCESS', 'FAILURE', 'DENIED']).optional(),
  details: z.record(z.unknown()).optional(),
});

export class LogsController {
  constructor(private readonly service: LogsService) {}

  getStatus = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.getServiceMetadata() });
    } catch (err) {
      next(err);
    }
  };

  listLogs = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({
        data: await this.service.queryLogs({
          serviceKey: typeof req.query.serviceKey === 'string' ? req.query.serviceKey : undefined,
          severity: typeof req.query.severity === 'string' ? req.query.severity : undefined,
          requestId: typeof req.query.requestId === 'string' ? req.query.requestId : undefined,
          traceId: typeof req.query.traceId === 'string' ? req.query.traceId : undefined,
          search: typeof req.query.search === 'string' ? req.query.search : undefined,
          from: typeof req.query.from === 'string' ? req.query.from : undefined,
          to: typeof req.query.to === 'string' ? req.query.to : undefined,
          limit: req.query.limit ? Number(req.query.limit) : 100,
          offset: req.query.offset ? Number(req.query.offset) : 0,
        }),
      });
    } catch (err) {
      next(err);
    }
  };

  ingestLog = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = ingestLogSchema.safeParse(req.body);
      if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid log payload', parsed.error.flatten());
      const requestId = parsed.data.requestId || (req.headers['x-request-id'] as string) || null;
      res.status(201).json({ data: await this.service.ingestLog({ ...parsed.data, requestId }) });
    } catch (err) {
      next(err);
    }
  };

  getStats = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.getStats() });
    } catch (err) {
      next(err);
    }
  };

  listAuditLogs = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const limit = req.query.limit ? Number(req.query.limit) : 100;
      res.status(200).json({ data: await this.service.listAuditLogs(limit) });
    } catch (err) {
      next(err);
    }
  };

  createAuditLog = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = auditLogSchema.safeParse(req.body);
      if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid audit log payload');
      const actorId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : null;
      const requestId = typeof req.headers['x-request-id'] === 'string' ? req.headers['x-request-id'] : null;
      res.status(201).json({
        data: await this.service.recordAuditLog({ ...parsed.data, actorId, requestId, ipAddress: req.ip }),
      });
    } catch (err) {
      next(err);
    }
  };
}
