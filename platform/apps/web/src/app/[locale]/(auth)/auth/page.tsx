"use client";

import React, { useState, useCallback, memo } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { FiArrowLeft, FiArrowRight, FiAward, FiTruck, FiHeadphones, FiKey, FiMessageSquare, FiUsers, FiShield } from "react-icons/fi";
import api from "@/services/api";
import toast from "react-hot-toast";
import GoogleLoginButton from "@/shared/auth/GoogleLoginButton";
import Logo from "@/shared/layout/navbarcomponents/Logo";
import EmbroideryHoop from "@/shared/ui/EmbroideryHoop";
import { branding } from "@/config/branding";
import { useShop } from "@/core/providers/ShopContext";
import { useTranslations, useLocale } from "next-intl";
import { useCountdown } from "@/shared/hooks/useCountdown";
import { extractErrorPayload, hasCooldown } from "@/shared/auth/auth-error";
import { FiAlertCircle } from "react-icons/fi";

type AuthStep = "input" | "awaiting_otp";

const SkeletonForm = memo(() => (
  <div className="space-y-6 animate-pulse w-full">
    <div className="h-12 bg-gray-200 dark:bg-[#18181f] rounded-xl w-full"></div>
    <div className="h-12 bg-gray-200 dark:bg-[#18181f] rounded-xl w-full"></div>
  </div>
));
SkeletonForm.displayName = "SkeletonForm";

const OtpForm = dynamic(() => import("@/shared/forms/OtpForm"), {
  loading: () => <SkeletonForm />,
});

const UnifiedAuthPage: React.FC = () => {
  const t = useTranslations("auth.authPage");
  const locale = useLocale();
  // Per-shop auth policy: only the enabled methods are offered. `password`
  // has no new UI — the password link is simply hidden when disabled.
  const shop = useShop();
  const authMethods = shop.settings.authMethods ?? ["otp", "email"];
  const canOtp = authMethods.includes("otp");
  const canEmail = authMethods.includes("email");
  const canPassword = authMethods.includes("password");
  const canGoogle = authMethods.includes("google");
  // The array is a PRIORITY ORDER editable from the admin panel: Google is
  // rendered above the code form when it is listed before email/OTP.
  const googleIndex = authMethods.indexOf("google");
  const codeIndex = authMethods.findIndex((m) => m === "email" || m === "otp");
  const googleFirst = canGoogle && googleIndex !== -1 && (codeIndex === -1 || googleIndex < codeIndex);
  const onlyEmail = canEmail && !canOtp;
  const onlyPhone = canOtp && !canEmail;
  const companyName =
    locale === "fa" ? branding.companyNameFa : branding.companyName;
  // Social home (apex) is a debate platform, not a storefront — the shop
  // highlights (products/shipping/support) and the "Enterprise E-Commerce"
  // tagline are nonsense here, so apex gets its own hero copy.
  const isSocial = shop.id === "artemify";
  const tagline = isSocial ? t("brandTaglineSocial") : t("brandTagline");

  const highlights = isSocial
    ? [
        {
          icon: FiMessageSquare,
          title: t("socialH1Title"),
          desc: t("socialH1Desc"),
        },
        {
          icon: FiUsers,
          title: t("socialH2Title"),
          desc: t("socialH2Desc"),
        },
        {
          icon: FiShield,
          title: t("socialH3Title"),
          desc: t("socialH3Desc"),
        },
      ]
    : [
    {
      icon: FiAward,
      title: branding.authHighlights.secure.title || t("secureAuth"),
      desc:
        branding.authHighlights.secure.description || t("enterpriseSecurity"),
    },
    {
      icon: FiTruck,
      title: branding.authHighlights.performance.title || t("fastReliable"),
      desc:
        branding.authHighlights.performance.description ||
        t("builtForPerformance"),
    },
    {
      icon: FiHeadphones,
      title: branding.authHighlights.support.title || t("support247"),
      desc: branding.authHighlights.support.description || t("hereToHelp"),
    },
  ];

  const [identifier, setIdentifier] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [step, setStep] = useState<AuthStep>("input");
  const [isLoading, setIsLoading] = useState(false);
  const [initiateError, setInitiateError] = useState<string | null>(null);
  const [resendAfter, setResendAfter] = useState(0);
  const {
    seconds: cooldown,
    start: startCooldown,
    active: cooldownActive,
  } = useCountdown(0);

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (cooldownActive) return;

      if (!identifier) {
        return toast.error(t("enterEmailPhone"));
      }
      // Enforce the shop's enabled methods before hitting the API (the
      // server gates them again — this is UX-only).
      const isEmailLike = identifier.includes("@");
      if (isEmailLike && !canEmail) {
        return toast.error(t("methodDisabled"));
      }
      if (!isEmailLike && !canOtp) {
        return toast.error(t("methodDisabled"));
      }

      setIsLoading(true);
      setInitiateError(null);
      try {
        const res = await api.post("/api/auth/initiate", {
          identifier,
          rememberMe,
        });
        // Server returns the send cooldown so the OTP resend timer starts at
        // the exact value (150s base, growing per attempt).
        const retryAfter = Number(res.data?.retryAfter) || 0;
        setResendAfter(retryAfter);
        setStep("awaiting_otp");
      } catch (error) {
        const payload = extractErrorPayload(error);
        if (hasCooldown(payload)) {
          startCooldown(payload.retryAfter!);
          setInitiateError(t("rateLimited", { seconds: payload.retryAfter! }));
        } else if (payload.statusCode === 404) {
          setInitiateError(t("userNotFound"));
        } else {
          setInitiateError(payload.message || t("errorOccurred"));
        }
      } finally {
        setIsLoading(false);
      }
    },
    [identifier, rememberMe, cooldownActive, startCooldown, t, canEmail, canOtp],
  );

  const renderContent = () => {
    if (!canOtp && !canEmail) {
      return (
        <div className="animate-fadeInUp text-center">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
            {t("welcomeBack")}
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-gray-500 dark:text-gray-400 mt-2 mb-6">
            {t("methodDisabled")}
          </p>
          {canGoogle ? (
            <div className="mb-6">
              <GoogleLoginButton />
            </div>
          ) : null}
          {canPassword ? (
            <Link
              href="/auth/login"
              className="block mb-6 text-sm text-zinc-700 dark:text-white hover:underline font-medium whitespace-nowrap"
            >
              {t("signInWithPassword")}
            </Link>
          ) : null}
          <Link
            href="/"
            className="text-zinc-700 dark:text-white hover:underline font-medium whitespace-nowrap text-sm"
          >
            {t("backToHome")}
          </Link>
        </div>
      );
    }
    switch (step) {
      case "awaiting_otp":
        return (
          <div className="animate-fadeInUp">
            <OtpForm identifier={identifier} initialRetryAfter={resendAfter} />
            <button
              onClick={() => setStep("input")}
              className="mt-4 sm:mt-6 text-sm text-zinc-500 hover:underline font-medium"
            >
              {t("backToLogin")}
            </button>
          </div>
        );

      case "input":
      default:
        return (
          <div className="animate-fadeInUp">
            <div className="flex items-center justify-between gap-3 mb-2 animate-fadeInUp">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                {t("welcomeBack")}
              </h2>
              <span className="flex items-center gap-2 text-xs sm:text-sm text-gray-400 dark:text-gray-500">
                <span className="hidden sm:inline text-gray-300 dark:text-gray-600">|</span>
                {canPassword ? (
                  <Link
                    href="/auth/login"
                    className="text-zinc-700 dark:text-white hover:underline font-medium whitespace-nowrap"
                  >
                    {t("signInWithPassword")}
                  </Link>
                ) : null}
              </span>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-gray-500 dark:text-gray-400 mb-6">
              {t("signInDescription")}
            </p>

            {googleFirst ? (
              <div
                className="mb-8 animate-slideUp"
                style={{ animationDelay: "0.02s" }}
              >
                <GoogleLoginButton />
              </div>
            ) : null}

            {initiateError && (
              <div
                role="alert"
                className="mb-4 sm:mb-5 p-3 sm:p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/40 rounded-xl text-sm text-red-600 dark:text-red-300 animate-shake flex items-start gap-2.5"
              >
                <FiAlertCircle size={18} className="shrink-0 mt-0.5" />
                <span>{initiateError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div
                className="animate-slideUp"
                style={{ animationDelay: "0.05s" }}
              >
                <label
                  htmlFor="identifier"
                  className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
                >
                  {t("emailOrPhone")}
                </label>
                <div className="relative">
                  <FiKey
                    size={18}
                    className="absolute top-1/2 -translate-y-1/2 rtl:right-3.5 left-3.5 rtl:left-auto text-gray-400 dark:text-gray-500 pointer-events-none"
                  />
                  <input
                    id="identifier"
                    type={onlyEmail ? "email" : onlyPhone ? "tel" : "text"}
                    dir="ltr"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={t("emailPhonePlaceholder")}
                    className="w-full py-2.5 pl-10 pr-3.5 rtl:pl-3.5 rtl:pr-10 rounded-xl bg-gray-100 dark:bg-[#18181f]
                             border border-[#C4BBAA] dark:border-[#524940]
                             text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400
                             focus:outline-none focus:ring-2 focus:ring-[#5B7344]/25 focus:border-[#5B7344] dark:focus:border-[#8CA86E]
                             hover:border-[#A89E8B] dark:hover:border-[#6B6156]
                              transition-all duration-200 text-sm"
                    required
                  />
                </div>
                <p className="mt-1.5 text-[11px] sm:text-xs text-gray-400 dark:text-gray-500">
                  {t("otpHint")}
                </p>
              </div>

              <div
                className="flex items-center animate-slideUp"
                style={{ animationDelay: "0.1s" }}
              >
                <input
                  type="checkbox"
                  id="remember"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 text-zinc-900 focus:ring-zinc-400 border-gray-300 dark:border-white/10 rounded bg-transparent transition-all duration-200"
                />
                <label
                  htmlFor="remember"
                  className="ms-2 block text-sm text-gray-700 dark:text-gray-300"
                >
                  {t("rememberMe")}
                </label>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl py-2.5 px-4 bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200
                         text-white dark:text-black font-semibold shadow-[0_8px_20px_rgba(0,0,0,0.25)] dark:shadow-[0_8px_20px_rgba(0,0,0,0.55)]
                         active:scale-[0.98]
                         transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm animate-slideUp"
                style={{ animationDelay: "0.15s" }}
                disabled={isLoading || cooldownActive}
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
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
                    {t("sending")}
                  </span>
                ) : cooldownActive ? (
                  t("rateLimited", { seconds: cooldown })
                ) : (
                  t("continue")
                )}
              </button>
            </form>

            {canGoogle && !googleFirst ? (
              <div className="mt-8 space-y-4">
                <div
                  className="flex items-center animate-fadeIn"
                  style={{ animationDelay: "0.2s" }}
                >
                  <div className="flex-1 border-t border-gray-200 dark:border-white/10"></div>
                  <span className="px-4 text-sm text-gray-500 dark:text-gray-400">
                    {t("or")}
                  </span>
                  <div className="flex-1 border-t border-gray-200 dark:border-white/10"></div>
                </div>

                <div
                  className="animate-slideUp"
                  style={{ animationDelay: "0.25s" }}
                >
                  <GoogleLoginButton />
                </div>
              </div>
            ) : null}
          </div>
        );
    }
  };

  return (
    <main
      className="h-screen flex flex-col lg:flex-row lg:overflow-hidden overflow-y-auto bg-canvas dark:bg-canvas"
      dir={locale === "fa" ? "rtl" : "ltr"}
    >
      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes scaleIn {
          from { opacity: 0; transform: scale(0.8); }
          to { opacity: 1; transform: scale(1); }
        }
        .animate-fadeInUp { animation: fadeInUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .animate-slideUp { animation: slideUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .animate-fadeIn { animation: fadeIn 0.5s ease both; }
        .animate-scaleIn { animation: scaleIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) both; }
      `}</style>

      {/* Left decorative panel — pure CSS (no photo): dark gradient, grid
          pattern, glow orbs + brand highlights. Matches hub/artemis aesthetic. */}
      <div className="hidden lg:flex lg:w-1/2 relative h-full p-8 bg-surface dark:bg-canvas">
        <div className="relative flex-1 overflow-hidden rounded-3xl border border-white/10 from-[#14141c] via-[#0B0B0F] to-[#050505]">
          <div
            className="absolute inset-0 opacity-[0.5]"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)',
              backgroundSize: '40px 40px',
            }}
          />
          <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-zinc-900/20 blur-[120px]" />
          <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-zinc-900/15 blur-[120px]" />

          <div className="relative z-10 flex h-full flex-col justify-between p-10 text-white">
            <div className="flex items-center gap-3">
              <Logo showText={false} size={40} />
              <span className="text-lg font-bold tracking-tight">{companyName}</span>
            </div>
            <div className="space-y-7">
              {isSocial && (
                <div className="max-w-md space-y-4 animate-slideUp">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#ff6600]" />
                    {t("socialHeroEyebrow")}
                  </span>
                  <h2 className="text-4xl font-extrabold leading-[1.1] tracking-tight bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-transparent">
                    {t("socialHeroTitle")}
                  </h2>
                  <p className="text-sm leading-relaxed text-zinc-400">
                    {t("socialHeroSubtitle")}
                  </p>
                </div>
              )}
              <div className="max-w-md space-y-5 rounded-2xl bg-white/5 p-5 backdrop-blur-md border border-white/10">
              {highlights.map((h, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 animate-slideUp"
                  style={{ animationDelay: `${0.1 + i * 0.1}s` }}
                >
                  <div className="mt-0.5 shrink-0 flex items-center justify-center w-9 h-9 rounded-xl bg-white/5 border border-white/10 text-white">
                    <h.icon size={18} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="font-semibold text-white text-right ltr:text-left">{h.title}</div>
                    <div className="text-sm text-gray-400 leading-relaxed text-right ltr:text-left">{h.desc}</div>
                  </div>
                </div>
              ))}
            </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right side – form */}
      <div className="w-full lg:w-1/2 lg:h-full flex flex-col items-center justify-center gap-4 p-4 sm:p-6 lg:p-8">
        <div className="mb-6 flex justify-center">
          <EmbroideryHoop />
        </div>
        <div className="w-full max-w-sm sm:max-w-md">
          <div className="lg:hidden mb-6 sm:mb-8 flex flex-col items-center text-center">
            <Logo showText={false} size={48} />
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
              {companyName}
            </h1>
            <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm">
              {tagline}
            </p>
          </div>

          <div className="hidden lg:flex m-4 w-full items-center">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors duration-200"
            >
              <FiArrowLeft size={18} className="rtl:hidden" />
              <FiArrowRight size={18} className="ltr:hidden" />
              <span className="font-semibold">{t("backToHome")}</span>
            </Link>
          </div>

          <div className="hidden lg:flex mb-8 flex-col items-center text-center">
            <Logo showText={false} size={56} />
            <h1 className="mt-3 text-3xl font-bold text-gray-900 dark:text-white">
              {companyName}
            </h1>
            <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm">
              {tagline}
            </p>
          </div>

          <div className="bg-white dark:bg-[#0a0a0a] rounded-3xl shadow-[0_10px_35px_rgba(0,0,0,0.08)] p-6 sm:p-8 border border-gray-200 dark:border-white/10">
            {renderContent()}
          </div>

          {/* Social home (apex): accounts are created lazily by the email OTP
          itself — there is no separate password registration to link to. */}
          {shop.id !== 'artemify' && (
          <div
            className="mt-6 text-center text-sm text-gray-500 animate-fadeIn"
            style={{ animationDelay: "0.35s" }}
          >
            <p>
              {t("dontHaveAccount")}{" "}
              <Link
                href="/auth/register"
                className="text-zinc-900 dark:text-white hover:underline font-medium"
              >
                {t("signUp")}
              </Link>
            </p>
          </div>
          )}

          <p className="mt-6 text-center text-xs text-gray-400 dark:text-gray-600">
            © 2026 {companyName}. {t("allRightsReserved")}
          </p>
        </div>
      </div>
    </main>
  );
};

export default memo(UnifiedAuthPage);
