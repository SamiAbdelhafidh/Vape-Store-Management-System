import { z } from 'zod';
import { money } from './common';

export const articleSchema = z.object({
  nom: z.string().trim().min(2, 'Nom requis'),
  hasDetails: z.boolean(),
  isActive: z.boolean().default(true),
  marqueIds: z.array(z.number().int().positive()).optional(),
});

export const articleUpdateSchema = articleSchema.partial();

export const marqueSchema = z.object({
  nom: z.string().trim().min(2, 'Nom requis'),
  description: z.string().trim().max(500).optional().nullable(),
  isActive: z.boolean().default(true),
  articleIds: z.array(z.number().int().positive()).optional(),
});

export const marqueUpdateSchema = marqueSchema.partial();

export const produitSchema = z
  .object({
    nom: z.string().trim().min(2, 'Nom requis'),
    description: z.string().trim().max(1000).optional().nullable(),
    prixMin: money,
    prixMax: money,
    quantiteStock: z.coerce.number().int().min(0).default(0),
    isActive: z.boolean().default(true),
    marqueId: z.coerce.number().int().positive(),
  })
  .refine((d) => d.prixMin <= d.prixMax, {
    message: 'prixMin doit être <= prixMax',
    path: ['prixMin'],
  });

export const produitUpdateSchema = z
  .object({
    nom: z.string().trim().min(2).optional(),
    description: z.string().trim().max(1000).optional().nullable(),
    prixMin: money.optional(),
    prixMax: money.optional(),
    quantiteStock: z.coerce.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
    marqueId: z.coerce.number().int().positive().optional(),
  })
  .refine(
    (d) =>
      d.prixMin === undefined ||
      d.prixMax === undefined ||
      d.prixMin <= d.prixMax,
    { message: 'prixMin doit être <= prixMax', path: ['prixMin'] }
  );

export const detailProduitSchema = z
  .object({
    format: z.string().trim().min(1, 'Format requis (ex: 30ml, 60ml)'),
    prixMin: money,
    prixMax: money,
    quantiteStock: z.coerce.number().int().min(0).default(0),
    isActive: z.boolean().default(true),
  })
  .refine((d) => d.prixMin <= d.prixMax, {
    message: 'prixMin doit être <= prixMax',
    path: ['prixMin'],
  });

export const detailProduitUpdateSchema = z
  .object({
    format: z.string().trim().min(1).optional(),
    prixMin: money.optional(),
    prixMax: money.optional(),
    quantiteStock: z.coerce.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (d) =>
      d.prixMin === undefined ||
      d.prixMax === undefined ||
      d.prixMin <= d.prixMax,
    { message: 'prixMin doit être <= prixMax', path: ['prixMin'] }
  );
