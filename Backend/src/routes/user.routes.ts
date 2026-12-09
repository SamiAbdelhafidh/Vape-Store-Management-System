import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { requireAuth, requireAdmin } from '../middlewares/auth';
import * as controller from '../controllers/user.controller';
import { createUserSchema, updateUserSchema } from '../validators/auth.validator';
import { validate } from '../middlewares/validate';
import { idParam } from '../validators/common';
import { z } from 'zod';

const router = Router();
router.use(requireAuth, requireAdmin);

router.get('/', asyncHandler(controller.list));
router.post('/', validate(createUserSchema), asyncHandler(controller.create));
router.patch(
  '/:id',
  validate(idParam, 'params'),
  validate(updateUserSchema),
  asyncHandler(controller.update)
);

export default router;
