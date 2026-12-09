import { AuthRequest } from '../middlewares/auth';
import { Response } from 'express';
import * as dashboardService from '../services/dashboard.service';

export const stats = async (req: AuthRequest, res: Response) => {
  const data = await dashboardService.getDashboardStats();
  res.json({ success: true, data });
};
