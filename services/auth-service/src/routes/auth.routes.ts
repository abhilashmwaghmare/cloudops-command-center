import { Router } from 'express';
import type { AuthController } from '../controllers/auth.controller';

export function createDomainRouter(controller: AuthController): Router {
  const router = Router();
  router.get('/api/v1/auth/status', controller.getStatus);
  router.post('/api/v1/auth/register', controller.register);
  router.post('/api/v1/auth/login', controller.login);
  router.post('/api/v1/auth/refresh', controller.refresh);
  router.post('/api/v1/auth/logout', controller.logout);
  router.get('/api/v1/auth/me', controller.me);
  router.post('/api/v1/auth/verify', controller.verify);
  return router;
}
