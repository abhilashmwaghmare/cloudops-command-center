import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { HttpError } from '@cloudops/shared';
import type { DeploymentsService } from '../services/deployments.service';

const createDeploymentSchema = z.object({
  serviceKey: z.string().min(2).max(80),
  version: z.string().min(1).max(64),
  gitCommitSha: z.string().min(7).max(40),
  environment: z.enum(['dev', 'staging', 'production']),
  releaseNotes: z.string().max(2000).optional(),
});

export class DeploymentsController {
  constructor(private readonly service: DeploymentsService) {}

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
        data: await this.service.listDeployments({
          serviceKey: typeof req.query.serviceKey === 'string' ? req.query.serviceKey : undefined,
          environment: typeof req.query.environment === 'string' ? req.query.environment : undefined,
          status: typeof req.query.status === 'string' ? req.query.status : undefined,
        }),
      });
    } catch (err) {
      next(err);
    }
  };

  getById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.getDeployment(req.params.id) });
    } catch (err) {
      next(err);
    }
  };

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = createDeploymentSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid deployment payload', parsed.error.flatten());
      }
      const actorId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : null;
      const actorEmail = (req.headers['x-user-email'] as string) || 'devops@cloudops.local';
      res.status(201).json({
        data: await this.service.createDeployment({
          ...parsed.data,
          initiatedBy: actorId,
          initiatedByEmail: actorEmail,
        }),
      });
    } catch (err) {
      next(err);
    }
  };

  approve = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actorId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : null;
      const actorEmail = (req.headers['x-user-email'] as string) || 'sre@cloudops.local';
      const comment = typeof req.body?.comment === 'string' ? req.body.comment : undefined;
      res.status(200).json({ data: await this.service.approveDeployment(req.params.id, actorId, actorEmail, comment) });
    } catch (err) {
      next(err);
    }
  };

  reject = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actorId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : null;
      const actorEmail = (req.headers['x-user-email'] as string) || 'sre@cloudops.local';
      const comment = typeof req.body?.comment === 'string' ? req.body.comment : undefined;
      res.status(200).json({ data: await this.service.rejectDeployment(req.params.id, actorId, actorEmail, comment) });
    } catch (err) {
      next(err);
    }
  };

  rollback = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actorId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : null;
      const actorEmail = (req.headers['x-user-email'] as string) || 'sre@cloudops.local';
      const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
      res.status(201).json({ data: await this.service.rollbackDeployment(req.params.id, actorId, actorEmail, reason) });
    } catch (err) {
      next(err);
    }
  };
}
