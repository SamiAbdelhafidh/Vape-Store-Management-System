import { AuthRequest } from '../middlewares/auth';
import { Response } from 'express';
import * as stockService from '../services/stock.service';

export const adjust = async (req: AuthRequest, res: Response) => {
  const data = await stockService.adjustStock(req.body, req.user!.sub);
  res.status(201).json({ success: true, data });
};

export const mouvements = async (req: AuthRequest, res: Response) => {
  const data = await stockService.listMouvements({
    page: parseInt(String(req.query.page || '1'), 10),
    pageSize: parseInt(String(req.query.pageSize || '10'), 10),
    type: (req.query.type as 'ENTREE' | 'SORTIE') || undefined,
    produitId: req.query.produitId
      ? parseInt(String(req.query.produitId), 10)
      : undefined,
    detailProduitId: req.query.detailProduitId
      ? parseInt(String(req.query.detailProduitId), 10)
      : undefined,
  });
  res.json({ success: true, data });
};

export const levels = async (req: AuthRequest, res: Response) => {
  const data = await stockService.stockLevels({
    page: parseInt(String(req.query.page || '1'), 10),
    pageSize: parseInt(String(req.query.pageSize || '20'), 10),
    search: (req.query.search as string) || undefined,
    lowOnly: req.query.lowOnly === 'true',
  });
  res.json({ success: true, data });
};
