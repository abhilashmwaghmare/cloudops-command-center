import { Router } from 'express';
import type { UsersController } from '../controllers/users.controller';

export function createDomainRouter(controller: UsersController): Router {
  const router = Router();
  router.get('/api/v1/users/status', controller.getStatus);
  router.get('/api/v1/users', controller.listUsers);
  router.post('/api/v1/users', controller.createUser);
  router.get('/api/v1/users/:id', controller.getUser);
  router.patch('/api/v1/users/:id', controller.updateUser);
  router.delete('/api/v1/users/:id', controller.deleteUser);
  router.get('/api/v1/users/:id/activity', controller.listActivity);

  router.get('/api/v1/teams', controller.listTeams);
  router.post('/api/v1/teams', controller.createTeam);
  router.post('/api/v1/teams/:id/members', controller.addTeamMember);
  router.delete('/api/v1/teams/:id/members/:userId', controller.removeTeamMember);

  router.get('/api/v1/roles', controller.listRoles);
  router.get('/api/v1/roles/permissions', controller.listPermissions);
  return router;
}
