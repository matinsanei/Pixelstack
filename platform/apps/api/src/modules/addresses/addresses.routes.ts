import express from 'express';
import rateLimit from 'express-rate-limit';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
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

const limiter = rateLimit({ windowMs: 60_000, limit: 100, validate: { trustProxy: false } });

router.use(authMiddleware);
router.use(limiter);

router.get('/', listAddresses);
router.post('/', createAddress);
router.post('/validate', validateAddress);
router.get('/:id', getAddress);
router.patch('/:id', updateAddress);
router.delete('/:id', deleteAddress);
router.patch('/:id/set-default', setDefaultAddress);

export default router;
