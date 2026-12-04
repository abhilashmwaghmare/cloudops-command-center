import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export function correlationMiddleware(req: Request, res: Response, next: NextFunction) {
  const existing = req.headers['x-request-id'];
  const requestId = typeof existing === 'string' && existing.trim() ? existing.trim() : crypto.randomUUID();
  req.headers['x-request-id'] = requestId;
  res.setHeader('x-request-id', requestId);

  if (!req.headers['x-trace-id']) {
    const traceId = crypto.randomBytes(16).toString('hex');
    req.headers['x-trace-id'] = traceId;
    res.setHeader('x-trace-id', traceId);
  }
  next();
}
