import { AuthRequest } from '../middlewares/auth';
import { Response } from 'express';
import * as venteService from '../services/vente.service';

export const create = async (req: AuthRequest, res: Response) => {
  const data = await venteService.createVente(req.user!.sub);
  res.status(201).json({ success: true, data });
};

export const current = async (req: AuthRequest, res: Response) => {
  const data = await venteService.getCurrentVente(req.user!.sub);
  res.json({ success: true, data });
};

export const get = async (req: AuthRequest, res: Response) => {
  const data = await venteService.getVente(parseInt(req.params.id, 10));
  res.json({ success: true, data });
};

export const addLigne = async (req: AuthRequest, res: Response) => {
  const data = await venteService.addLigne(
    parseInt(req.params.id, 10),
    req.body,
    req.user!.sub,
    req.user!.role === 'ADMIN'
  );
  res.status(201).json({ success: true, data });
};

export const updateLigne = async (req: AuthRequest, res: Response) => {
  const data = await venteService.updateLigne(
    parseInt(req.params.id, 10),
    parseInt(req.params.ligneId, 10),
    req.body,
    req.user!.sub,
    req.user!.role === 'ADMIN'
  );
  res.json({ success: true, data });
};

export const removeLigne = async (req: AuthRequest, res: Response) => {
  const data = await venteService.removeLigne(
    parseInt(req.params.id, 10),
    parseInt(req.params.ligneId, 10),
    req.user!.sub,
    req.user!.role === 'ADMIN'
  );
  res.json({ success: true, data });
};

export const validate = async (req: AuthRequest, res: Response) => {
  const data = await venteService.validateVente(
    parseInt(req.params.id, 10),
    req.user!.sub,
    req.user!.role === 'ADMIN'
  );
  res.json({ success: true, data });
};

export const cancel = async (req: AuthRequest, res: Response) => {
  const data = await venteService.cancelVente(
    parseInt(req.params.id, 10),
    req.user!.sub,
    req.user!.role === 'ADMIN'
  );
  res.json({ success: true, data });
};

export const list = async (req: AuthRequest, res: Response) => {
  const data = await venteService.listVentes({
    page: parseInt(String(req.query.page || '1'), 10),
    pageSize: parseInt(String(req.query.pageSize || '10'), 10),
    statut: (req.query.statut as any) || undefined,
    from: (req.query.from as string) || undefined,
    to: (req.query.to as string) || undefined,
  });
  res.json({ success: true, data });
};
