import { Request, Response, NextFunction } from 'express';
import { walletService } from './wallet.service.js';
import { CreditWalletSchema, DebitWalletSchema, LockBalanceSchema } from './dto/wallet-transaction.dto.js';
import { WalletQuerySchema } from './dto/wallet-query.dto.js';

// -------------------------------------------------------------
// Get Wallet
// -------------------------------------------------------------
export const getWallet = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const wallet = await walletService.getOrCreateWallet(userId);

    res.status(200).json({ success: true, data: wallet });
    return;
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// Get Transactions
// -------------------------------------------------------------
export const getTransactions = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const query = WalletQuerySchema.parse(req.query);
    const result = await walletService.getTransactions(userId, query);

    res.status(200).json({ success: true, ...result });
    return;
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// Get Single Transaction
// -------------------------------------------------------------
export const getTransaction = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const id = req.params.id as string;
    const data = await walletService.getTransaction(id, userId);

    res.status(200).json({ success: true, data });
    return;
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// Credit Wallet
// -------------------------------------------------------------
export const creditWallet = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = CreditWalletSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues
      });
      return;
    }

    const headerIdempotencyKey =
      typeof req.headers['idempotency-key'] === 'string'
        ? req.headers['idempotency-key'].trim() || undefined
        : undefined;
    const data = await walletService.credit(userId, {
      ...parsed.data,
      idempotencyKey: parsed.data.idempotencyKey ?? headerIdempotencyKey,
    });

    res.status(200).json({ success: true, data });
    return;
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// Debit Wallet
// -------------------------------------------------------------
export const debitWallet = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = DebitWalletSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues
      });
      return;
    }

    const headerIdempotencyKey =
      typeof req.headers['idempotency-key'] === 'string'
        ? req.headers['idempotency-key'].trim() || undefined
        : undefined;
    const data = await walletService.debit(userId, {
      ...parsed.data,
      idempotencyKey: parsed.data.idempotencyKey ?? headerIdempotencyKey,
    });

    res.status(200).json({ success: true, data });
    return;
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// Lock Balance
// -------------------------------------------------------------
export const lockBalance = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = LockBalanceSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues
      });
      return;
    }

    const data = await walletService.lockBalance(userId, parsed.data);

    res.status(200).json({ success: true, data });
    return;
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// Unlock Balance
// -------------------------------------------------------------
export const unlockBalance = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = LockBalanceSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues
      });
      return;
    }

    const data = await walletService.unlockBalance(userId, parsed.data);

    res.status(200).json({ success: true, data });
    return;
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// Unlock Balance for another user (admin only)
// -------------------------------------------------------------
export const adminUnlockBalance = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const targetUserId = typeof req.params.userId === 'string' ? req.params.userId.trim() : '';
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!targetUserId || !uuidRegex.test(targetUserId)) {
      res.status(400).json({ success: false, message: 'Invalid userId: must be a valid UUID' });
      return;
    }
    const parsed = LockBalanceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues
      });
      return;
    }

    const data = await walletService.unlockBalance(targetUserId, parsed.data);

    res.status(200).json({ success: true, data });
    return;
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// Wallet Statement
// -------------------------------------------------------------
export const getStatement = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const query = WalletQuerySchema.parse(req.query);
    const data = await walletService.getStatement(userId, query);

    res.status(200).json({ success: true, data });
    return;
  } catch (error) {
    next(error);
  }
};
