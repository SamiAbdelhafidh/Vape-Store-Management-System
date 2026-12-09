import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { requireAuth, requireAdmin } from '../middlewares/auth';
import * as controller from '../controllers/stock.controller';
import { stockAdjustSchema, mouvementListSchema } from '../validators/stock.validator';
import { validate } from '../middlewares/validate';

const router = Router();
router.use(requireAuth, requireAdmin);

router.post('/ajust', validate(stockAdjustSchema), asyncHandler(controller.adjust));
router.get('/mouvements', validate(mouvementListSchema, 'query'), asyncHandler(controller.mouvements));
router.get('/levels', asyncHandler(controller.levels));

export default router;
