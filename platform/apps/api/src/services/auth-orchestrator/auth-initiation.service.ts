// apps/api/src/services/auth-orchestrator/auth-initiation.service.ts
import { shopProfile, type AuthMethod } from '../../config/shop-settings.js';
import { logger } from '../../utils/logger.js';
import { normalizeIdentifier } from '../../utils/phone-normalize.js';
import type { InjectedServices } from './types.js';

/** Methods enabled for this shop (fail-open to today's email+OTP behavior). */
function enabledAuthMethods(): AuthMethod[] {
  try {
    const methods = shopProfile().settings.authMethods;
    return methods?.length ? methods : ['otp', 'email'];
  } catch {
    return ['otp', 'email'];
  }
}

function rejectDisabledMethod(kind: 'otp' | 'email'): never {
  const error = new Error(`The ${kind === 'email' ? 'email' : 'phone one-time code'} sign-in method is not available for this store.`);
  (error as any).statusCode = 403;
  (error as any).code = 'AUTH_METHOD_DISABLED';
  throw error;
}

export async function initiateAuthProcess(
  rawIdentifier: string,
  injectedServices: InjectedServices
): Promise<void> {
  try {
    // Same canonical form as the verification step, otherwise a phone typed
    // with spaces or dashes stores a code key nobody can verify.
    const identifier = normalizeIdentifier(rawIdentifier);
    const isEmail = identifier.includes('@');
    const methods = enabledAuthMethods();

    if (isEmail) {
      if (!methods.includes('email')) rejectDisabledMethod('email');
      // Hub-like login: no existence check. The address may belong to a
      // brand-new account — the user row is created lazily AFTER the OTP is
      // verified (see handleVerifyPhoneOtpAndLogin), exactly like the phone
      // flow. Abuse is throttled by the identifier+IP send cooldown above.
      const code = await injectedServices.codes.storeCode(identifier);
      await injectedServices.email.sendVerificationCode(identifier, code);

      logger.info(`[Auth] Verification email sent to: ${identifier}`);
    } else {
      if (!methods.includes('otp')) rejectDisabledMethod('otp');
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