import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { HttpError } from '@cloudops/shared';
import type { AlertsService } from '../services/alerts.service';

const createRuleSchema = z.object({
  name: z.string().min(3).max(160),
  serviceKey: z.string().max(80).nullable().optional(),
  metricName: z.enum([
    'cpu_percent',
    'memory_percent',
    'disk_percent',
    'latency_ms',
    'error_rate_percent',
    'health_status',
  ]),
  operator: z.enum(['GT', 'GTE', 'LT', 'EQ', 'NEQ']),
  thresholdValue: z.coerce.number(),
  severity: z.enum(['CRITICAL', 'WARNING', 'INFO']),
});

const updateRuleSchema = z.object({
  thresholdValue: z.coerce.number().optional(),
  severity: z.enum(['CRITICAL', 'WARNING', 'INFO']).optional(),
  isEnabled: z.boolean().optional(),
});

export class AlertsController {
  constructor(private readonly service: AlertsService) {}

  getStatus = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.getServiceMetadata() });
    } catch (err) {
      next(err);
    }
  };

  listAlerts = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const filters = {
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        severity: typeof req.query.severity === 'string' ? req.query.severity : undefined,
        serviceKey: typeof req.query.serviceKey === 'string' ? req.query.serviceKey : undefined,
      };
      res.status(200).json({ data: await this.service.listAlerts(filters) });
    } catch (err) {
      next(err);
    }
  };

  getAlert = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.getAlert(req.params.id) });
    } catch (err) {
      next(err);
    }
  };

  acknowledgeAlert = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actorId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : null;
      const note = typeof req.body?.note === 'string' ? req.body.note : undefined;
      res.status(200).json({ data: await this.service.acknowledgeAlert(req.params.id, actorId, note) });
    } catch (err) {
      next(err);
    }
  };

  resolveAlert = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actorId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : null;
      const note = typeof req.body?.note === 'string' ? req.body.note : undefined;
      res.status(200).json({ data: await this.service.resolveAlert(req.params.id, actorId, note) });
    } catch (err) {
      next(err);
    }
  };

  listRules = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.listRules() });
    } catch (err) {
      next(err);
    }
  };

  createRule = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = createRuleSchema.safeParse(req.body);
      if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid alert rule', parsed.error.flatten());
      const createdBy = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : null;
      res.status(201).json({ data: await this.service.createRule({ ...parsed.data, createdBy }) });
    } catch (err) {
      next(err);
    }
  };

  updateRule = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = updateRuleSchema.safeParse(req.body);
      if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid rule update', parsed.error.flatten());
      res.status(200).json({ data: await this.service.updateRule(req.params.id, parsed.data) });
    } catch (err) {
      next(err);
    }
  };

  deleteRule = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.deleteRule(req.params.id) });
    } catch (err) {
      next(err);
    }
  };

  alertmanagerWebhook = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const list = Array.isArray(req.body?.alerts) ? req.body.alerts : [];
      const processed = await this.service.ingestAlertmanagerWebhook(list);
      res.status(202).json({ data: { ingested: processed.length } });
    } catch (err) {
      next(err);
    }
  };
}
