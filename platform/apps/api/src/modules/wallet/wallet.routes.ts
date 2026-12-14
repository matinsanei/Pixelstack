import express from 'express';
import rateLimit from 'express-rate-limit';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { adminAuthMiddleware } from '../../middlewares/adminAuth.middleware.js';
import {
  getWallet, getTransactions, getTransaction,
  creditWallet, debitWallet, lockBalance, unlockBalance, adminUnlockBalance, getStatement,
} from './wallet.controller.js';

const router = express.Router();

const limiter = rateLimit({ windowMs: 60_000, limit: 60, validate: { trustProxy: false } });

// Health check (no auth required)
router.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date() }));

router.use(authMiddleware);
router.use(limiter);

router.get('/', getWallet);
router.get('/transactions', getTransactions);
router.get('/statement', getStatement);
router.get('/transactions/:id', getTransaction);
router.post('/credit', adminAuthMiddleware, creditWallet);
router.post('/debit', adminAuthMiddleware, debitWallet);
router.post('/lock', adminAuthMiddleware, lockBalance);
router.post('/unlock', adminAuthMiddleware, unlockBalance);
// Admin release path: an operator can unlock a customer's stuck balance.
router.post('/users/:userId/unlock', adminAuthMiddleware, adminUnlockBalance);

export default router;
