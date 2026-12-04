import type { NextFunction, Request, Response } from 'express';
import { LogsService } from '../services/logs.service';

export class LogsController {
  constructor(private readonly service: LogsService) {}

  getStatus = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.getServiceMetadata();
      res.status(200).json({ data });
    } catch (error) {
      next(error);
    }
  };
}
