import prisma from '../config/prisma';
import { Prisma } from '@prisma/client';

function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

const dec = (v: Prisma.Decimal | null | undefined) =>
  v && typeof v === 'object' ? v.toNumber() : Number(v ?? 0);

export async function getDashboardStats() {
  const today = startOfDay();
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 6);
  const monthAgo = new Date(today);
  monthAgo.setMonth(monthAgo.getMonth() - 1);
  const fourteenDaysAgo = new Date(today);
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);

  const [
    totalRevenueAgg,
    salesCount,
    todayAgg,
    weekAgg,
    monthAgg,
    produitsCount,
    detailsCount,
    produitStockAgg,
    detailStockAgg,
    recentVentes,
    lowStockProduits,
    lowStockDetails,
    dailyLignes,
    bestSellerGroups,
  ] = await Promise.all([
    prisma.vente.aggregate({
      where: { statut: 'VALIDEE' },
      _sum: { montantTotal: true },
    }),
    prisma.vente.count({ where: { statut: 'VALIDEE' } }),
    prisma.vente.aggregate({
      where: { statut: 'VALIDEE', dateVente: { gte: today } },
      _sum: { montantTotal: true },
      _count: true,
    }),
    prisma.vente.aggregate({
      where: { statut: 'VALIDEE', dateVente: { gte: weekAgo } },
      _sum: { montantTotal: true },
      _count: true,
    }),
    prisma.vente.aggregate({
      where: { statut: 'VALIDEE', dateVente: { gte: monthAgo } },
      _sum: { montantTotal: true },
      _count: true,
    }),
    prisma.produit.count(),
    prisma.detailProduit.count(),
    prisma.produit.aggregate({ _sum: { quantiteStock: true } }),
    prisma.detailProduit.aggregate({ _sum: { quantiteStock: true } }),
    prisma.vente.findMany({
      where: { statut: 'VALIDEE' },
      include: {
        user: { select: { name: true } },
        _count: { select: { lignes: true } },
      },
      orderBy: { dateVente: 'desc' },
      take: 10,
    }),
    prisma.produit.findMany({
      where: { quantiteStock: { lte: 5 }, isActive: true },
      include: { marque: { select: { nom: true } } },
      orderBy: { quantiteStock: 'asc' },
      take: 20,
    }),
    prisma.detailProduit.findMany({
      where: { quantiteStock: { lte: 5 }, isActive: true },
      include: { produit: { select: { nom: true } } },
      orderBy: { quantiteStock: 'asc' },
      take: 20,
    }),
    prisma.ligneVente.findMany({
      where: {
        vente: { statut: 'VALIDEE', dateVente: { gte: fourteenDaysAgo } },
      },
      select: {
        sousTotal: true,
        venteId: true,
        vente: { select: { dateVente: true } },
      },
    }),
    prisma.ligneVente.groupBy({
      by: ['produitId', 'detailProduitId'],
      where: { vente: { statut: 'VALIDEE' } },
      _sum: { quantite: true, sousTotal: true },
    }),
  ]);

  // daily revenue (last 14 days), aggregated in JS
  const dailyMap = new Map<string, { total: number; ventes: Set<number> }>();
  for (const l of dailyLignes) {
    const key = startOfDay(l.vente.dateVente).toISOString().slice(0, 10);
    if (!dailyMap.has(key)) dailyMap.set(key, { total: 0, ventes: new Set() });
    const e = dailyMap.get(key)!;
    e.total += l.sousTotal.toNumber();
    e.ventes.add(l.venteId);
  }
  const daily = Array.from(dailyMap.entries())
    .map(([date, v]) => ({
      date,
      total: Math.round(v.total * 100) / 100,
      count: v.ventes.size,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  // best sellers (top 10 by revenue)
  const sortedGroups = bestSellerGroups
    .map((g) => ({
      produitId: g.produitId,
      detailProduitId: g.detailProduitId,
      quantite: g._sum.quantite ?? 0,
      total: g._sum.sousTotal ? g._sum.sousTotal.toNumber() : 0,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  const bestSellers = await Promise.all(
    sortedGroups.map(async (b) => {
      if (b.detailProduitId) {
        const d = await prisma.detailProduit.findUnique({
          where: { id: b.detailProduitId },
          include: { produit: true },
        });
        return {
          nom: d ? `${d.produit.nom} ${d.format}` : `Détail #${b.detailProduitId}`,
          quantite: b.quantite,
          total: b.total,
        };
      }
      const p = b.produitId
        ? await prisma.produit.findUnique({ where: { id: b.produitId } })
        : null;
      return {
        nom: p?.nom ?? `Produit #${b.produitId}`,
        quantite: b.quantite,
        total: b.total,
      };
    })
  );

  return {
    totalRevenue: dec(totalRevenueAgg._sum.montantTotal),
    salesCount,
    today: {
      revenue: dec(todayAgg._sum.montantTotal),
      count: todayAgg._count,
    },
    week: {
      revenue: dec(weekAgg._sum.montantTotal),
      count: weekAgg._count,
    },
    month: {
      revenue: dec(monthAgg._sum.montantTotal),
      count: monthAgg._count,
    },
    productsCount: produitsCount + detailsCount,
    totalStock:
      (produitStockAgg._sum.quantiteStock ?? 0) +
      (detailStockAgg._sum.quantiteStock ?? 0),
    lowStock: [
      ...lowStockProduits.map((p) => ({
        nom: p.nom,
        marque: p.marque.nom,
        detail: null as string | null,
        stock: p.quantiteStock,
      })),
      ...lowStockDetails.map((d) => ({
        nom: d.produit.nom,
        marque: '',
        detail: d.format,
        stock: d.quantiteStock,
      })),
    ],
    recentSales: recentVentes.map((v) => ({
      id: v.id,
      numero: v.numero,
      dateVente: v.dateVente,
      montantTotal: v.montantTotal.toNumber(),
      vendeur: v.user.name,
      lignes: v._count.lignes,
    })),
    daily,
    bestSellers,
  };
}
