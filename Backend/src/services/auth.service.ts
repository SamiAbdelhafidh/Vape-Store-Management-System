import prisma from '../config/prisma';
import { comparePassword, hashPassword } from '../utils/password';
import { signToken } from '../utils/jwt';
import { unauthorized, badRequest } from '../utils/httpError';

export interface LoginResult {
  token: string;
  user: {
    id: number;
    name: string;
    email: string;
    role: 'ADMIN' | 'EMPLOYEE';
  };
}

export async function login(email: string, password: string): Promise<LoginResult> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw unauthorized('Identifiants incorrects');
  if (!user.isActive) throw unauthorized('Compte désactivé');

  const ok = await comparePassword(password, user.password);
  if (!ok) throw unauthorized('Identifiants incorrects');

  const token = signToken({
    sub: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
  });

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
}

export async function me(userId: number) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
  });
  if (!user) throw unauthorized();
  return user;
}

export async function changeOwnPassword(
  userId: number,
  oldPassword: string,
  newPassword: string
) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw unauthorized();
  const ok = await comparePassword(oldPassword, user.password);
  if (!ok) throw badRequest('Ancien mot de passe incorrect');
  if (newPassword.length < 6) throw badRequest('Mot de passe trop court (min 6)');
  await prisma.user.update({
    where: { id: userId },
    data: { password: await hashPassword(newPassword) },
  });
  return { success: true };
}
