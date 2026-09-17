import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { FiShield, FiRefreshCw, FiClock, FiAlertCircle } from 'react-icons/fi';
import { useAuth } from '@/core/providers/AuthContext';
import api from '@/services/api';
import toast from 'react-hot-toast';
import FingerprintJS from '@fingerprintjs/fingerprintjs';
import { useTranslations } from 'next-intl';
import { useCountdown } from '@/shared/hooks/useCountdown';
import { extractErrorPayload, hasCooldown } from '@/shared/auth/auth-error';

interface OtpFormProps {
  identifier: string;
  /** Cooldown seconds returned by the initiate endpoint (resend timer base). */
  initialRetryAfter?: number;
}

interface VerifyResponse {
  nextStep: 'complete-profile' | 'authenticated';
  token?: string;
  accessToken?: string;
}

const RESEND_BASE_SECONDS = 150;

const OtpForm: React.FC<OtpFormProps> = ({ identifier, initialRetryAfter = 0 }) => {
  const t = useTranslations('auth.otp');
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const { seconds: cooldown, start: startCooldown, active: cooldownActive } =
    useCountdown(initialRetryAfter > 0 ? initialRetryAfter : 0);
  const { login } = useAuth();
  const router = useRouter();

  const handleChange = useCallback(
    (index: number, value: string) => {
      if (!/^\d*$/.test(value)) return;

      if (verifyError) setVerifyError(null);

      const newCode = [...code];
      newCode[index] = value.slice(0, 1);
      setCode(newCode);

      if (value && index < 5) {
        inputRefs.current[index + 1]?.focus();
      }
    },
    [code, verifyError]
  );

  const handleKeyDown = useCallback(
    (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Backspace') {
        if (!code[index] && index > 0) {
          const newCode = [...code];
          newCode[index - 1] = '';
          setCode(newCode);
          inputRefs.current[index - 1]?.focus();
        }
      }
    },
    [code]
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLInputElement>) => {
      e.preventDefault();
      const pasteData = e.clipboardData.getData('text').trim();
      if (!/^\d{6}$/.test(pasteData)) return;

      const digits = pasteData.split('');
      const newCode = [...code];
      digits.forEach((digit, i) => {
        if (i < 6) newCode[i] = digit;
      });
      setCode(newCode);

      const lastFilledIndex = Math.min(5, digits.length - 1);
      inputRefs.current[lastFilledIndex]?.focus();
    },
    [code]
  );

  useEffect(() => {
    if (code.every((digit) => digit !== '')) {
      const timer = setTimeout(() => {
        handleSubmitManually();
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [code]);

  /** Resend the OTP — the server enforces a growing cooldown (150s base). */
  const handleResend = useCallback(async () => {
    if (resending || cooldownActive) return;
    setResending(true);
    try {
      const res = await api.post('/api/auth/initiate', {
        identifier,
        rememberMe: false,
      });
      const retryAfter = Number(res.data?.retryAfter) || RESEND_BASE_SECONDS;
      startCooldown(retryAfter);
      toast.success(t('codeSent'));
    } catch (error) {
      const payload = extractErrorPayload(error);
      if (hasCooldown(payload)) {
        startCooldown(payload.retryAfter!);
        toast.error(t('rateLimited', { seconds: payload.retryAfter! }));
      } else {
        toast.error(payload.message || t('resendError'));
      }
    } finally {
      setResending(false);
    }
  }, [identifier, resending, cooldownActive, startCooldown, t]);

  const handleSubmitManually = useCallback(async () => {
    const codeString = code.join('');
    if (codeString.length !== 6) {
      toast.error(t('invalidLength'));
      return;
    }

    setIsLoading(true);
    setVerifyError(null);
    try {
      const fp = await FingerprintJS.load();
      const result = await fp.get();
      const deviceId = result.visitorId;

      const response = await api.post<VerifyResponse>('/api/auth/phone/magic-code/verify', {
        phone: identifier.includes('@') ? undefined : identifier,
        email: identifier.includes('@') ? identifier : undefined,
        code: codeString,
        deviceId,
      });

      const { nextStep, token, accessToken } = response.data;

      if (nextStep === 'complete-profile' && token) {
        router.push(`/complete-profile?token=${token}`);
      } else if (accessToken) {
        // Mirror the password flow: persist the SSR session cookie BEFORE
        // navigating. Without it getServerSession finds nothing and the
        // dashboard guard bounces back with ?reason=unauthenticated.
        await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accessToken }),
        });
        await login(accessToken);
        toast.success(t('success'));
        router.replace('/dashboard');
      } else {
        toast.error(t('invalidResponse'));
      }
    } catch (error) {
      const payload = extractErrorPayload(error);
      // Failed verify → the server starts a growing cooldown; show it live.
      if (hasCooldown(payload)) {
        startCooldown(payload.retryAfter!);
        setVerifyError(t('verifyRateLimited', { seconds: payload.retryAfter! }));
      } else if (payload.code === 'OTP_INVALID_CODE') {
        setVerifyError(t('codeExpired'));
      } else {
        setVerifyError(t('invalidCode'));
      }
      // Clear the digits so the next attempt is a fresh code entry.
      setCode(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } finally {
      setIsLoading(false);
    }
  }, [code, identifier, login, router, t, startCooldown]);

  return (
    <div className="w-full max-w-md mx-auto">
      {/* Header Section */}
      <div className="text-center mb-6 sm:mb-8">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-purple-50 dark:bg-purple-500/10 rounded-full mb-4 border border-purple-100 dark:border-purple-500/20">
          <FiShield size={32} className="text-purple-600 dark:text-purple-400" />
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2 tracking-tight">
          {t('title')}
        </h2>
        <p className="text-gray-500 dark:text-gray-400 text-sm break-words">
          {t('description', { phone: identifier })}
        </p>
      </div>

      {/* Inline error banner (translated) */}
      {verifyError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/40 text-sm text-red-600 dark:text-red-300 animate-shake"
        >
          <FiAlertCircle size={18} className="shrink-0 mt-0.5" />
          <span>{verifyError}</span>
        </div>
      )}

      {/* Form Section */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmitManually();
        }}
        className="space-y-6 sm:space-y-8"
      >
        {/* OTP Inputs — forced LTR so the 6 boxes always read left→right,
            regardless of page direction (RTL would reverse the visual order). */}
        <div className="grid grid-cols-6 gap-1.5 sm:gap-3" dir="ltr">
          {code.map((digit, index) => (
            <input
              key={index}
              ref={(el) => { inputRefs.current[index] = el; }}
              type="text"
              dir="ltr"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={handlePaste}
              className="w-full min-w-0 h-12 sm:h-14
                       bg-gray-100 dark:bg-[#18181f]
                       border border-gray-200 dark:border-white/10
                       text-gray-900 dark:text-gray-100 text-center text-lg sm:text-xl font-bold
                       rounded-xl
                       focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent
                       transition-all duration-200
                       placeholder-gray-400 dark:placeholder-gray-500
                       disabled:opacity-50 disabled:cursor-not-allowed"
              autoFocus={index === 0}
              disabled={isLoading}
              aria-label={t('digitAria', { number: index + 1 })}
            />
          ))}
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          className="w-full rounded-xl py-3.5 px-4 
                   bg-purple-600 hover:bg-purple-700 active:bg-purple-800
                   text-white font-semibold tracking-wide
                   shadow-lg hover:shadow-xl shadow-purple-600/20 dark:shadow-purple-600/10
                   transition-all duration-200 transform hover:scale-[1.01]
                   disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
          disabled={isLoading}
        >
          {isLoading ? (
            <span className="flex items-center justify-center gap-3">
              <svg className="animate-spin h-5 w-5 text-white/80" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                  fill="none"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              {t('verifying')}
            </span>
          ) : (
            t('verify')
          )}
        </button>
      </form>

      {/* Resend area — disabled with a live countdown while the cooldown is active */}
      <div className="mt-5 sm:mt-6 text-center">
        {cooldownActive ? (
          <p
            className="inline-flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400"
            aria-live="polite"
          >
            <FiClock size={16} className="shrink-0" />
            {t('resendIn', { seconds: cooldown })}
          </p>
        ) : (
          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="inline-flex items-center gap-2 text-sm text-purple-600 dark:text-purple-400 font-medium hover:underline transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline"
          >
            <FiRefreshCw size={16} className={resending ? 'animate-spin' : ''} />
            {resending ? t('resending') : t('resendCode')}
          </button>
        )}
      </div>
    </div>
  );
};

export default React.memo(OtpForm);
