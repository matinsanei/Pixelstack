import express from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { rateLimitMiddleware } from '../../middleware/cache.middleware.js';
import {
  listAddresses,
  getAddress,
  createAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
  validateAddress,
} from './addresses.controller.js';

const router = express.Router();

router.use(authMiddleware);
router.use(rateLimitMiddleware({ maxRequests: 100, windowMs: 60_000 }));

router.get('/', listAddresses);
router.post('/', createAddress);
router.post('/validate', validateAddress);
router.get('/:id', getAddress);
router.patch('/:id', updateAddress);
router.delete('/:id', deleteAddress);
router.patch('/:id/set-default', setDefaultAddress);

export default router;
