import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { requireAuth } from '../middlewares/auth';
import * as controller from '../controllers/auth.controller';
import { loginSchema } from '../validators/auth.validator';
import { validate } from '../middlewares/validate';

const router = Router();

router.post('/login', validate(loginSchema), asyncHandler(controller.login));
router.get('/me', requireAuth, asyncHandler(controller.me));
router.post(
  '/change-password',
  requireAuth,
  asyncHandler(controller.changePassword)
);

export default router;
