// src/pages/auth/forms/OtpForm.tsx

import React, { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation'; // ✅ استفاده از useRouter از next/navigation
import { FiPhone } from 'react-icons/fi';
import Button from '@/components/ui/Button'; // ✅ استفاده از مسیر کوتاه
import { useAuth } from '@/contexts/AuthContext'; // ✅ استفاده از مسیر کوتاه
import api from '@/services/api';
import { toast } from 'sonner';
import FingerprintJS from '@fingerprintjs/fingerprintjs';

// --- تعریف انواع (Types) برای TypeScript ---

interface OtpFormProps {
  identifier: string; // شماره تلفن یا ایمیل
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
        return toast.error('کد باید ۶ رقمی باشد.');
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
          toast.success('ورود موفقیت‌آمیز!');
          router.push('/dashboard');
        } else {
          toast.error('پاسخ سرور نامعتبر است.');
        }
      } catch {
        toast.error('کد وارد شده صحیح نیست.');
      } finally {
        setIsLoading(false);
      }
    },
    [code, identifier, login, router]
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-6" aria-labelledby="otp-heading">
      <div className="mb-4 text-center">
        <FiPhone size={32} className="text-blue-600 mb-2 mx-auto" aria-hidden="true" />
        <h3 id="otp-heading" className="text-xl font-bold text-blue-800">کد تایید را وارد کنید</h3>
        <p className="text-center text-sm text-gray-500 mt-2">
          کد ۶ رقمی ارسال شده به <span dir="ltr">{identifier}</span> را وارد کنید.
        </p>
      </div>
      <input
        type="text"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="------"
        maxLength={6}
        className="input input-bordered w-full max-w-[90vw] sm:max-w-[360px] text-center tracking-[1em] border-gray-300 rounded-lg bg-gray-50 py-2 px-3 focus:outline-none focus:ring-2 focus:ring-blue-600"
        required
        aria-label="کد تأیید ۶ رقمی"
      />
      <Button
        type="submit"
        variant="primary"
        size="lg"
        fullWidth
        loading={isLoading}
        className="font-semibold text-base h-10 bg-blue-600 text-white hover:bg-blue-700 transition-colors"
        aria-label="تأیید و ادامه"
      >
        {isLoading ? 'در حال بررسی...' : 'تأیید و ادامه'}
      </Button>
      <div className="text-center">
        <button
          type="button"
          className="text-gray-700 hover:text-gray-800 text-sm font-medium"
          onClick={() => router.back()} // ✅ استفاده از router.back()
          aria-label="بازگشت به فرم قبلی"
        >
          بازگشت
        </button>
      </div>
    </form>
  );
};

export default React.memo(OtpForm);