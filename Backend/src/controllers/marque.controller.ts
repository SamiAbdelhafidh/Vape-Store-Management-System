import { AuthRequest } from '../middlewares/auth';
import { Response } from 'express';
import * as marqueService from '../services/marque.service';

export const list = async (req: AuthRequest, res: Response) => {
  const data = await marqueService.listMarques({
    page: parseInt(String(req.query.page || '1'), 10),
    pageSize: parseInt(String(req.query.pageSize || '50'), 10),
    search: (req.query.search as string) || undefined,
    actifOnly: req.query.actifOnly === 'true' || req.user?.role === 'EMPLOYEE',
    articleId: req.query.articleId
      ? parseInt(String(req.query.articleId), 10)
      : undefined,
  });
  res.json({ success: true, data });
};

export const get = async (req: AuthRequest, res: Response) => {
  const data = await marqueService.getMarque(parseInt(req.params.id, 10));
  res.json({ success: true, data });
};

export const create = async (req: AuthRequest, res: Response) => {
  const data = await marqueService.createMarque(req.body);
  res.status(201).json({ success: true, data });
};

export const update = async (req: AuthRequest, res: Response) => {
  const data = await marqueService.updateMarque(parseInt(req.params.id, 10), req.body);
  res.json({ success: true, data });
};
