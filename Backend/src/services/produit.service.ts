import prisma from '../config/prisma';
import { notFound, badRequest } from '../utils/httpError';
import { Prisma } from '@prisma/client';

export const produitInclude = {
  marque: { include: { articles: { select: { id: true, nom: true, hasDetails: true } } } },
  details: true,
  _count: { select: { details: true } },
} as const;

export async function listProduits(opts: {
  page: number;
  pageSize: number;
  search?: string;
  actifOnly?: boolean;
  marqueId?: number;
}) {
  const where: Prisma.ProduitWhereInput = {
    ...(opts.actifOnly ? { isActive: true } : {}),
    ...(opts.marqueId ? { marqueId: opts.marqueId } : {}),
    ...(opts.search ? { nom: { contains: opts.search } } : {}),
  };

  const [total, items] = await Promise.all([
    prisma.produit.count({ where }),
    prisma.produit.findMany({
      where,
      include: produitInclude,
      orderBy: { nom: 'asc' },
      skip: (opts.page - 1) * opts.pageSize,
      take: opts.pageSize,
    }),
  ]);
  return { total, page: opts.page, pageSize: opts.pageSize, items };
}

export async function getProduit(id: number) {
  const produit = await prisma.produit.findUnique({
    where: { id },
    include: produitInclude,
  });
  if (!produit) throw notFound('Produit introuvable');
  return produit;
}

export async function createProduit(data: {
  nom: string;
  description?: string | null;
  prixMin: number;
  prixMax: number;
  quantiteStock?: number;
  isActive?: boolean;
  marqueId: number;
}) {
  const marque = await prisma.marque.findUnique({
    where: { id: data.marqueId },
    include: { articles: true },
  });
  if (!marque) throw notFound('Marque introuvable');

  const hasDetailsArticle = marque.articles.some((a) => a.hasDetails);
  if (hasDetailsArticle && (data.quantiteStock ?? 0) > 0) {
    throw badRequest(
      'Cet article exige des détails : le stock se gère au niveau des détails, pas du produit.'
    );
  }

  const produit = await prisma.produit.create({
    data: {
      nom: data.nom,
      description: data.description ?? null,
      prixMin: data.prixMin,
      prixMax: data.prixMax,
      quantiteStock: hasDetailsArticle ? 0 : (data.quantiteStock ?? 0),
      isActive: data.isActive ?? true,
      marqueId: data.marqueId,
    },
    include: produitInclude,
  });

  if (!hasDetailsArticle && (data.quantiteStock ?? 0) > 0) {
    await prisma.mouvementStock.create({
      data: {
        type: 'ENTREE',
        quantite: data.quantiteStock!,
        motif: 'Stock initial (création produit)',
        produitId: produit.id,
      },
    });
  }

  return produit;
}

export async function updateProduit(
  id: number,
  data: {
    nom?: string;
    description?: string | null;
    prixMin?: number;
    prixMax?: number;
    isActive?: boolean;
    marqueId?: number;
  }
) {
  const produit = await prisma.produit.findUnique({
    where: { id },
    include: { marque: { include: { articles: true } } },
  });
  if (!produit) throw notFound('Produit introuvable');

  const hasDetailsArticle = produit.marque.articles.some((a) => a.hasDetails);
  if (hasDetailsArticle && (data.prixMin !== undefined || data.prixMax !== undefined)) {
    throw badRequest(
      'Cet article exige des détails : les prix se gèrent au niveau des détails.'
    );
  }

  return prisma.produit.update({
    where: { id },
    data: {
      ...(data.nom && { nom: data.nom }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.prixMin !== undefined && { prixMin: data.prixMin }),
      ...(data.prixMax !== undefined && { prixMax: data.prixMax }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
      ...(data.marqueId && { marqueId: data.marqueId }),
    },
    include: produitInclude,
  });
}

// ---------- Details ----------

export async function listDetails(produitId: number) {
  const produit = await prisma.produit.findUnique({ where: { id: produitId } });
  if (!produit) throw notFound('Produit introuvable');
  return prisma.detailProduit.findMany({
    where: { produitId },
    orderBy: { format: 'asc' },
  });
}

export async function createDetail(
  produitId: number,
  data: {
    format: string;
    prixMin: number;
    prixMax: number;
    quantiteStock?: number;
    isActive?: boolean;
  }
) {
  const produit = await prisma.produit.findUnique({
    where: { id: produitId },
    include: { marque: { include: { articles: true } } },
  });
  if (!produit) throw notFound('Produit introuvable');

  const hasDetailsArticle = produit.marque.articles.some((a) => a.hasDetails);
  if (!hasDetailsArticle) {
    throw badRequest(
      'Le produit appartient à un article sans détails : impossible de créer un détail.'
    );
  }

  const dup = await prisma.detailProduit.findFirst({
    where: { produitId, format: data.format },
  });
  if (dup) throw badRequest('Ce format existe déjà pour ce produit');

  const detail = await prisma.detailProduit.create({
    data: {
      format: data.format,
      prixMin: data.prixMin,
      prixMax: data.prixMax,
      quantiteStock: data.quantiteStock ?? 0,
      isActive: data.isActive ?? true,
      produitId,
    },
  });

  if ((data.quantiteStock ?? 0) > 0) {
    await prisma.mouvementStock.create({
      data: {
        type: 'ENTREE',
        quantite: data.quantiteStock!,
        motif: 'Stock initial (création détail)',
        detailProduitId: detail.id,
      },
    });
  }

  return detail;
}

export async function updateDetail(
  id: number,
  data: {
    format?: string;
    prixMin?: number;
    prixMax?: number;
    isActive?: boolean;
  }
) {
  const detail = await prisma.detailProduit.findUnique({ where: { id } });
  if (!detail) throw notFound('Détail introuvable');
  return prisma.detailProduit.update({ where: { id }, data });
}
