import { z } from 'zod';

export const idParam = z.object({
  id: z.coerce.number().int().positive(),
});

export const produitIdParam = z.object({
  produitId: z.coerce.number().int().positive(),
});

export const ligneParam = z.object({
  id: z.coerce.number().int().positive(),
  ligneId: z.coerce.number().int().positive(),
});

export const pagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().optional(),
});

export const money = z
  .union([z.coerce.number(), z.string()])
  .transform((v) => (typeof v === 'string' ? parseFloat(v) : v))
  .refine((v) => Number.isFinite(v) && v >= 0, 'Montant invalide');
