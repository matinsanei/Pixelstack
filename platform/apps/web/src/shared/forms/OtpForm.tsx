import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { FiShield } from 'react-icons/fi';
import { useAuth } from '@/core/providers/AuthContext';
import api from '@/services/api';
import toast from 'react-hot-toast';
import FingerprintJS from '@fingerprintjs/fingerprintjs';

interface OtpFormProps {
  identifier: string;
}

interface VerifyResponse {
  nextStep: 'complete-profile' | 'authenticated';
  token?: string;
  accessToken?: string;
}

const OtpForm: React.FC<OtpFormProps> = ({ identifier }) => {
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const router = useRouter();

  const handleChange = useCallback(
    (index: number, value: string) => {
      if (!/^\d*$/.test(value)) return;

      const newCode = [...code];
      newCode[index] = value.slice(0, 1);
      setCode(newCode);

      if (value && index < 5) {
        inputRefs.current[index + 1]?.focus();
      }
    },
    [code]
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

  const handleSubmitManually = useCallback(async () => {
    const codeString = code.join('');
    if (codeString.length !== 6) {
      toast.error('Code must be 6 digits.');
      return;
    }

    setIsLoading(true);
    try {
      const fp = await FingerprintJS.load();
      const result = await fp.get();
      const deviceId = result.visitorId;

      const response = await api.post<VerifyResponse>('/api/auth/phone/magic-code/verify', {
        phone: identifier,
        code: codeString,
        deviceId,
      });

      const { nextStep, token, accessToken } = response.data;

      if (nextStep === 'complete-profile' && token) {
        router.push(`/complete-profile?token=${token}`);
      } else if (accessToken) {
        await login(accessToken);
        toast.success('Successfully signed in!');
        router.replace('/dashboard');
      } else {
        toast.error('Invalid server response.');
      }
    } catch {
      toast.error('Invalid verification code.');
    } finally {
      setIsLoading(false);
    }
  }, [code, identifier, login, router]);

  return (
    <div className="w-full max-w-md mx-auto">
      {/* Header Section */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-zinc-800/50 dark:bg-zinc-900/60 rounded-full mb-4 border border-zinc-700 dark:border-zinc-800">
          <FiShield size={32} className="text-zinc-400 dark:text-zinc-500" />
        </div>
        <h2 className="text-2xl font-bold text-gray-200 dark:text-gray-100 mb-2 tracking-tight">
          Enter verification code
        </h2>
        <p className="text-zinc-500 dark:text-zinc-600 text-sm">
          We sent a 6-digit code to{' '}
          <span className="font-medium text-gray-300 dark:text-gray-300">{identifier}</span>
        </p>
      </div>

      {/* Form Section */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmitManually();
        }}
        className="space-y-8"
      >
        {/* OTP Inputs - Monochrome Dark */}
        <div className="flex justify-center gap-3">
          {code.map((digit, index) => (
            <input
              key={index}
              ref={(el) => { inputRefs.current[index] = el; }}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={handlePaste}
              className="w-12 h-14 sm:w-14 sm:h-16
                       bg-zinc-900/60 dark:bg-zinc-950/80
                       border border-zinc-700 dark:border-zinc-800
                       text-gray-200 dark:text-gray-100 text-center text-2xl font-bold
                       rounded-xl
                       focus:outline-none focus:ring-1 focus:ring-purple-500 focus:border-purple-500
                       transition-all duration-200
                       shadow-sm dark:shadow-none
                       placeholder-zinc-600 dark:placeholder-zinc-700"
              autoFocus={index === 0}
              disabled={isLoading}
              aria-label={`Digit ${index + 1}`}
            />
          ))}
        </div>

        {/* Submit Button - Solid Purple */}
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
              Verifying...
            </span>
          ) : (
            'Verify & Continue'
          )}
        </button>

        {/* Back to login link (optional) */}
        <div className="text-center">
          <button
            type="button"
            onClick={() => router.back()}
            className="text-zinc-500 dark:text-zinc-600 hover:text-purple-400 dark:hover:text-purple-400 text-sm font-medium transition-colors"
          >
            ← Back to login
          </button>
        </div>
      </form>
    </div>
  );
};

export default React.memo(OtpForm);