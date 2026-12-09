import { Request, Response, NextFunction } from 'express';
import { HttpError } from '../utils/httpError';
import { env } from '../config/env';
import { Prisma } from '@prisma/client';

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ success: false, message: 'Route introuvable' });
}

export function errorHandler(
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  let status = err instanceof HttpError ? err.status : 500;
  let message = err.message || 'Erreur serveur';

  // Prisma known errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      status = 409;
      message = 'Cette valeur existe déjà (conflit d’unicité).';
    } else if (err.code === 'P2025') {
      status = 404;
      message = 'Ressource introuvable.';
    } else {
      status = 400;
      message = 'Erreur de base de données.';
    }
  }

  if (status >= 500 && !env.isDev) message = 'Erreur serveur';

  res.status(status).json({
    success: false,
    message,
    ...(env.isDev && err?.details ? { details: err.details } : {}),
  });
}
