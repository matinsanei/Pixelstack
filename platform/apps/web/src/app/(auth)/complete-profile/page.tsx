// app/auth/complete-profile/CompleteProfileForm.tsx
"use client";

import React, { useState, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { motion, Variants } from 'framer-motion';
import FingerprintJS from '@fingerprintjs/fingerprintjs';
import { toast } from 'sonner';
import clsx from 'clsx';
import api from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import Button from '@/components/ui/Button';

// تایپ‌دهی صحیح variants
const inputVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } },
  focus: { scale: 1.02, borderColor: '#3B82F6', transition: { duration: 0.2 } },
};

const buttonVariants: Variants = {
  hover: { scale: 1.05, boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)', transition: { duration: 0.3 } },
  tap: { scale: 0.95 },
};

// تایپ برای خطاها
interface ApiError {
  response?: {
    data?: {
      message?: string;
    };
  };
  message: string;
}

const CompleteProfileFormContent: React.FC = () => {
  const [username, setUsername] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const searchParams = useSearchParams();
  const router = useRouter();
  const { login } = useAuth();

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      toast.error('نام کاربری نمی‌تواند خالی باشد.');
      return;
    }

    setIsLoading(true);
    try {
      const token = searchParams.get('token');
      if (!token) {
        throw new Error('توکن تکمیل پروفایل یافت نشد.');
      }

      const fp = await FingerprintJS.load();
      const result = await fp.get();
      const deviceId = result.visitorId;

      const response = await api.post(
        '/auth/complete-profile',
        { username },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'x-device-id': deviceId,
          },
        }
      );

      await login(response.data.accessToken);
      toast.success('ثبت‌نام شما با موفقیت تکمیل شد!');
      router.push('/dashboard');
    } catch (error: unknown) {
      const err = error as ApiError;
      toast.error(err.response?.data?.message || 'خطا در تکمیل پروفایل.');
      console.error('Complete profile error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [username, searchParams, router, login]);

  return (
    <div className="relative z-10">
      <motion.h3
        className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white text-center text-shadow-sm"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
      >
        فقط یک قدم دیگر باقیست!
      </motion.h3>
      <motion.p
        className="text-center text-sm sm:text-base text-gray-600 dark:text-gray-300 mt-3"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
      >
        یک نام کاربری برای خود انتخاب کنید.
      </motion.p>
      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <motion.input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="نام کاربری (انگلیسی و بدون فاصله)"
          className={clsx(
            'w-full px-4 py-3 rounded-xl bg-white/80 dark:bg-gray-800/80',
            'border-2 border-transparent focus:border-blue-500',
            'text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500',
            'backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-blue-300 dark:focus:ring-blue-600',
            'transition-all duration-300'
          )}
          variants={inputVariants}
          initial="hidden"
          animate="visible"
          whileFocus="focus"
          required
        />
        <motion.div
          variants={buttonVariants}
          whileHover="hover"
          whileTap="tap"
        >
          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={isLoading}
            className={clsx(
              'bg-transparent border-2 border-blue-600 text-white font-medium',
              'px-4 py-3 rounded-xl backdrop-blur-lg',
              'hover:bg-blue-600/20 transition-all duration-300'
            )}
          >
            {isLoading ? 'در حال ثبت...' : 'تکمیل ثبت‌نام و ورود'}
          </Button>
        </motion.div>
      </form>
    </div>
  );
};

const CompleteProfileForm: React.FC = () => {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    }>
      <CompleteProfileFormContent />
    </Suspense>
  );
};

export default CompleteProfileForm;