import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { HttpError } from '@cloudops/shared';
import type { NotificationsService } from '../services/notifications.service';

const dispatchSchema = z.object({
  recipientId: z.string().uuid().nullable().optional(),
  recipientEmail: z.string().email().nullable().optional(),
  category: z.enum(['ALERT', 'INCIDENT', 'DEPLOYMENT', 'SYSTEM', 'SECURITY']),
  severity: z.enum(['CRITICAL', 'WARNING', 'INFO', 'SUCCESS']),
  title: z.string().min(2).max(240),
  message: z.string().min(2),
  sourceService: z.string().min(2).max(80),
  linkPath: z.string().max(240).optional(),
});

export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  getStatus = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.getServiceMetadata() });
    } catch (err) {
      next(err);
    }
  };

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const recipientId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : null;
      const unreadOnly = req.query.unreadOnly === 'true';
      const limit = req.query.limit ? Number(req.query.limit) : 50;
      res.status(200).json({ data: await this.service.listNotifications({ recipientId, unreadOnly, limit }) });
    } catch (err) {
      next(err);
    }
  };

  markRead = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.markRead(req.params.id) });
    } catch (err) {
      next(err);
    }
  };

  markAllRead = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const recipientId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : null;
      res.status(200).json({ data: await this.service.markAllRead(recipientId) });
    } catch (err) {
      next(err);
    }
  };

  getPreferences = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : '';
      if (!userId) throw new HttpError(401, 'UNAUTHORIZED', 'User context required');
      res.status(200).json({ data: await this.service.getPreferences(userId) });
    } catch (err) {
      next(err);
    }
  };

  updatePreferences = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : '';
      if (!userId) throw new HttpError(401, 'UNAUTHORIZED', 'User context required');
      res.status(200).json({ data: await this.service.updatePreferences(userId, req.body || {}) });
    } catch (err) {
      next(err);
    }
  };

  dispatch = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = dispatchSchema.safeParse(req.body);
      if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid notification payload');
      res.status(201).json({ data: await this.service.dispatchNotification(parsed.data) });
    } catch (err) {
      next(err);
    }
  };
}
