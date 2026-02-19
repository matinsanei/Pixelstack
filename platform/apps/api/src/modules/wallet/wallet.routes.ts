import express from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { adminAuthMiddleware } from '../../middlewares/adminAuth.middleware.js';
import {
  getWallet, getTransactions, getTransaction,
  creditWallet, debitWallet, lockBalance, unlockBalance, getStatement,
} from './wallet.controller.js';

const router = express.Router();

router.use(authMiddleware);

router.get('/', getWallet);
router.get('/transactions', getTransactions);
router.get('/statement', getStatement);
router.get('/transactions/:id', getTransaction);
router.post('/credit', adminAuthMiddleware, creditWallet);
router.post('/debit', debitWallet);
router.post('/lock', lockBalance);
router.post('/unlock', unlockBalance);

export default router;
