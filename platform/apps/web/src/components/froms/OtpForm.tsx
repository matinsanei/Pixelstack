import React, { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { FiShield } from 'react-icons/fi';
import { useAuth } from '@/contexts/AuthContext';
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
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const router = useRouter();

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (code.length !== 6) {
        return toast.error('Code must be 6 digits.');
      }
      
      setIsLoading(true);
      try {
        const fp = await FingerprintJS.load();
        const result = await fp.get();
        const deviceId = result.visitorId;
        
        const response = await api.post<VerifyResponse>('/api/auth/phone/magic-code/verify', {
          phone: identifier,
          code,
          deviceId,
        });

        const { nextStep, token, accessToken } = response.data;
        
        if (nextStep === 'complete-profile' && token) {
          router.push(`/complete-profile?token=${token}`);
        } else if (accessToken) {
          await login(accessToken);
          toast.success('Successfully signed in!');
          router.push('/dashboard');
        } else {
          toast.error('Invalid server response.');
        }
      } catch {
        toast.error('Invalid verification code.');
      } finally {
        setIsLoading(false);
      }
    },
    [code, identifier, login, router]
  );

  return (
    <div>
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full mb-4">
          <FiShield size={32} className="text-blue-600 dark:text-blue-400" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Enter verification code</h2>
        <p className="text-gray-600 dark:text-gray-400">
          We sent a 6-digit code to <span className="font-semibold text-gray-900 dark:text-white">{identifier}</span>
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="otp-code" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Verification Code
          </label>
          <input
            id="otp-code"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder="000000"
            maxLength={6}
            className="w-full px-4 py-3 rounded-xl bg-white dark:bg-gray-800
                     border border-gray-300 dark:border-gray-700
                     text-gray-900 dark:text-white text-center text-2xl tracking-widest
                     focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                     transition-all"
            required
            autoFocus
            aria-label="6-digit verification code"
          />
        </div>

        <button
          type="submit"
          className="w-full rounded-xl py-3 px-4 bg-blue-600 hover:bg-blue-700
                   text-white font-semibold shadow-lg hover:shadow-xl
                   transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          disabled={isLoading}
        >
          {isLoading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Verifying...
            </span>
          ) : (
            'Verify & Continue'
          )}
        </button>
      </form>
    </div>
  );
};

export default React.memo(OtpForm);