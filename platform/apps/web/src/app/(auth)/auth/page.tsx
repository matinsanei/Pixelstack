"use client";

import React, { useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { FiCheckCircle, FiArrowLeft } from 'react-icons/fi';
import { FcGoogle } from 'react-icons/fc';
import clsx from 'clsx';
import api from '@/services/api';
import toast from 'react-hot-toast';

// --- Type Definitions ---
type AuthStep = 'input' | 'submitted_email' | 'awaiting_otp';
type ApiError = { response?: { data?: { message?: string } } };

// --- Components ---
const SkeletonForm = () => (
  <div className="space-y-6 animate-pulse w-full">
    <div className="h-10 bg-gray-200 dark:bg-gray-700 rounded-xl w-full"></div>
    <div className="h-10 bg-gray-200 dark:bg-gray-700 rounded-xl w-full"></div>
  </div>
);

// Dynamic import without suspense for client components
const OtpForm = dynamic(() => import('@/components/froms/OtpForm'), {
  loading: () => <SkeletonForm />,
});

const GoogleLoginButton: React.FC = () => (
  <motion.button
    type="button"
    onClick={() => window.location.href = `${process.env.NEXT_PUBLIC_API_URL}/api/auth/google`}
    className={clsx(
      'mt-4 w-full max-w-[90vw] sm:max-w-[360px] flex items-center justify-center gap-2',
      'bg-white/70 dark:bg-gray-800/70 backdrop-blur-sm rounded-xl py-2.5 px-4',
      'text-gray-800 dark:text-white font-medium text-sm shadow-sm',
      'border-2 border-transparent hover:border-blue-500 hover:bg-blue-50/80 hover:shadow-md',
      'transition-all duration-200'
    )}
    aria-label="ورود با حساب گوگل"
    whileHover={{ scale: 1.04, y: -2 }}
    whileTap={{ scale: 0.97 }}
  >
    <FcGoogle size={20} />
    <span>ورود با گوگل</span>
  </motion.button>
);

// --- Animation Variants ---
const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.15, ease: 'easeOut' } },
};
const formMotionProps = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: { type: "tween" as const, duration: 0.15, ease: "easeOut" as const }
};

const checkVariants: Variants = {
  initial: { scale: 0.5, rotate: -180, opacity: 0 },
  animate: { scale: 1, rotate: 0, opacity: 1, transition: { duration: 0.5, ease: 'easeOut' } },
};

// --- Main Page Component ---
const UnifiedAuthPage: React.FC = () => {
  const [identifier, setIdentifier] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [step, setStep] = useState<AuthStep>('input');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!identifier) {
        return toast.error('لطفاً ایمیل یا شماره تلفن خود را وارد کنید.');
      }
      
      setIsLoading(true);
      try {
        await api.post('/api/auth/initiate', { identifier, rememberMe });
        const isEmail = identifier.includes('@');
        if (isEmail) {
          setStep('submitted_email');
        } else {
          setStep('awaiting_otp');
        }
      } catch (error) {
        const err = error as ApiError;
        toast.error(err.response?.data?.message || 'خطایی رخ داد. لطفاً دوباره تلاش کنید.');
      } finally {
        setIsLoading(false);
      }
    },
    [identifier, rememberMe]
  );

  const BackButton = useMemo(() => (
    <Link
      href="/"
      className="absolute top-4 left-4 flex items-center gap-1 text-gray-700 hover:text-blue-700 dark:hover:text-blue-500 text-sm font-bold z-30 transition-colors"
      style={{ direction: 'ltr' }}
      aria-label="بازگشت به سایت"
    >
      <FiArrowLeft size={20} />
      <span>بازگشت</span>
    </Link>
  ), []);

  const renderContent = () => {
    switch (step) {
      case 'submitted_email':
        return (
          <motion.div key="submitted_email" {...formMotionProps} className="text-center">
            <motion.div variants={checkVariants} initial="initial" animate="animate">
              <FiCheckCircle size={48} className="mx-auto text-green-500" />
            </motion.div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mt-4">صندوق ورودی خود را چک کنید</h2>
            <p className="mt-2 text-gray-600 dark:text-gray-300 text-sm">
              یک لینک برای ادامه فرآیند به <span className="font-bold" dir="ltr">{identifier}</span> ارسال شد.
            </p>
            <motion.button
              onClick={() => setStep('input')}
              className="mt-4 text-sm text-blue-600 hover:underline dark:text-blue-400"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              بازگشت به فرم ورود
            </motion.button>
          </motion.div>
        );
      case 'awaiting_otp':
        return (
          <motion.div key="awaiting_otp" {...formMotionProps}>
            <OtpForm identifier={identifier} />
            <motion.button
              onClick={() => setStep('input')}
              className="mt-4 text-sm text-blue-600 hover:underline dark:text-blue-400"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              بازگشت به فرم ورود
            </motion.button>
          </motion.div>
        );
      case 'input':
      default:
        return (
          <motion.div key="input" {...formMotionProps}>
            <h2 className="text-2xl font-bold text-center text-gray-900 dark:text-white">ورود یا ثبت‌نام</h2>
            <p className="text-center text-gray-500 dark:text-gray-300 mt-2 text-sm">
              برای ادامه، ایمیل یا شماره تلفن خود را وارد کنید.
            </p>
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <motion.input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="ایمیل یا شماره تلفن"
                className={clsx(
                  'w-full max-w-[90vw] sm:max-w-[360px] px-4 py-2.5 rounded-xl',
                  'bg-white/70 dark:bg-gray-800/70 backdrop-blur-sm',
                  'border-2 border-transparent focus:border-blue-500 shadow-sm',
                  'text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500',
                  'focus:outline-none focus:ring-2 focus:ring-blue-300 dark:focus:ring-blue-600',
                  'transition-all duration-200'
                )}
                whileFocus={{ scale: 1.02 }}
                required
                autoFocus
                aria-label="ایمیل یا شماره تلفن"
              />
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="remember"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  aria-label="مرا به خاطر بسپار"
                />
                <label htmlFor="remember" className="ml-2 block text-sm text-gray-900 dark:text-white">
                  مرا به خاطر بسپار
                </label>
              </div>
              <motion.button
                type="submit"
                className={clsx(
                  'w-full max-w-[90vw] sm:max-w-[360px] rounded-xl py-2.5 px-4',
                  'bg-blue-600/80 dark:bg-blue-700/80 backdrop-blur-sm text-white font-medium',
                  'border-2 border-transparent hover:border-blue-500 hover:bg-blue-700/90 hover:shadow-md',
                  'transition-all duration-200',
                  isLoading && 'opacity-70 cursor-not-allowed'
                )}
                disabled={isLoading}
                whileHover={{ scale: 1.04, y: -2 }}
                whileTap={{ scale: 0.97 }}
                aria-label="ادامه"
              >
                {isLoading ? (
                  <span className="flex items-center justify-center">
                    <svg className="animate-spin h-5 w-5 mr-2" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    در حال ارسال...
                  </span>
                ) : (
                  'ادامه'
                )}
              </motion.button>
            </form>
            <div className="my-6 text-xs text-gray-500 dark:text-gray-400 flex items-center">
              <span className="flex-grow bg-gray-200 h-px"></span>
              <span className="mx-4">یا</span>
              <span className="flex-grow bg-gray-200 h-px"></span>
            </div>
            <GoogleLoginButton />
            <div className="text-center mt-6">
              <Link href="/auth/password-login" className="text-sm text-blue-600 hover:underline dark:text-blue-400" aria-label="ورود با رمز عبور">
                ورود با رمز عبور
              </Link>
            </div>
          </motion.div>
        );
    }
  };

  return (
    <main
      className="w-screen h-screen flex flex-col md:flex-row overflow-hidden"
      style={{ fontFamily: "'Estedad', sans-serif" }}
      aria-label="صفحه ورود و ثبت‌نام قائم پلاست"
    >
      <section className="hidden md:flex flex-col justify-start items-center w-1/2 relative overflow-hidden bg-gray-900/80 shadow-inner">
        <picture>
          <source srcSet="/img/hero-new-bg.avif" type="image/avif" />
          <source srcSet="/img/hero-new-bg.webp" type="image/webp" />
          <img
            src="/img/hero-new-bg.jpg"
            alt="پس‌زمینه صفحه ورود"
            className="absolute inset-0 w-full h-full object-cover opacity-70"
            width="1280"
            height="720"
            loading="lazy"
          />
        </picture>
        <div className="relative z-10 flex flex-col items-center w-full px-4 pt-12">
          <motion.h2 
            className="font-extrabold text-2xl sm:text-3xl text-white text-shadow-sm mb-3"
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          >
            قائم پلاست
          </motion.h2>
          <motion.p 
            className="text-blue-100 text-sm max-w-xs text-center"
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut', delay: 0.2 }}
          >
            ورود سریع و امن به پلتفرم مشتریان
          </motion.p>
        </div>
      </section>

      <motion.section
        className="flex flex-col items-center justify-center w-full md:w-1/2 min-h-screen p-4 sm:p-6 bg-gradient-to-br from-blue-50/50 to-purple-50/50 dark:from-gray-900 dark:to-blue-900/50"
        initial="hidden"
        animate="visible"
        variants={containerVariants}
      >
        <header className="fixed top-0 left-0 right-0 h-12 bg-blue-600 text-white text-center text-base font-bold flex items-center justify-center md:hidden z-40">
          قائم پلاست
        </header>
        <motion.div
          className="bg-white/70 dark:bg-gray-800/70 backdrop-blur-md rounded-2xl p-6 shadow-xl border-2 border-transparent max-h-[85vh] overflow-y-auto w-full max-w-[90vw] sm:max-w-[360px]"
          style={{ willChange: 'height' }}
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
        >
          {BackButton}
          <AnimatePresence mode="wait">
            {renderContent()}
          </AnimatePresence>
        </motion.div>
        <footer className="fixed bottom-0 left-0 right-0 text-center text-gray-700 dark:text-gray-300 text-xs font-semibold bg-white/80 dark:bg-gray-900/80 py-2">
          Copyright © {new Date().getFullYear()} Ghaem Plastic
        </footer>
      </motion.section>
    </main>
  );
};

export default UnifiedAuthPage;