import { AuthRequest } from '../middlewares/auth';
import { Response } from 'express';
import * as userService from '../services/user.service';

export const list = async (req: AuthRequest, res: Response) => {
  const page = parseInt(String(req.query.page || '1'), 10);
  const pageSize = parseInt(String(req.query.pageSize || '10'), 10);
  const search = (req.query.search as string) || undefined;
  const data = await userService.listUsers(page, pageSize, search);
  res.json({ success: true, data });
};

export const create = async (req: AuthRequest, res: Response) => {
  const user = await userService.createUser(req.body);
  res.status(201).json({ success: true, data: user });
};

export const update = async (req: AuthRequest, res: Response) => {
  const user = await userService.updateUser(parseInt(req.params.id, 10), req.body);
  res.json({ success: true, data: user });
};
