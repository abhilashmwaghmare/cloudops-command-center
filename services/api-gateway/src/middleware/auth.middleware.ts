import type { NextFunction, Request, Response } from 'express';
import type Redis from 'ioredis';
import jwt from 'jsonwebtoken';
import { HttpError } from '@cloudops/shared';
import { env } from '../config/env';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: string;
  jti: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export function createAuthMiddleware(redis?: Redis) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        throw new HttpError(401, 'UNAUTHORIZED', 'Missing Authorization Bearer token');
      }

      const token = authHeader.slice(7);
      const claims = jwt.verify(token, env.JWT_ACCESS_SECRET) as {
        sub: string;
        email: string;
        role: string;
        jti: string;
        type: string;
      };

      if (claims.type !== 'access') {
        throw new HttpError(401, 'INVALID_TOKEN', 'Invalid token type');
      }

      if (redis) {
        const revoked = await redis.get(`revoked:jti:${claims.jti}`).catch(() => null);
        if (revoked) {
          throw new HttpError(401, 'TOKEN_REVOKED', 'Session has been logged out');
        }
      }

      req.user = {
        id: claims.sub,
        email: claims.email,
        role: claims.role,
        jti: claims.jti,
      };
      req.headers['x-user-id'] = claims.sub;
      req.headers['x-user-email'] = claims.email;
      req.headers['x-user-role'] = claims.role;
      next();
    } catch (error) {
      if (error instanceof HttpError) return next(error);
      return next(new HttpError(401, 'UNAUTHORIZED', 'Invalid or expired access token'));
    }
  };
}

export function requireRoles(...allowedRoles: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new HttpError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new HttpError(403, 'FORBIDDEN', `Role '${req.user.role}' is not permitted to perform this action`),
      );
    }
    return next();
  };
}
