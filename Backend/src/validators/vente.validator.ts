import { z } from 'zod';
import { money } from './common';

const itemRef = z
  .object({
    articleId: z.coerce.number().int().positive().optional(),
    produitId: z.coerce.number().int().positive().optional(),
    detailProduitId: z.coerce.number().int().positive().optional(),
    quantite: z.coerce.number().int().positive('Quantité > 0 requise'),
    prixUnitaire: money,
  })
  .refine((d) => !!d.produitId !== !!d.detailProduitId, {
    message: 'Une ligne référence un Produit OU un DetailProduit, jamais les deux',
    path: ['produitId'],
  });

export const addLigneSchema = itemRef;

export const updateLigneSchema = z.object({
  quantite: z.coerce.number().int().positive().optional(),
  prixUnitaire: money.optional(),
});

export const validateLignesSchema = z.object({
  lignes: z.array(itemRef).min(1, 'Au moins une ligne'),
});

export const venteListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  statut: z.enum(['EN_COURS', 'VALIDEE', 'ANNULEE']).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
});
