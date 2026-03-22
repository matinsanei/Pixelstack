// app/auth/confirm-account/AccountConfirmPage.tsx
"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

/**
 * PixelStack Platform
 * Account Email Confirmation Page
 *
 * This component handles the email verification flow after a user clicks
 * the confirmation link. It provides a progressive UI with a typewriter
 * status indicator, animated progress feedback, and success/error handling.
 *
 * Developed by PixelStack Engineering.
 */

const typewriterSteps = [
  { text: "Verifying account...", delay: 900 },
  { text: "Applying security checks...", delay: 1200 },
  { text: "Verification complete.", delay: 700 },
];

const AccountConfirmPage = () => {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const email = searchParams.get("email");
  const router = useRouter();

  const [typewriter, setTypewriter] = useState("");
  const [typeStep, setTypeStep] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [showConfetti, setShowConfetti] = useState(false);
  const [showCheck, setShowCheck] = useState(false);
  const [showEmail, setShowEmail] = useState(false);

  /**
   * Typewriter animation for progressive verification messages
   */
  useEffect(() => {
    if (typeStep < typewriterSteps.length) {
      setTypewriter("");
      let i = 0;
      const { text, delay } = typewriterSteps[typeStep];

      const interval = setInterval(() => {
        setTypewriter((prev) => text.slice(0, prev.length + 1));
        i++;

        if (i >= text.length) {
          clearInterval(interval);
          setTimeout(() => setTypeStep((s) => s + 1), delay);
        }
      }, 40);

      return () => clearInterval(interval);
    }
  }, [typeStep]);

  /**
   * Progress bar animation based on verification stage
   */
  useEffect(() => {
    if (typeStep < typewriterSteps.length) {
      setProgress((typeStep + 1) * (100 / typewriterSteps.length));
    } else {
      setProgress(100);
    }
  }, [typeStep]);

  /**
   * Account confirmation request
   */
  useEffect(() => {
    if (typeStep !== typewriterSteps.length) return;

    const handleConfirmation = async () => {
      if (!token || !email) {
        setError(
          "Invalid confirmation data. Please verify the link you received."
        );
        setShowModal(true);
        return;
      }

      try {
        const response = await fetch("/api/auth/confirm-account", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, email }),
          credentials: "include",
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || "Account verification failed.");
        }

        const data = await response.json();

        if (data.user?.isActive) {
          setIsSuccess(true);
          setShowModal(true);

          setTimeout(() => setShowCheck(true), 300);
          setTimeout(() => setShowConfetti(true), 700);
          setTimeout(() => setShowEmail(true), 1200);

          setTimeout(() => {
            setShowModal(false);
            router.push("/auth");
          }, 4000);
        } else {
          throw new Error(
            data.errors?.[0]?.message ||
              "Invalid or expired verification link."
          );
        }
      } catch (err: unknown) {
        setError(`Verification error: ${(err as Error).message}`);
        setShowModal(true);
      }
    };

    handleConfirmation();
  }, [typeStep, token, email, router]);

  /**
   * UI — glassmorphism verification card
   */
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-blue-50 to-emerald-100 relative overflow-hidden">
      <div className="w-full max-w-md mx-auto p-6 rounded-2xl shadow-2xl bg-white/80 backdrop-blur-md border border-blue-100">
        <div className="flex flex-col items-center gap-2 mb-6">
          <span className="text-2xl font-bold text-blue-700 tracking-tight">
            Account Verification
          </span>

          <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden mt-2 mb-2">
            <div
              className="h-full bg-gradient-to-r from-blue-400 to-emerald-400 transition-all duration-700"
              style={{ width: `${progress}%` }}
            />
          </div>

          <span className="text-base text-gray-600 font-mono animate-pulse">
            {typewriter}
          </span>
        </div>

        {showModal && (
          <div className="w-full flex flex-col items-center justify-center">
            {showConfetti && <ConfettiEffect />}

            {showCheck && (
              <div className="flex items-center justify-center mb-2">
                <svg
                  className="w-16 h-16 text-green-400 animate-bounce"
                  viewBox="0 0 52 52"
                >
                  <circle
                    cx="26"
                    cy="26"
                    r="25"
                    fill="none"
                    stroke="#22c55e"
                    strokeWidth="3"
                  />
                  <path
                    fill="none"
                    stroke="#22c55e"
                    strokeWidth="4"
                    d="M14 27l7 7 16-16"
                  />
                </svg>
              </div>
            )}

            <div className="w-full text-center">
              {isSuccess ? (
                <>
                  <h2 className="text-xl font-bold text-green-700 mb-2">
                    Email verified successfully.
                  </h2>

                  <p className="text-gray-700 mb-3">
                    Your account is now active and ready to use.
                  </p>

                  {showEmail && (
                    <div className="flex flex-col items-center gap-1 mb-2 animate-fade-in">
                      <span className="font-mono text-blue-700 text-sm bg-blue-50 px-2 py-1 rounded-lg">
                        {email}
                      </span>
                      <span className="text-xs text-green-600">
                        Email confirmation completed
                      </span>
                    </div>
                  )}

                  <div className="flex flex-row gap-3 mt-4 justify-center">
                    <Link
                      href="/auth"
                      className="px-4 py-2 rounded-lg bg-emerald-500 text-white font-bold shadow hover:bg-emerald-600 transition"
                    >
                      Sign in
                    </Link>

                    <Link
                      href="/dashboard"
                      className="px-4 py-2 rounded-lg bg-blue-500 text-white font-bold shadow hover:bg-blue-600 transition"
                    >
                      Go to dashboard
                    </Link>
                  </div>

                  <div className="flex items-center gap-2 mt-4 text-xs text-gray-500">
                    <span>🔐</span>
                    <span>Account security verification completed.</span>
                  </div>
                </>
              ) : (
                <h2 className="text-lg font-bold text-red-600 mb-2">
                  ❌ {error}
                </h2>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Confetti animation component
 * Memoized to avoid unnecessary re-renders
 */
const ConfettiEffect = React.memo(function ConfettiEffect() {
  const confettiArray = useMemo(() => Array.from({ length: 24 }), []);

  return (
    <div className="confetti-wrapper">
      {confettiArray.map((_, i) => (
        <div key={i} className={`confetti confetti-${i % 8}`} />
      ))}
    </div>
  );
});

// Memoized AIAvatar to avoid unnecessary re-renders
const AIAvatar = React.memo(function AIAvatar() {
  return (
    <div className="ai-avatar-row fade-in">
      <div className="ai-avatar">
        <svg width="56" height="56" viewBox="0 0 56 56">
          <circle cx="28" cy="28" r="26" fill="#0ff2" stroke="#0ff8" strokeWidth="2" />
          <ellipse cx="28" cy="32" rx="16" ry="12" fill="#fff8" />
          <ellipse cx="28" cy="24" rx="12" ry="10" fill="#0ff8" />
          <ellipse cx="24" cy="24" rx="2" ry="3" fill="#fff" />
          <ellipse cx="32" cy="24" rx="2" ry="3" fill="#fff" />
          <ellipse cx="28" cy="30" rx="5" ry="2" fill="#fff" />
        </svg>
      </div>
      <div className="ai-avatar-bubble">Great! I’ll remember that email 😎</div>
    </div>
  );
});

// Memoize the page to prevent unnecessary re-renders when parent components update
export default React.memo(AccountConfirmPage);