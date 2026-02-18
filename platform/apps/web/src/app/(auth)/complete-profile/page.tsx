// app/auth/complete-profile/page.tsx
"use client";

import React, { useState, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion, Variants } from 'framer-motion';
import { FiArrowLeft, FiUser } from 'react-icons/fi';
import FingerprintJS from '@fingerprintjs/fingerprintjs';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import api from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';

// تایپ برای خطاها
interface ApiError {
  response?: {
    data?: {
      message?: string;
    };
  };
  message: string;
}

// Animation Variants
const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.15, ease: 'easeOut' } },
};

const formMotionProps = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  transition: { type: "tween" as const, duration: 0.15, ease: "easeOut" as const }
};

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
    <main
      className="w-screen h-screen flex flex-col md:flex-row overflow-hidden"
      style={{ fontFamily: "'Estedad', sans-serif" }}
      aria-label="صفحه تکمیل پروفایل"
    >
      {/* Left Section - Hero Image (Desktop) */}
      <section className="hidden md:flex flex-col justify-start items-center w-1/2 relative overflow-hidden bg-gradient-to-br from-blue-900/90 to-purple-900/90 shadow-inner">
        <picture>
          <source srcSet="/img/hero-new-bg.avif" type="image/avif" />
          <source srcSet="/img/hero-new-bg.webp" type="image/webp" />
          <img
            src="/img/hero-new-bg.jpg"
            alt="پس‌زمینه صفحه تکمیل پروفایل"
            className="absolute inset-0 w-full h-full object-cover opacity-50"
            width="1280"
            height="720"
            loading="lazy"
          />
        </picture>
        <div className="relative z-10 flex flex-col items-center w-full px-4 pt-12">
          <motion.div
            className="bg-white/10 backdrop-blur-md rounded-full p-6 mb-4"
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          >
            <FiUser className="w-16 h-16 text-white" />
          </motion.div>
          <motion.h2 
            className="font-extrabold text-3xl sm:text-4xl text-white text-shadow-lg mb-3"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut', delay: 0.2 }}
          >
            تکمیل اطلاعات
          </motion.h2>
          <motion.p 
            className="text-blue-100 text-base max-w-md text-center leading-relaxed"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut', delay: 0.3 }}
          >
            شما یک قدم تا ورود به پلتفرم فاصله دارید. فقط یک نام کاربری منحصر به فرد انتخاب کنید.
          </motion.p>
        </div>
      </section>

      {/* Right Section - Form */}
      <motion.section
        className="flex flex-col items-center justify-center w-full md:w-1/2 min-h-screen p-4 sm:p-6 bg-gradient-to-br from-blue-50/50 to-purple-50/50 dark:from-gray-900 dark:to-blue-900/50"
        initial="hidden"
        animate="visible"
        variants={containerVariants}
      >
        {/* Mobile Header */}
        <header className="fixed top-0 left-0 right-0 h-12 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-center text-base font-bold flex items-center justify-center md:hidden z-40 shadow-lg">
          <FiUser className="ml-2" />
          تکمیل پروفایل
        </header>

        {/* Form Container */}
        <motion.div
          className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg rounded-2xl p-6 sm:p-8 shadow-2xl border border-gray-200/50 dark:border-gray-700/50 max-h-[85vh] overflow-y-auto w-full max-w-[90vw] sm:max-w-md relative"
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
        >
          {/* Back Button */}
          <Link
            href="/"
            className="absolute top-4 left-4 flex items-center gap-1 text-gray-700 dark:text-gray-300 hover:text-blue-700 dark:hover:text-blue-500 text-sm font-bold z-30 transition-colors"
            style={{ direction: 'ltr' }}
            aria-label="بازگشت به سایت"
          >
            <FiArrowLeft size={20} />
            <span>بازگشت</span>
          </Link>

          {/* Form Content */}
          <motion.div {...formMotionProps} className="mt-8 md:mt-0">
            <div className="text-center mb-6">
              <div className="inline-block bg-gradient-to-br from-blue-500 to-purple-600 rounded-full p-4 mb-4">
                <FiUser className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
                فقط یک قدم دیگر!
              </h2>
              <p className="text-gray-600 dark:text-gray-300 mt-2 text-sm sm:text-base">
                یک نام کاربری منحصر به فرد برای خود انتخاب کنید
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <motion.input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="نام کاربری (انگلیسی و بدون فاصله)"
                className={clsx(
                  'w-full px-4 py-3 rounded-xl',
                  'bg-white/70 dark:bg-gray-800/70 backdrop-blur-sm',
                  'border-2 border-gray-200 dark:border-gray-700 focus:border-blue-500 shadow-sm',
                  'text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500',
                  'focus:outline-none focus:ring-2 focus:ring-blue-300 dark:focus:ring-blue-600',
                  'transition-all duration-200'
                )}
                whileFocus={{ scale: 1.02 }}
                required
                autoFocus
                dir="ltr"
                aria-label="نام کاربری"
              />

              <motion.button
                type="submit"
                className={clsx(
                  'w-full rounded-xl py-3 px-4',
                  'bg-gradient-to-r from-blue-600 to-purple-600 text-white font-medium',
                  'shadow-lg hover:shadow-xl',
                  'transition-all duration-200',
                  isLoading && 'opacity-70 cursor-not-allowed'
                )}
                disabled={isLoading}
                whileHover={{ scale: 1.02, y: -2 }}
                whileTap={{ scale: 0.98 }}
                aria-label="تکمیل ثبت‌نام"
              >
                {isLoading ? (
                  <span className="flex items-center justify-center">
                    <svg className="animate-spin h-5 w-5 ml-2" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    در حال پردازش...
                  </span>
                ) : (
                  'تکمیل ثبت‌نام و ورود به پلتفرم'
                )}
              </motion.button>
            </form>

            <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
              <p className="text-xs text-gray-600 dark:text-gray-400 text-center">
                💡 نام کاربری باید فقط شامل حروف انگلیسی، اعداد و _ باشد
              </p>
            </div>
          </motion.div>
        </motion.div>

        {/* Footer */}
        <footer className="mt-6 text-center text-gray-600 dark:text-gray-400 text-xs">
          Copyright © {new Date().getFullYear()} Ghaem Plastic
        </footer>
      </motion.section>
    </main>
  );
};

const CompleteProfilePage: React.FC = () => {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-purple-50 dark:from-gray-900 dark:to-blue-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">در حال بارگذاری...</p>
        </div>
      </div>
    }>
      <CompleteProfileFormContent />
    </Suspense>
  );
};

export default CompleteProfilePage;