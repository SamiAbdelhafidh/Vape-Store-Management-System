import prisma from '../config/prisma';
import { badRequest, notFound } from '../utils/httpError';
import { Prisma } from '@prisma/client';

export async function adjustStock(
  data: {
    type: 'ENTREE' | 'SORTIE';
    quantite: number;
    motif: string;
    produitId?: number;
    detailProduitId?: number;
  },
  userId: number
) {
  return prisma.$transaction(async (tx) => {
    if (data.produitId) {
      const produit = await tx.produit.findUnique({ where: { id: data.produitId } });
      if (!produit) throw notFound('Produit introuvable');
      if (!produit.isActive) throw badRequest('Produit inactif');

      const newStock =
        data.type === 'ENTREE'
          ? produit.quantiteStock + data.quantite
          : produit.quantiteStock - data.quantite;

      if (newStock < 0) {
        throw badRequest(
          `Stock insuffisant : disponible ${produit.quantiteStock}, sortie demandée ${data.quantite}`
        );
      }

      await tx.produit.update({
        where: { id: data.produitId },
        data: { quantiteStock: newStock },
      });

      return tx.mouvementStock.create({
        data: {
          type: data.type,
          quantite: data.quantite,
          motif: data.motif,
          produitId: data.produitId,
          userId,
        },
        include: { produit: true },
      });
    } else {
      const detail = await tx.detailProduit.findUnique({
        where: { id: data.detailProduitId! },
      });
      if (!detail) throw notFound('Détail introuvable');
      if (!detail.isActive) throw badRequest('Détail inactif');

      const newStock =
        data.type === 'ENTREE'
          ? detail.quantiteStock + data.quantite
          : detail.quantiteStock - data.quantite;

      if (newStock < 0) {
        throw badRequest(
          `Stock insuffisant : disponible ${detail.quantiteStock}, sortie demandée ${data.quantite}`
        );
      }

      await tx.detailProduit.update({
        where: { id: data.detailProduitId! },
        data: { quantiteStock: newStock },
      });

      return tx.mouvementStock.create({
        data: {
          type: data.type,
          quantite: data.quantite,
          motif: data.motif,
          detailProduitId: data.detailProduitId!,
          userId,
        },
        include: { detailProduit: true },
      });
    }
  });
}

export async function listMouvements(opts: {
  page: number;
  pageSize: number;
  type?: 'ENTREE' | 'SORTIE';
  produitId?: number;
  detailProduitId?: number;
}) {
  const where: Prisma.MouvementStockWhereInput = {
    ...(opts.type ? { type: opts.type } : {}),
    ...(opts.produitId ? { produitId: opts.produitId } : {}),
    ...(opts.detailProduitId ? { detailProduitId: opts.detailProduitId } : {}),
  };

  const [total, items] = await Promise.all([
    prisma.mouvementStock.count({ where }),
    prisma.mouvementStock.findMany({
      where,
      include: {
        produit: { select: { id: true, nom: true } },
        detailProduit: {
          select: { id: true, format: true, produit: { select: { nom: true } } },
        },
        user: { select: { id: true, name: true } },
        vente: { select: { id: true, numero: true } },
      },
      orderBy: { dateMouvement: 'desc' },
      skip: (opts.page - 1) * opts.pageSize,
      take: opts.pageSize,
    }),
  ]);
  return { total, page: opts.page, pageSize: opts.pageSize, items };
}

export async function stockLevels(opts: {
  page: number;
  pageSize: number;
  search?: string;
  lowOnly?: boolean;
}) {
  const [produits, details, totalP, totalD] = await Promise.all([
    prisma.produit.findMany({
      where: {
        ...(opts.search ? { nom: { contains: opts.search } } : {}),
        marque: { articles: { some: { hasDetails: false } } },
      },
      include: {
        marque: { select: { nom: true } },
      },
      orderBy: { quantiteStock: 'asc' },
    }),
    prisma.detailProduit.findMany({
      where: opts.search
        ? {
            OR: [
              { format: { contains: opts.search } },
              { produit: { nom: { contains: opts.search } } },
            ],
          }
        : {},
      include: {
        produit: {
          select: { nom: true, marque: { select: { nom: true } } },
        },
      },
      orderBy: { quantiteStock: 'asc' },
    }),
    prisma.produit.count({
      where: { marque: { articles: { some: { hasDetails: false } } } },
    }),
    prisma.detailProduit.count(),
  ]);

  const LOW_THRESHOLD = 5;

  let items = [
    ...produits.map((p) => ({
      kind: 'PRODUIT' as const,
      id: p.id,
      nom: p.nom,
      marque: p.marque.nom,
      detail: null as string | null,
      quantiteStock: p.quantiteStock,
      low: p.quantiteStock <= LOW_THRESHOLD,
      isActive: p.isActive,
    })),
    ...details.map((d) => ({
      kind: 'DETAIL' as const,
      id: d.id,
      nom: d.produit.nom,
      marque: d.produit.marque.nom,
      detail: d.format,
      quantiteStock: d.quantiteStock,
      low: d.quantiteStock <= LOW_THRESHOLD,
      isActive: d.isActive,
    })),
  ];

  if (opts.lowOnly) items = items.filter((i) => i.low);
  items.sort((a, b) => a.quantiteStock - b.quantiteStock);

  const start = (opts.page - 1) * opts.pageSize;
  return {
    total: opts.lowOnly ? items.length : totalP + totalD,
    page: opts.page,
    pageSize: opts.pageSize,
    items: items.slice(start, start + opts.pageSize),
    totalStock: items.reduce((s, i) => s + i.quantiteStock, 0),
  };
}
