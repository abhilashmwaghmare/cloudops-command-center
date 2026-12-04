import type { NextFunction, Request, Response } from 'express';
import { IncidentsService } from '../services/incidents.service';

export class IncidentsController {
  constructor(private readonly service: IncidentsService) {}

  getStatus = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.getServiceMetadata();
      res.status(200).json({ data });
    } catch (error) {
      next(error);
    }
  };
}
