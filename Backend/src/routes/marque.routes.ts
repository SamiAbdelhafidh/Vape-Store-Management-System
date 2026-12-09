import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { requireAuth, requireAdmin } from '../middlewares/auth';
import * as controller from '../controllers/marque.controller';
import { marqueSchema, marqueUpdateSchema } from '../validators/catalogue.validator';
import { validate } from '../middlewares/validate';
import { idParam } from '../validators/common';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(controller.list));
router.get('/:id', validate(idParam, 'params'), asyncHandler(controller.get));
router.post('/', requireAdmin, validate(marqueSchema), asyncHandler(controller.create));
router.patch(
  '/:id',
  requireAdmin,
  validate(idParam, 'params'),
  validate(marqueUpdateSchema),
  asyncHandler(controller.update)
);

export default router;
