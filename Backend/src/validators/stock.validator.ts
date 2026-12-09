import { z } from 'zod';

export const stockAdjustSchema = z
  .object({
    type: z.enum(['ENTREE', 'SORTIE']),
    quantite: z.coerce.number().int().positive('Quantité > 0 requise'),
    motif: z.string().trim().min(3, 'Motif requis'),
    produitId: z.coerce.number().int().positive().optional(),
    detailProduitId: z.coerce.number().int().positive().optional(),
  })
  .refine((d) => !!d.produitId !== !!d.detailProduitId, {
    message: 'Indiquez soit produitId soit detailProduitId (pas les deux)',
    path: ['produitId'],
  });

export const mouvementListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  type: z.enum(['ENTREE', 'SORTIE']).optional(),
  produitId: z.coerce.number().int().positive().optional(),
  detailProduitId: z.coerce.number().int().positive().optional(),
});
