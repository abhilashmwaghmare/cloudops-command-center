import type { NextFunction, Request, Response } from 'express';
import type { GatewayService } from '../services/gateway.service';

export class GatewayController {
  constructor(private readonly service: GatewayService) {}

  getStatus = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.getServiceMetadata() });
    } catch (error) {
      next(error);
    }
  };

  getHealthSummary = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.aggregateFleetHealth() });
    } catch (error) {
      next(error);
    }
  };
}
