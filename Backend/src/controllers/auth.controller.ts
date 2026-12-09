import { Request, Response } from 'express';
import * as authService from '../services/auth.service';
import { AuthRequest } from '../middlewares/auth';

export const login = async (req: Request, res: Response) => {
  const result = await authService.login(req.body.email, req.body.password);
  res.json({ success: true, data: result });
};

export const me = async (req: AuthRequest, res: Response) => {
  const user = await authService.me(req.user!.sub);
  res.json({ success: true, data: user });
};

export const changePassword = async (req: AuthRequest, res: Response) => {
  await authService.changeOwnPassword(
    req.user!.sub,
    req.body.oldPassword,
    req.body.newPassword
  );
  res.json({ success: true, message: 'Mot de passe modifié' });
};
