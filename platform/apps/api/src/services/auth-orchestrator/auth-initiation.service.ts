// apps/api/src/services/auth-orchestrator/auth-initiation.service.ts
import { db, users, eq, and, currentShopId } from './config.js';
import { logger } from '../../utils/logger.js';
import type { InjectedServices } from './types.js';

export async function initiateAuthProcess(
  identifier: string,
  injectedServices: InjectedServices
): Promise<void> {
  try {
    const isEmail = identifier.includes('@');

    if (isEmail) {
      // Shop-scoped existence check (the OTP code itself is shop-namespaced
      // in codeManager, so the check and the code always agree).
      const [user] = await db
        .select()
        .from(users)
        .where(and(eq(users.email, identifier), eq(users.shopId, currentShopId())))
        .limit(1);

      if (!user) {
        const error = new Error('User not found.');
        (error as any).statusCode = 404;
        throw error;
      }

      const code = await injectedServices.codes.storeCode(identifier);
      await injectedServices.email.sendVerificationCode(identifier, code);

      logger.info(`[Auth] Verification email sent to: ${identifier}`);
    } else {
      // NOTE: No user is created here. The phone may not belong to any account
      // yet — the user row is created lazily AFTER the OTP is verified (see
      // handleVerifyPhoneOtpAndLogin). Creating an inactive placeholder row on
      // mere phone entry would let anyone pollute the users table by requesting
      // codes for arbitrary numbers.
      const code = await injectedServices.codes.storeCode(identifier);
      await injectedServices.sms.sendVerificationCode(identifier, code);

      logger.info(`[Auth] Verification SMS sent to: ${identifier}`);
    }
  } catch (error) {
    logger.error('[Auth] Error initiating auth process:', error);
    throw error;
  }
}