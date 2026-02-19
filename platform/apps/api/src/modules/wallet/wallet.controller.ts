import { Request, Response, NextFunction } from 'express';
import { walletService } from './wallet.service.js';
import { CreditWalletSchema, DebitWalletSchema, LockBalanceSchema } from './dto/wallet-transaction.dto.js';
import { WalletQuerySchema } from './dto/wallet-query.dto.js';

export const getWallet = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const wallet = await walletService.getOrCreateWallet(userId);
    res.status(200).json({ success: true, data: wallet });
  } catch (error) { next(error); }
};

export const getTransactions = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const query = WalletQuerySchema.parse(req.query);
    const result = await walletService.getTransactions(userId, query);
    res.status(200).json({ success: true, ...result });
  } catch (error) { next(error); }
};

export const getTransaction = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const id = req.params.id as string;
    const data = await walletService.getTransaction(id, userId);
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};

export const creditWallet = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = CreditWalletSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: 'Validation failed', errors: parsed.error.issues });
    const data = await walletService.credit(userId, parsed.data);
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};

export const debitWallet = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = DebitWalletSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: 'Validation failed', errors: parsed.error.issues });
    const data = await walletService.debit(userId, parsed.data);
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};

export const lockBalance = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = LockBalanceSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: 'Validation failed', errors: parsed.error.issues });
    const data = await walletService.lockBalance(userId, parsed.data);
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};

export const unlockBalance = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = LockBalanceSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: 'Validation failed', errors: parsed.error.issues });
    const data = await walletService.unlockBalance(userId, parsed.data);
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};

export const getStatement = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const query = WalletQuerySchema.parse(req.query);
    const data = await walletService.getStatement(userId, query);
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};
