import type { NextFunction, Request, Response } from 'express';
import { NotificationsService } from '../services/notifications.service';

export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  getStatus = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.getServiceMetadata();
      res.status(200).json({ data });
    } catch (error) {
      next(error);
    }
  };
}
