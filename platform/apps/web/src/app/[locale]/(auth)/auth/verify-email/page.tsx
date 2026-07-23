'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';

const API_URL =
  typeof window !== 'undefined'
    ? process.env.NEXT_PUBLIC_API_URL || 'http://api.pixelstack.cloud'
    : process.env.API_BASE_URL || 'http://custom-api:3000';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const token = searchParams.get('token');
    if (!token) {
      setStatus('error');
      setMessage('No verification token provided.');
      return;
    }

    const verify = async () => {
      try {
        const res = await fetch(`${API_URL}/api/auth/verify-email`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        });

        const data = await res.json();

        if (res.ok && data.success) {
          setStatus('success');
          setMessage(data.message || 'Email verified successfully!');
          setTimeout(() => router.push('/auth/login?verified=1'), 3000);
        } else {
          setStatus('error');
          setMessage(data.message || 'Verification failed.');
        }
      } catch {
        setStatus('error');
        setMessage('Network error. Please try again.');
      }
    };

    verify();
  }, [searchParams, router]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#101015]">
      <div className="w-full max-w-sm p-8 rounded-2xl bg-[#141419] border border-white/10 text-center">
        {status === 'loading' && (
          <>
            <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <h1 className="text-xl font-bold text-white mb-2">Verifying your email...</h1>
            <p className="text-sm text-gray-400">Please wait.</p>
          </>
        )}
        {status === 'success' && (
          <>
            <div className="text-5xl mb-4">&#10003;</div>
            <h1 className="text-xl font-bold text-green-400 mb-2">Verified!</h1>
            <p className="text-sm text-gray-400 mb-4">{message}</p>
            <p className="text-xs text-gray-500">Redirecting to login...</p>
          </>
        )}
        {status === 'error' && (
          <>
            <div className="text-5xl mb-4">&#10007;</div>
            <h1 className="text-xl font-bold text-red-400 mb-2">Verification Failed</h1>
            <p className="text-sm text-gray-400 mb-4">{message}</p>
            <Link
              href="/auth/login"
              className="inline-block bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold py-2 px-6 rounded-xl transition-colors"
            >
              Go to Login
            </Link>
          </>
        )}
      </div>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#101015]">
          <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
