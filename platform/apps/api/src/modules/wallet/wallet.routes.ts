import express from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { adminAuthMiddleware } from '../../middlewares/adminAuth.middleware.js';
import { rateLimitMiddleware } from '../../middleware/cache.middleware.js';
import {
  getWallet, getTransactions, getTransaction,
  creditWallet, debitWallet, lockBalance, unlockBalance, getStatement,
} from './wallet.controller.js';

const router = express.Router();

router.use(authMiddleware);
router.use(rateLimitMiddleware({ maxRequests: 60, windowMs: 60_000 }));

router.get('/', getWallet);
router.get('/transactions', getTransactions);
router.get('/statement', getStatement);
router.get('/transactions/:id', getTransaction);
router.post('/credit', adminAuthMiddleware, creditWallet);
router.post('/debit', debitWallet);
router.post('/lock', lockBalance);
router.post('/unlock', unlockBalance);

export default router;
