import { AuthRequest } from '../middlewares/auth';
import { Response } from 'express';
import * as articleService from '../services/article.service';

export const list = async (req: AuthRequest, res: Response) => {
  const data = await articleService.listArticles({
    page: parseInt(String(req.query.page || '1'), 10),
    pageSize: parseInt(String(req.query.pageSize || '10'), 10),
    search: (req.query.search as string) || undefined,
    actifOnly: req.query.actifOnly === 'true' || req.user?.role === 'EMPLOYEE',
  });
  res.json({ success: true, data });
};

export const get = async (req: AuthRequest, res: Response) => {
  const data = await articleService.getArticle(parseInt(req.params.id, 10));
  res.json({ success: true, data });
};

export const create = async (req: AuthRequest, res: Response) => {
  const data = await articleService.createArticle(req.body);
  res.status(201).json({ success: true, data });
};

export const update = async (req: AuthRequest, res: Response) => {
  const data = await articleService.updateArticle(parseInt(req.params.id, 10), req.body);
  res.json({ success: true, data });
};
