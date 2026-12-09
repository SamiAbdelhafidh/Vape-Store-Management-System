import prisma from '../config/prisma';
import { notFound, badRequest } from '../utils/httpError';
import { Prisma } from '@prisma/client';

const articleInclude = { marques: true } as const;

export async function listArticles(opts: {
  page: number;
  pageSize: number;
  search?: string;
  actifOnly?: boolean;
}) {
  const where: Prisma.ArticleWhereInput = {
    ...(opts.actifOnly ? { isActive: true } : {}),
    ...(opts.search ? { nom: { contains: opts.search } } : {}),
  };

  const [total, items] = await Promise.all([
    prisma.article.count({ where }),
    prisma.article.findMany({
      where,
      include: articleInclude,
      orderBy: { nom: 'asc' },
      skip: (opts.page - 1) * opts.pageSize,
      take: opts.pageSize,
    }),
  ]);
  return { total, page: opts.page, pageSize: opts.pageSize, items };
}

export async function getArticle(id: number) {
  const article = await prisma.article.findUnique({
    where: { id },
    include: {
      marques: true,
    },
  });
  if (!article) throw notFound('Article introuvable');
  return article;
}

export async function createArticle(data: {
  nom: string;
  hasDetails: boolean;
  isActive?: boolean;
  marqueIds?: number[];
}) {
  return prisma.article.create({
    data: {
      nom: data.nom,
      hasDetails: data.hasDetails,
      isActive: data.isActive ?? true,
      ...(data.marqueIds?.length
        ? { marques: { connect: data.marqueIds.map((id) => ({ id })) } }
        : {}),
    },
    include: articleInclude,
  });
}

export async function updateArticle(
  id: number,
  data: {
    nom?: string;
    hasDetails?: boolean;
    isActive?: boolean;
    marqueIds?: number[];
  }
) {
  const article = await prisma.article.findUnique({ where: { id } });
  if (!article) throw notFound('Article introuvable');

  if (data.hasDetails !== undefined && data.hasDetails !== article.hasDetails) {
    // switching hasDetails has consequences; verify no validated sale lines rely on
    // produits of this article — actually we only check existing details.
    if (!data.hasDetails) {
      const produits = await prisma.produit.findMany({
        where: { marque: { articles: { some: { id } } } },
        select: { id: true },
      });
      const detailsCount = await prisma.detailProduit.count({
        where: { produitId: { in: produits.map((p) => p.id) }, isActive: true },
      });
      if (detailsCount > 0) {
        throw badRequest(
          'Impossible de désactiver hasDetails : des détails actifs existent pour des produits de cet article.'
        );
      }
    }
  }

  return prisma.article.update({
    where: { id },
    data: {
      ...(data.nom && { nom: data.nom }),
      ...(data.hasDetails !== undefined && { hasDetails: data.hasDetails }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
      ...(data.marqueIds
        ? { marques: { set: data.marqueIds.map((mid) => ({ id: mid })) } }
        : {}),
    },
    include: articleInclude,
  });
}
