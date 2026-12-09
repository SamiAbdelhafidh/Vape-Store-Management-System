import prisma from '../config/prisma';
import { hashPassword } from '../utils/password';
import { badRequest, notFound } from '../utils/httpError';
import { Prisma } from '@prisma/client';

export async function listUsers(page: number, pageSize: number, search?: string) {
  const where: Prisma.UserWhereInput = search
    ? {
        OR: [
          { name: { contains: search } },
          { email: { contains: search } },
        ],
      }
    : {};

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return { total, page, pageSize, items: users };
}

export async function createUser(data: {
  name: string;
  email: string;
  password: string;
  role: 'ADMIN' | 'EMPLOYEE';
}) {
  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) throw badRequest('Cet email est déjà utilisé');

  return prisma.user.create({
    data: {
      name: data.name,
      email: data.email,
      password: await hashPassword(data.password),
      role: data.role,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
  });
}

export async function updateUser(
  id: number,
  data: {
    name?: string;
    email?: string;
    password?: string;
    role?: 'ADMIN' | 'EMPLOYEE';
    isActive?: boolean;
  }
) {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw notFound('Utilisateur introuvable');

  if (data.email && data.email !== user.email) {
    const dup = await prisma.user.findUnique({ where: { email: data.email } });
    if (dup) throw badRequest('Cet email est déjà utilisé');
  }

  // Safety: cannot deactivate/demote the last active admin
  if (
    user.role === 'ADMIN' &&
    ((data.isActive === false) || (data.role && data.role !== 'ADMIN'))
  ) {
    const activeAdmins = await prisma.user.count({
      where: { role: 'ADMIN', isActive: true, NOT: { id: user.id } },
    });
    if (activeAdmins === 0) {
      throw badRequest(
        'Impossible : au moins un administrateur actif doit rester dans le système.'
      );
    }
  }

  return prisma.user.update({
    where: { id },
    data: {
      ...(data.name && { name: data.name }),
      ...(data.email && { email: data.email }),
      ...(data.role && { role: data.role }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
      ...(data.password && { password: await hashPassword(data.password) }),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}
