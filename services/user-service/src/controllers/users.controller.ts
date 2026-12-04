import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { HttpError } from '@cloudops/shared';
import type { UsersService } from '../services/users.service';

const createUserSchema = z.object({
  id: z.string().uuid().optional(),
  email: z.string().email(),
  fullName: z.string().min(2).max(150),
  jobTitle: z.string().max(120).optional(),
  roleCode: z.enum(['ADMIN', 'SRE_LEAD', 'DEVOPS_ENGINEER', 'INSTRUCTOR', 'VIEWER']).optional(),
});

const updateUserSchema = z.object({
  fullName: z.string().min(2).max(150).optional(),
  jobTitle: z.string().max(120).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).optional(),
  roleCode: z.enum(['ADMIN', 'SRE_LEAD', 'DEVOPS_ENGINEER', 'INSTRUCTOR', 'VIEWER']).optional(),
});

const createTeamSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(500).optional(),
  oncallChannel: z.string().max(120).optional(),
});

const teamMemberSchema = z.object({
  userId: z.string().uuid(),
  teamRole: z.enum(['LEAD', 'ON_CALL', 'MEMBER']).optional(),
});

export class UsersController {
  constructor(private readonly service: UsersService) {}

  getStatus = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.getServiceMetadata() });
    } catch (err) {
      next(err);
    }
  };

  listUsers = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      res.status(200).json({ data: await this.service.listUsers(search) });
    } catch (err) {
      next(err);
    }
  };

  getUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.getUser(req.params.id) });
    } catch (err) {
      next(err);
    }
  };

  createUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = createUserSchema.safeParse(req.body);
      if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid user payload', parsed.error.flatten());
      res.status(201).json({ data: await this.service.createUser(parsed.data) });
    } catch (err) {
      next(err);
    }
  };

  updateUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = updateUserSchema.safeParse(req.body);
      if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid update payload', parsed.error.flatten());
      res.status(200).json({ data: await this.service.updateUser(req.params.id, parsed.data) });
    } catch (err) {
      next(err);
    }
  };

  deleteUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.deleteUser(req.params.id) });
    } catch (err) {
      next(err);
    }
  };

  listActivity = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.listActivity(req.params.id) });
    } catch (err) {
      next(err);
    }
  };

  listTeams = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.listTeams() });
    } catch (err) {
      next(err);
    }
  };

  createTeam = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = createTeamSchema.safeParse(req.body);
      if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid team payload', parsed.error.flatten());
      res.status(201).json({ data: await this.service.createTeam(parsed.data) });
    } catch (err) {
      next(err);
    }
  };

  addTeamMember = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = teamMemberSchema.safeParse(req.body);
      if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid member payload', parsed.error.flatten());
      res.status(200).json({
        data: await this.service.addTeamMember(req.params.id, parsed.data.userId, parsed.data.teamRole),
      });
    } catch (err) {
      next(err);
    }
  };

  removeTeamMember = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.removeTeamMember(req.params.id, req.params.userId) });
    } catch (err) {
      next(err);
    }
  };

  listRoles = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.listRoles() });
    } catch (err) {
      next(err);
    }
  };

  listPermissions = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: await this.service.listPermissions() });
    } catch (err) {
      next(err);
    }
  };
}
