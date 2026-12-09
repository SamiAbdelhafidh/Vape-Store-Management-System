import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { requireAuth, requireAdmin } from '../middlewares/auth';
import * as controller from '../controllers/dashboard.controller';

const router = Router();
router.use(requireAuth, requireAdmin);
router.get('/stats', asyncHandler(controller.stats));

export default router;
