import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { HttpError } from '@cloudops/shared';
import type { MonitoringService } from '../services/monitoring.service';

const scenarioSchema = z.object({
  scenario: z.enum(['NORMAL', 'HIGH_CPU', 'HIGH_MEMORY', 'HIGH_LATENCY', 'SERVICE_FAILURE', 'RECOVERY']),
  targetServiceKey: z.string().min(2).max(80).nullable().optional(),
});

export class MonitoringController {
  constructor(private readonly service: MonitoringService) {}

  getStatus = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.getServiceMetadata() });
    } catch (err) {
      next(err);
    }
  };

  getOverview = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.getOverview() });
    } catch (err) {
      next(err);
    }
  };

  getMetrics = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const serviceKey = typeof req.query.serviceKey === 'string' ? req.query.serviceKey : undefined;
      const limit = req.query.limit ? Number(req.query.limit) : 100;
      res.status(200).json({ data: await this.service.getMetrics(serviceKey, limit) });
    } catch (err) {
      next(err);
    }
  };

  getAwsCloudWatch = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.getAwsCloudWatchMetrics() });
    } catch (err) {
      next(err);
    }
  };

  listServices = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.listServices() });
    } catch (err) {
      next(err);
    }
  };

  getService = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.getService(req.params.serviceKey) });
    } catch (err) {
      next(err);
    }
  };

  getSimulatorStatus = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.getSimulatorStatus() });
    } catch (err) {
      next(err);
    }
  };

  triggerScenario = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = scenarioSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid simulator scenario payload', parsed.error.flatten());
      }
      const actor = (req.headers['x-user-email'] as string) || 'instructor@cloudops.local';
      const result = await this.service.triggerScenario(
        parsed.data.scenario,
        parsed.data.targetServiceKey ?? 'payment-service',
        actor,
      );
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  };

  resetSimulator = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actor = (req.headers['x-user-email'] as string) || 'instructor@cloudops.local';
      const result = await this.service.triggerScenario('NORMAL', null, actor);
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  };
}
