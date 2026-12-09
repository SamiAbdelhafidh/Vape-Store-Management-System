import prisma from '../config/prisma';
import { badRequest, notFound, forbidden } from '../utils/httpError';
import { Prisma } from '@prisma/client';

type LigneInput = {
  articleId?: number;
  produitId?: number;
  detailProduitId?: number;
  quantite: number;
  prixUnitaire: number;
};

const venteInclude = {
  lignes: {
    include: {
      produit: { select: { id: true, nom: true } },
      detailProduit: {
        select: { id: true, format: true, produit: { select: { nom: true } } },
      },
    },
  },
  user: { select: { id: true, name: true } },
} as const;

// ---------- helpers ----------

interface SellableItem {
  kind: 'PRODUIT' | 'DETAIL';
  produitId?: number;
  detailProduitId?: number;
  prixMin: number;
  prixMax: number;
  stock: number;
  label: string;
}

async function resolveSellableItem(
  data: LigneInput
): Promise<SellableItem> {
  // Article context (which article the employee is selling from)
  let articleHasDetails: boolean | null = null;
  if (data.articleId) {
    const article = await prisma.article.findUnique({
      where: { id: data.articleId },
    });
    if (!article || !article.isActive)
      throw badRequest('Article inconnu ou inactif');
    articleHasDetails = article.hasDetails;
  }

  if (data.detailProduitId) {
    const detail = await prisma.detailProduit.findUnique({
      where: { id: data.detailProduitId },
      include: {
        produit: {
          include: {
            marque: { include: { articles: { select: { hasDetails: true } } } },
          },
        },
      },
    });
    if (!detail) throw notFound('Détail introuvable');
    if (!detail.isActive) throw badRequest('Ce détail est inactif');
    if (!detail.produit.isActive) throw badRequest('Ce produit est inactif');

    const marqueHasDetails = detail.produit.marque.articles.some(
      (a) => a.hasDetails
    );
    const effective = articleHasDetails ?? marqueHasDetails;
    if (!effective) {
      throw badRequest(
        'Cet article ne gère pas les détails : vendez directement le produit.'
      );
    }

    return {
      kind: 'DETAIL',
      detailProduitId: detail.id,
      prixMin: detail.prixMin.toNumber(),
      prixMax: detail.prixMax.toNumber(),
      stock: detail.quantiteStock,
      label: `${detail.produit.nom} ${detail.format}`,
    };
  }

  // produit direct
  const produit = await prisma.produit.findUnique({
    where: { id: data.produitId! },
    include: {
      marque: { include: { articles: { select: { hasDetails: true } } } },
    },
  });
  if (!produit) throw notFound('Produit introuvable');
  if (!produit.isActive) throw badRequest('Ce produit est inactif');

  const marqueHasDetails = produit.marque.articles.some((a) => a.hasDetails);
  const effective = articleHasDetails ?? marqueHasDetails;
  if (effective) {
    throw badRequest(
      'Cet article exige la sélection d’un détail (format) pour la vente.'
    );
  }

  return {
    kind: 'PRODUIT',
    produitId: produit.id,
    prixMin: produit.prixMin.toNumber(),
    prixMax: produit.prixMax.toNumber(),
    stock: produit.quantiteStock,
    label: produit.nom,
  };
}

function assertPrice(item: SellableItem, prix: number) {
  if (prix < item.prixMin || prix > item.prixMax) {
    throw badRequest(
      `Prix ${prix} DT hors limites pour ${item.label} (min ${item.prixMin} DT, max ${item.prixMax} DT).`
    );
  }
}

async function getOwnedVente(venteId: number, userId: number, isAdmin: boolean) {
  const vente = await prisma.vente.findUnique({
    where: { id: venteId },
    include: venteInclude,
  });
  if (!vente) throw notFound('Vente introuvable');
  if (vente.userId !== userId && !isAdmin)
    throw forbidden('Cette vente n’appartient pas à votre session');
  if (vente.statut !== 'EN_COURS')
    throw badRequest(
      `Cette vente est ${vente.statut} : elle ne peut plus être modifiée.`
    );
  return vente;
}

async function recomputeTotal(venteId: number) {
  const agg = await prisma.ligneVente.aggregate({
    where: { venteId },
    _sum: { sousTotal: true },
  });
  await prisma.vente.update({
    where: { id: venteId },
    data: { montantTotal: agg._sum.sousTotal ?? 0 },
  });
}

// ---------- vente lifecycle ----------

export async function createVente(userId: number) {
  const numero = `V-${Date.now().toString(36).toUpperCase()}-${Math.floor(
    Math.random() * 900 + 100
  )}`;
  const vente = await prisma.vente.create({
    data: { numero, userId, statut: 'EN_COURS' },
    include: venteInclude,
  });
  return vente;
}

export async function getVente(venteId: number) {
  const vente = await prisma.vente.findUnique({
    where: { id: venteId },
    include: venteInclude,
  });
  if (!vente) throw notFound('Vente introuvable');
  return vente;
}

export async function getCurrentVente(userId: number) {
  const vente = await prisma.vente.findFirst({
    where: { userId, statut: 'EN_COURS' },
    orderBy: { createdAt: 'desc' },
    include: venteInclude,
  });
  return vente;
}

/** addProduct : add a line. Stock is NOT decreased here. */
export async function addLigne(
  venteId: number,
  data: LigneInput,
  userId: number,
  isAdmin: boolean
) {
  const vente = await getOwnedVente(venteId, userId, isAdmin);

  const item = await resolveSellableItem(data);
  assertPrice(item, data.prixUnitaire);
  if (data.quantite <= 0) throw badRequest('Quantité invalide');

  // how much of this item is already in the current (unvalidated) sale?
  const existing = vente.lignes.filter(
    (l) =>
      (item.kind === 'PRODUIT' && l.produitId === item.produitId) ||
      (item.kind === 'DETAIL' && l.detailProduitId === item.detailProduitId)
  );
  const already = existing.reduce((s, l) => s + l.quantite, 0);

  if (item.stock < already + data.quantite) {
    throw badRequest(
      `Stock insuffisant pour ${item.label} : disponible ${item.stock}, demandé au total ${
        already + data.quantite
      }.`
    );
  }

  const ligne = await prisma.ligneVente.create({
    data: {
      quantite: data.quantite,
      prixUnitaire: data.prixUnitaire,
      sousTotal: data.quantite * data.prixUnitaire,
      venteId: vente.id,
      ...(item.produitId && { produitId: item.produitId }),
      ...(item.detailProduitId && { detailProduitId: item.detailProduitId }),
    },
  });
  await recomputeTotal(venteId);

  return getVente(venteId);
}

export async function updateLigne(
  venteId: number,
  ligneId: number,
  data: { quantite?: number; prixUnitaire?: number },
  userId: number,
  isAdmin: boolean
) {
  const vente = await getOwnedVente(venteId, userId, isAdmin);
  const ligne = vente.lignes.find((l) => l.id === ligneId);
  if (!ligne) throw notFound('Ligne introuvable dans cette vente');

  const nextQty = data.quantite ?? ligne.quantite;
  const nextPrix = data.prixUnitaire ?? ligne.prixUnitaire.toNumber();
  if (nextQty <= 0) throw badRequest('Quantité invalide');

  // resolve item to re-validate price + stock
  const item = await resolveSellableItem(
    ligne.detailProduitId
      ? { detailProduitId: ligne.detailProduitId, quantite: nextQty, prixUnitaire: nextPrix }
      : { produitId: ligne.produitId!, quantite: nextQty, prixUnitaire: nextPrix }
  );
  assertPrice(item, nextPrix);

  const others = vente.lignes
    .filter(
      (l) =>
        l.id !== ligneId &&
        ((item.kind === 'PRODUIT' && l.produitId === item.produitId) ||
          (item.kind === 'DETAIL' && l.detailProduitId === item.detailProduitId))
    )
    .reduce((s, l) => s + l.quantite, 0);

  if (item.stock < others + nextQty) {
    throw badRequest(
      `Stock insuffisant pour ${item.label} : disponible ${item.stock}, demandé au total ${
        others + nextQty
      }.`
    );
  }

  await prisma.ligneVente.update({
    where: { id: ligneId },
    data: {
      quantite: nextQty,
      prixUnitaire: nextPrix,
      sousTotal: nextQty * nextPrix,
    },
  });
  await recomputeTotal(venteId);
  return getVente(venteId);
}

export async function removeLigne(
  venteId: number,
  ligneId: number,
  userId: number,
  isAdmin: boolean
) {
  const vente = await getOwnedVente(venteId, userId, isAdmin);
  const ligne = vente.lignes.find((l) => l.id === ligneId);
  if (!ligne) throw notFound('Ligne introuvable');
  await prisma.ligneVente.delete({ where: { id: ligneId } });
  await recomputeTotal(venteId);
  return getVente(venteId);
}

/**
 * validateSale — atomic transaction:
 * - statut EN_COURS, at least one line, quantities > 0
 * - prices within current min/max
 * - sufficient stock for EVERY line (conditional atomic decrement)
 * - one SORTIE MouvementStock per line
 * - total computed, statut -> VALIDEE
 */
export async function validateVente(
  venteId: number,
  userId: number,
  isAdmin: boolean
) {
  const owned = await getOwnedVente(venteId, userId, isAdmin);

  return prisma.$transaction(async (tx) => {
    const vente = await tx.vente.findUnique({
      where: { id: venteId },
      include: { lignes: true },
    });
    if (!vente) throw notFound('Vente introuvable');
    if (vente.statut !== 'EN_COURS')
      throw badRequest(`Vente déjà ${vente.statut}`);
    if (vente.lignes.length === 0)
      throw badRequest('La vente ne contient aucune ligne');

    let total = 0;

    for (const ligne of vente.lignes) {
      if (ligne.quantite <= 0)
        throw badRequest('Quantité invalide détectée dans la vente');

      // re-validate price against current limits
      const item = ligne.detailProduitId
        ? await tx.detailProduit.findUnique({ where: { id: ligne.detailProduitId } })
        : await tx.produit.findUnique({ where: { id: ligne.produitId! } });
      if (!item || !item.isActive)
        throw badRequest('Un article vendu est devenu inactif');

      const prix = ligne.prixUnitaire.toNumber();
      const min = item.prixMin.toNumber();
      const max = item.prixMax.toNumber();
      if (prix < min || prix > max) {
        throw badRequest(
          `Prix ${prix} DT hors limites (${min}–${max} DT). Le prix a probablement changé, supprimez la ligne et réajoutez-la.`
        );
      }

      // atomic conditional decrement — no partial decrease possible
      let updatedCount: number;
      if (ligne.detailProduitId) {
        const r = await tx.detailProduit.updateMany({
          where: { id: ligne.detailProduitId, quantiteStock: { gte: ligne.quantite } },
          data: { quantiteStock: { decrement: ligne.quantite } },
        });
        updatedCount = r.count;
      } else {
        const r = await tx.produit.updateMany({
          where: { id: ligne.produitId!, quantiteStock: { gte: ligne.quantite } },
          data: { quantiteStock: { decrement: ligne.quantite } },
        });
        updatedCount = r.count;
      }
      if (updatedCount === 0) {
        const stockNow = item.quantiteStock;
        throw badRequest(
          `Stock insuffisant : ${
            ligne.detailProduitId
              ? (item as any).format
              : (item as any).nom
          } — disponible ${stockNow}, demandé ${ligne.quantite}. Vente annulée, aucun stock modifié.`
        );
      }

      // SORTIE movement for this line
      await tx.mouvementStock.create({
        data: {
          type: 'SORTIE',
          quantite: ligne.quantite,
          motif: 'Vente validée',
          ...(ligne.produitId && { produitId: ligne.produitId }),
          ...(ligne.detailProduitId && { detailProduitId: ligne.detailProduitId }),
          userId: vente.userId,
          venteId: vente.id,
        },
      });

      total += ligne.quantite * prix;
    }

    const validated = await tx.vente.update({
      where: { id: venteId },
      data: { statut: 'VALIDEE', montantTotal: total },
      include: venteInclude,
    });

    return validated;
  });
}

export async function cancelVente(
  venteId: number,
  userId: number,
  isAdmin: boolean
) {
  await getOwnedVente(venteId, userId, isAdmin);
  return prisma.vente.update({
    where: { id: venteId },
    data: { statut: 'ANNULEE' },
    include: venteInclude,
  });
}

// ---------- admin listing ----------

export async function listVentes(opts: {
  page: number;
  pageSize: number;
  statut?: 'EN_COURS' | 'VALIDEE' | 'ANNULEE';
  from?: string;
  to?: string;
}) {
  const where: Prisma.VenteWhereInput = {
    ...(opts.statut ? { statut: opts.statut } : {}),
    ...(opts.from || opts.to
      ? {
          dateVente: {
            ...(opts.from ? { gte: new Date(opts.from) } : {}),
            ...(opts.to ? { lte: new Date(opts.to) } : {}),
          },
        }
      : {}),
  };

  const [total, items] = await Promise.all([
    prisma.vente.count({ where }),
    prisma.vente.findMany({
      where,
      include: {
        user: { select: { id: true, name: true } },
        _count: { select: { lignes: true } },
      },
      orderBy: { dateVente: 'desc' },
      skip: (opts.page - 1) * opts.pageSize,
      take: opts.pageSize,
    }),
  ]);
  return { total, page: opts.page, pageSize: opts.pageSize, items };
}
