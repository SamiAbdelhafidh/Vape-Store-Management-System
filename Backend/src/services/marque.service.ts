import prisma from '../config/prisma';
import { notFound } from '../utils/httpError';
import { Prisma } from '@prisma/client';

export async function listMarques(opts: {
  page?: number;
  pageSize?: number;
  search?: string;
  actifOnly?: boolean;
  articleId?: number;
}) {
  const page = opts.page ?? 1;
  const pageSize = opts.pageSize ?? 10;
  const where: Prisma.MarqueWhereInput = {
    ...(opts.actifOnly ? { isActive: true } : {}),
    ...(opts.search ? { nom: { contains: opts.search } } : {}),
    ...(opts.articleId ? { articles: { some: { id: opts.articleId } } } : {}),
  };

  const [total, items] = await Promise.all([
    prisma.marque.count({ where }),
    prisma.marque.findMany({
      where,
      include: {
        _count: { select: { produits: true, articles: true } },
        articles: opts.articleId ? undefined : { select: { id: true, nom: true } },
      },
      orderBy: { nom: 'asc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  return { total, page, pageSize, items };
}

export async function getMarque(id: number) {
  const marque = await prisma.marque.findUnique({
    where: { id },
    include: { articles: true, produits: true },
  });
  if (!marque) throw notFound('Marque introuvable');
  return marque;
}

export async function createMarque(data: {
  nom: string;
  description?: string | null;
  isActive?: boolean;
  articleIds?: number[];
}) {
  return prisma.marque.create({
    data: {
      nom: data.nom,
      description: data.description ?? null,
      isActive: data.isActive ?? true,
      ...(data.articleIds?.length
        ? { articles: { connect: data.articleIds.map((id) => ({ id })) } }
        : {}),
    },
    include: { articles: { select: { id: true, nom: true } } },
  });
}

export async function updateMarque(
  id: number,
  data: {
    nom?: string;
    description?: string | null;
    isActive?: boolean;
    articleIds?: number[];
  }
) {
  const marque = await prisma.marque.findUnique({ where: { id } });
  if (!marque) throw notFound('Marque introuvable');

  return prisma.marque.update({
    where: { id },
    data: {
      ...(data.nom && { nom: data.nom }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
      ...(data.articleIds
        ? { articles: { set: data.articleIds.map((aid) => ({ id: aid })) } }
        : {}),
    },
    include: { articles: { select: { id: true, nom: true } } },
  });
}
