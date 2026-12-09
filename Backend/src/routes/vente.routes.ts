import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { requireAuth, requireAdmin } from '../middlewares/auth';
import * as controller from '../controllers/vente.controller';
import { addLigneSchema, updateLigneSchema, venteListSchema } from '../validators/vente.validator';
import { validate } from '../middlewares/validate';
import { idParam, ligneParam } from '../validators/common';

const router = Router();
router.use(requireAuth);

// create / current sale — any authenticated user (employee flow)
router.post('/', asyncHandler(controller.create));
router.get('/current', asyncHandler(controller.current));

// admin: full history
router.get('/', requireAdmin, validate(venteListSchema, 'query'), asyncHandler(controller.list));
router.get('/:id', requireAdmin, validate(idParam, 'params'), asyncHandler(controller.get));

router.post(
  '/:id/lignes',
  validate(idParam, 'params'),
  validate(addLigneSchema),
  asyncHandler(controller.addLigne)
);
router.patch(
  '/:id/lignes/:ligneId',
  validate(ligneParam, 'params'),
  validate(updateLigneSchema),
  asyncHandler(controller.updateLigne)
);
router.delete(
  '/:id/lignes/:ligneId',
  validate(ligneParam, 'params'),
  asyncHandler(controller.removeLigne)
);
router.post('/:id/valider', validate(idParam, 'params'), asyncHandler(controller.validate));
router.post('/:id/annuler', validate(idParam, 'params'), asyncHandler(controller.cancel));

export default router;
