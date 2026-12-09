import { Request, Response, NextFunction } from 'express';
import { verifyToken, TokenPayload } from '../utils/jwt';
import { unauthorized, forbidden } from '../utils/httpError';
import prisma from '../config/prisma';

export interface AuthRequest extends Request {
  user?: TokenPayload;
}

export async function requireAuth(
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw unauthorized();
    }
    const token = header.slice(7);
    let payload: TokenPayload;
    try {
      payload = verifyToken(token);
    } catch {
      throw unauthorized('Session expirée ou token invalide');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, isActive: true, role: true },
    });
    if (!user || !user.isActive) {
      throw unauthorized('Compte désactivé ou supprimé');
    }

    req.user = { ...payload, role: user.role, sub: user.id };
    next();
  } catch (e) {
    next(e);
  }
}

export function requireAdmin(
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) {
  if (req.user?.role !== 'ADMIN') {
    return next(forbidden('Réservé aux administrateurs'));
  }
  next();
}

type Role = 'ADMIN' | 'EMPLOYEE';

export function requireRole(...roles: Role[]) {
  return (req: AuthRequest, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role as Role)) {
      return next(forbidden('Accès refusé pour votre rôle'));
    }
    next();
  };
}
