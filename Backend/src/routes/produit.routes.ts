import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { requireAuth, requireAdmin } from '../middlewares/auth';
import * as controller from '../controllers/produit.controller';
import {
  produitSchema,
  produitUpdateSchema,
  detailProduitSchema,
  detailProduitUpdateSchema,
} from '../validators/catalogue.validator';
import { validate } from '../middlewares/validate';
import { idParam, produitIdParam } from '../validators/common';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(controller.list));
router.get('/:id', validate(idParam, 'params'), asyncHandler(controller.get));
router.post('/', requireAdmin, validate(produitSchema), asyncHandler(controller.create));
router.patch(
  '/:id',
  requireAdmin,
  validate(idParam, 'params'),
  validate(produitUpdateSchema),
  asyncHandler(controller.update)
);

// details
router.get('/:produitId/details', validate(produitIdParam, 'params'), asyncHandler(controller.listDetails));
router.post(
  '/:produitId/details',
  requireAdmin,
  validate(produitIdParam, 'params'),
  validate(detailProduitSchema),
  asyncHandler(controller.createDetail)
);
router.patch(
  '/details/:id',
  requireAdmin,
  validate(idParam, 'params'),
  validate(detailProduitUpdateSchema),
  asyncHandler(controller.updateDetail)
);

export default router;
