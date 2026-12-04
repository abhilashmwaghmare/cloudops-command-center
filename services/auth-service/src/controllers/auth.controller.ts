import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { HttpError } from '@cloudops/shared';
import type { AuthService } from '../services/auth.service';

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['ADMIN', 'SRE_LEAD', 'DEVOPS_ENGINEER', 'INSTRUCTOR', 'VIEWER']).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

export class AuthController {
  constructor(private readonly service: AuthService) {}

  getStatus = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.getServiceMetadata() });
    } catch (error) {
      next(error);
    }
  };

  register = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid registration payload', parsed.error.flatten());
      }
      const tokens = await this.service.register({
        ...parsed.data,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });
      res.status(201).json({ data: tokens });
    } catch (error) {
      next(error);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid login payload', parsed.error.flatten());
      }
      const tokens = await this.service.login({
        ...parsed.data,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });
      res.status(200).json({ data: tokens });
    } catch (error) {
      next(error);
    }
  };

  refresh = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = refreshSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid refresh token payload', parsed.error.flatten());
      }
      const tokens = await this.service.refresh(parsed.data.refreshToken, req.ip, req.headers['user-agent']);
      res.status(200).json({ data: tokens });
    } catch (error) {
      next(error);
    }
  };

  logout = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      const accessToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
      const refreshToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : undefined;
      await this.service.logout(accessToken, refreshToken);
      res.status(200).json({ data: { loggedOut: true } });
    } catch (error) {
      next(error);
    }
  };

  me = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        throw new HttpError(401, 'MISSING_TOKEN', 'Authorization Bearer token required');
      }
      const claims = await this.service.verifyAccessToken(authHeader.slice(7));
      const profile = await this.service.getProfile(claims.sub);
      res.status(200).json({ data: profile });
    } catch (error) {
      next(error);
    }
  };

  verify = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token =
        typeof req.body?.token === 'string'
          ? req.body.token
          : req.headers.authorization?.replace(/^Bearer\s+/i, '');
      if (!token) {
        throw new HttpError(400, 'MISSING_TOKEN', 'Token is required for verification');
      }
      const claims = await this.service.verifyAccessToken(token);
      res.status(200).json({ data: { valid: true, claims } });
    } catch (error) {
      next(error);
    }
  };
}
