// apps/api/src/services/auth-orchestrator/auth-initiation.service.ts
import { db, users, eq } from './config.js';
import { logger } from '../../utils/logger.js';
import type { InjectedServices } from './types.js';

export async function initiateAuthProcess(
  identifier: string,
  injectedServices: InjectedServices
): Promise<void> {
  try {
    const isEmail = identifier.includes('@');

    if (isEmail) {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.email, identifier))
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
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.phone, identifier))
        .limit(1);

      if (!user) {
        // Race-safe lazy create: two concurrent initiate calls for the same
        // phone can both miss the SELECT above, but only one INSERT can win the
        // unique index on phone. On 23505 we simply adopt the concurrent row
        // instead of surfacing a 500 — idempotent and concurrency-proof.
        try {
          const inserted = await db
            .insert(users)
            .values({
              phone: identifier,
              isActive: false,
              isVerified: false,
              role: 'customer',
              metadata: {},
            })
            .returning();

          const newUser = inserted[0];
          if (!newUser) {
            const error = new Error('[Auth] Failed to create user for phone verification.');
            (error as any).statusCode = 500;
            throw error;
          }

          logger.info(`[Auth] New user created with phone: ${newUser.id}`);
        } catch (error: any) {
          const isUniqueViolation = error?.code === '23505' || error?.cause?.code === '23505';
          if (!isUniqueViolation) throw error;
          logger.info(`[Auth] Phone already created concurrently, reusing row: ${identifier}`);
        }
      }

      const code = await injectedServices.codes.storeCode(identifier);
      await injectedServices.sms.sendVerificationCode(identifier, code);

      logger.info(`[Auth] Verification SMS sent to: ${identifier}`);
    }
  } catch (error) {
    logger.error('[Auth] Error initiating auth process:', error);
    throw error;
  }
}