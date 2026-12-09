import { AuthRequest } from '../middlewares/auth';
import { Response } from 'express';
import * as produitService from '../services/produit.service';

export const list = async (req: AuthRequest, res: Response) => {
  const data = await produitService.listProduits({
    page: parseInt(String(req.query.page || '1'), 10),
    pageSize: parseInt(String(req.query.pageSize || '10'), 10),
    search: (req.query.search as string) || undefined,
    actifOnly: req.query.actifOnly === 'true' || req.user?.role === 'EMPLOYEE',
    marqueId: req.query.marqueId
      ? parseInt(String(req.query.marqueId), 10)
      : undefined,
  });
  res.json({ success: true, data });
};

export const get = async (req: AuthRequest, res: Response) => {
  const data = await produitService.getProduit(parseInt(req.params.id, 10));
  res.json({ success: true, data });
};

export const create = async (req: AuthRequest, res: Response) => {
  const data = await produitService.createProduit(req.body);
  res.status(201).json({ success: true, data });
};

export const update = async (req: AuthRequest, res: Response) => {
  const data = await produitService.updateProduit(parseInt(req.params.id, 10), req.body);
  res.json({ success: true, data });
};

export const listDetails = async (req: AuthRequest, res: Response) => {
  const data = await produitService.listDetails(parseInt(req.params.produitId, 10));
  res.json({ success: true, data });
};

export const createDetail = async (req: AuthRequest, res: Response) => {
  const data = await produitService.createDetail(
    parseInt(req.params.produitId, 10),
    req.body
  );
  res.status(201).json({ success: true, data });
};

export const updateDetail = async (req: AuthRequest, res: Response) => {
  const data = await produitService.updateDetail(
    parseInt(req.params.id, 10),
    req.body
  );
  res.json({ success: true, data });
};
