import type { NextFunction, Request, Response } from 'express';
import { DeploymentsService } from '../services/deployments.service';

export class DeploymentsController {
  constructor(private readonly service: DeploymentsService) {}

  getStatus = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.getServiceMetadata();
      res.status(200).json({ data });
    } catch (error) {
      next(error);
    }
  };
}
