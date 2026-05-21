"use client";

import React, { useState, useCallback, memo } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { FiCheckCircle, FiArrowLeft } from 'react-icons/fi';
import { FcGoogle } from 'react-icons/fc';
import api from '@/services/api';
import toast from 'react-hot-toast';

type AuthStep = 'input' | 'submitted_email' | 'awaiting_otp';
type ApiError = { response?: { data?: { message?: string } } };

// ---------- Memoised stateless components ----------

const SkeletonForm = memo(() => (
  <div className="space-y-6 animate-pulse w-full">
    <div className="h-12 bg-[#18181f] rounded-xl w-full"></div>
    <div className="h-12 bg-[#18181f] rounded-xl w-full"></div>
  </div>
));
SkeletonForm.displayName = 'SkeletonForm';

const OtpForm = dynamic(() => import('@/shared/forms/OtpForm'), {
  loading: () => <SkeletonForm />,
});

const GoogleLoginButton = memo(() => (
  <button
    type="button"
    onClick={() =>
      (window.location.href = `${process.env.NEXT_PUBLIC_API_URL}/api/auth/google`)
    }
    className="w-full flex items-center justify-center gap-3 bg-[#18181f] rounded-xl py-3 px-4
             text-gray-100 font-medium border border-white/10
             hover:bg-white/5 transition-colors"
  >
    <FcGoogle size={22} />
    <span className="text-sm sm:text-base">Continue with Google</span>
  </button>
));
GoogleLoginButton.displayName = 'GoogleLoginButton';

// ---------- Main page component (memoised) ----------

const UnifiedAuthPage: React.FC = () => {
  const [identifier, setIdentifier] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [step, setStep] = useState<AuthStep>('input');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!identifier) {
        return toast.error('Please enter your email or phone number.');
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
        toast.error(err.response?.data?.message || 'An error occurred. Please try again.');
      } finally {
        setIsLoading(false);
      }
    },
    [identifier, rememberMe]
  );

  const renderContent = () => {
    switch (step) {
      case 'submitted_email':
        return (
          <div className="text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-green-900/30 rounded-full mb-6">
              <FiCheckCircle size={32} className="text-green-400" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-2 sm:mb-3">
              Check your inbox
            </h2>
            <p className="text-sm sm:text-base text-gray-400 mb-4 sm:mb-6">
              We sent a verification link to{' '}
              <span className="font-semibold text-white">{identifier}</span>
            </p>
            <button
              onClick={() => setStep('input')}
              className="text-sm text-purple-400 hover:underline font-medium"
            >
              Back to login
            </button>
          </div>
        );

      case 'awaiting_otp':
        return (
          <div>
            <OtpForm identifier={identifier} />
            <button
              onClick={() => setStep('input')}
              className="mt-4 sm:mt-6 text-sm text-purple-400 hover:underline font-medium"
            >
              Back to login
            </button>
          </div>
        );

      case 'input':
      default:
        return (
          <div>
            <div className="text-center mb-6 sm:mb-8">
              <h2 className="text-2xl sm:text-3xl font-bold text-white mb-1 sm:mb-2">
                Welcome back
              </h2>
              <p className="text-sm sm:text-base text-gray-400">
                Sign in to your account to continue
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
              <div>
                <label
                  htmlFor="identifier"
                  className="block text-sm font-medium text-gray-300 mb-1.5 sm:mb-2"
                >
                  Email or Phone
                </label>
                <input
                  id="identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter your email or phone"
                  className="w-full px-4 py-2.5 sm:py-3 rounded-xl bg-[#18181f]
                           border border-white/10
                           text-gray-100 placeholder-gray-500
                           focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent
                           transition-all text-sm sm:text-base"
                  required
                  autoFocus
                />
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="remember"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-white/10 rounded bg-transparent"
                />
                <label htmlFor="remember" className="ml-2 block text-sm text-gray-300">
                  Remember me
                </label>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl py-2.5 sm:py-3 px-4 bg-purple-600 hover:bg-purple-700
                         text-white font-semibold shadow-[0_0_25px_rgba(168,85,247,0.35)] hover:shadow-[0_0_35px_rgba(168,85,247,0.45)]
                         transition-all disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
                disabled={isLoading}
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Sending...
                  </span>
                ) : (
                  'Continue'
                )}
              </button>
            </form>

            <div className="my-6 flex items-center">
              <div className="flex-1 border-t border-white/10"></div>
              <span className="px-4 text-sm text-gray-400">or</span>
              <div className="flex-1 border-t border-white/10"></div>
            </div>

            <GoogleLoginButton />

            <div className="mt-5 sm:mt-6 text-center">
              <Link
                href="/auth/login"
                className="text-sm text-purple-400 hover:underline font-medium"
              >
                Sign in with password
              </Link>
            </div>
          </div>
        );
    }
  };

  return (
    <main className="min-h-screen flex" dir="ltr">
      {/* Left decorative panel – visible only on desktop, unchanged */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-[#0c0c0e]">
        <Image
          src="/auth-bg.jpg"
          alt="Authentication background"
          fill
          className="object-cover opacity-80"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-br from-purple-500/20 to-purple-700/20" />

        <div className="relative z-10 flex flex-col justify-between p-12 text-gray-200">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-gray-300 hover:text-purple-300 transition-colors"
            >
              <FiArrowLeft size={20} />
              <span className="font-semibold">Back to home</span>
            </Link>
          </div>

          <div className="max-w-md">
            <h1 className="text-5xl font-bold mb-6 leading-tight text-white">
              Welcome to PixelStack
            </h1>
            <p className="text-xl text-gray-300 leading-relaxed">
              Your enterprise e-commerce platform for modern businesses
            </p>

            <div className="mt-12 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white/10 backdrop-blur-sm rounded-xl flex items-center justify-center">
                  <FiCheckCircle size={24} />
                </div>
                <div>
                  <div className="font-semibold text-white">Secure Authentication</div>
                  <div className="text-sm text-gray-300">Enterprise-grade security</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white/10 backdrop-blur-sm rounded-xl flex items-center justify-center">
                  <FiCheckCircle size={24} />
                </div>
                <div>
                  <div className="font-semibold text-white">Fast & Reliable</div>
                  <div className="text-sm text-gray-300">Built for performance</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white/10 backdrop-blur-sm rounded-xl flex items-center justify-center">
                  <FiCheckCircle size={24} />
                </div>
                <div>
                  <div className="font-semibold text-white">24/7 Support</div>
                  <div className="text-sm text-gray-300">We&apos;re here to help</div>
                </div>
              </div>
            </div>
          </div>

          <div className="text-sm text-gray-500">
            © {new Date().getFullYear()} PixelStack. All rights reserved.
          </div>
        </div>
      </div>

      {/* Right side – form, now fully responsive */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-8 bg-[#101015]">
        <div className="w-full max-w-md">
          {/* Mobile header */}
          <div className="lg:hidden mb-6 sm:mb-8 text-center">
            <h1 className="text-3xl font-bold text-white">PixelStack</h1>
            <p className="text-gray-400 mt-2 text-sm">Enterprise E-Commerce</p>
          </div>

          {/* Card – responsive padding */}
          <div className="bg-[#141419] rounded-2xl shadow-[0_0_35px_rgba(0,0,0,0.35)] p-5 sm:p-8 border border-white/10">
            {renderContent()}
          </div>

          {/* Footer links */}
          <div className="mt-6 sm:mt-8 text-center text-sm text-gray-500">
            <p className="text-sm">
              Don&apos;t have an account?{' '}
              <Link href="/auth/register" className="text-purple-400 hover:underline font-medium">
                Sign up
              </Link>
            </p>
            <div className="mt-3 sm:mt-4 flex items-center justify-center gap-4 sm:gap-6">
              <Link href="/privacy" className="hover:text-white transition-colors text-xs sm:text-sm">
                Privacy
              </Link>
              <Link href="/terms" className="hover:text-white transition-colors text-xs sm:text-sm">
                Terms
              </Link>
              <Link href="/help" className="hover:text-white transition-colors text-xs sm:text-sm">
                Help
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};

export default memo(UnifiedAuthPage);