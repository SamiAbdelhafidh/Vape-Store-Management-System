import { Request, Response, NextFunction } from 'express';
import { ZodError, ZodTypeAny } from 'zod';
import { HttpError } from '../utils/httpError';

export const validate =
  (schema: ZodTypeAny, source: 'body' | 'query' | 'params' = 'body') =>
  (req: Request, _res: Response, next: NextFunction) => {
    try {
      const parsed = schema.parse(req[source]);
      if (source === 'body') req.body = parsed;
      next();
    } catch (e) {
      if (e instanceof ZodError) {
        next(
          new HttpError(
            400,
            e.errors[0]?.message || 'Données invalides',
            e.errors.map((x) => ({ path: x.path.join('.'), message: x.message }))
          )
        );
      } else next(e);
    }
  };
