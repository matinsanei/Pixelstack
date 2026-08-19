// app/checkout/payment/PhoneVerificationForm.tsx
"use client";

import React, { useState, useRef, useCallback } from "react";
import api from "@/services/api";
import { toast } from "sonner";
import Button from "@/shared/ui/Button";
import Icon from "@/shared/ui/AppIcon";
import { useAuth } from "@/core/providers/AuthContext";
import { useTranslations } from "next-intl";
import { toEnDigits } from "@/lib/digits";

interface PhoneVerificationFormProps {
  phone: string;
  onVerified: () => void;
}

/**
 * PhoneVerificationForm
 *
 * Two-step phone verification during checkout:
 *   1. Send a one-time password (OTP) to the phone.
 *   2. Verify the OTP entered by the user.
 *
 * The 6 OTP boxes are forced LTR (`dir="ltr"`) so they render in a stable
 * left-to-right order in every locale (RTL would otherwise reverse them and
 * scramble the code). Persian/Arabic digits are normalized to ASCII before
 * sending so the backend always receives the expected code/phone.
 */

const PhoneVerificationForm: React.FC<PhoneVerificationFormProps> = ({
  phone,
  onVerified,
}) => {
  const t = useTranslations("checkout");
  const [code, setCode] = useState<string[]>(["", "", "", "", "", ""]);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [step, setStep] = useState<"send_code" | "verify_code">("send_code");
  const [isLoading, setIsLoading] = useState(false);
  const { updateUser } = useAuth();

  const handleCodeChange = useCallback(
    (index: number, value: string) => {
      // Accept Persian/Arabic digits too; normalize to ASCII before storing.
      const normalized = toEnDigits(value);
      if (!/^\d*$/.test(normalized)) return;
      const newCode = [...code];
      newCode[index] = normalized.slice(0, 1);
      setCode(newCode);
      if (normalized && index < 5) {
        inputRefs.current[index + 1]?.focus();
      }
    },
    [code]
  );

  const handleCodeKeyDown = useCallback(
    (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Backspace") {
        if (!code[index] && index > 0) {
          const newCode = [...code];
          newCode[index - 1] = "";
          setCode(newCode);
          inputRefs.current[index - 1]?.focus();
        }
      }
    },
    [code]
  );

  const handleCodePaste = useCallback(
    (e: React.ClipboardEvent<HTMLInputElement>) => {
      e.preventDefault();
      const pasteData = toEnDigits(e.clipboardData.getData("text").trim());
      if (!/^\d{6}$/.test(pasteData)) return;
      const digits = pasteData.split("");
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

  const sendCode = async (targetPhone: string) => {
    setIsLoading(true);
    try {
      await api.post("/api/me/phone/send-otp", { phone: targetPhone });
      toast.success(t("verificationCodeSent", { phone: targetPhone }));
      setStep("verify_code");
    } catch (error: unknown) {
      const apiError = error as { response?: { data?: { message?: string } } };
      toast.error(apiError.response?.data?.message || t("verificationFailed"));
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Step 1: Send OTP to the user's phone.
   */
  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendCode(toEnDigits(phone));
  };

  /**
   * Step 2: Verify the OTP entered by the user.
   */
  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const codeString = toEnDigits(code.join(""));
    if (codeString.length !== 6) {
      toast.error(t("codeMustBe6"));
      return;
    }
    setIsLoading(true);

    try {
      const response = await api.post("/api/me/phone/verify-otp", {
        phone: toEnDigits(phone),
        code: codeString,
      });

      toast.success(t("phoneVerified"));
      updateUser(response.data.user);
      onVerified();
    } catch (error: unknown) {
      const apiError = error as { response?: { data?: { message?: string } } };
      toast.error(
        apiError.response?.data?.message || t("invalidVerificationCode")
      );
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Step 2: OTP verification form
   */
  if (step === "verify_code") {
    return (
      <form
        onSubmit={handleVerifyCode}
        className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 rounded-2xl p-6 md:p-8"
      >
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-500/10 flex items-center justify-center shrink-0">
            <Icon name="ShieldCheck" className="w-5 h-5 text-purple-600 dark:text-purple-400" />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-900 dark:text-white">
              {t("phoneVerification")}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {t("verifyCodeIntro", { phone: toEnDigits(phone) })}
            </p>
          </div>
        </div>

        {/* OTP boxes — forced LTR so digits always fill left → right */}
        <div className="grid grid-cols-6 gap-1.5 sm:gap-2 mb-6 w-full max-w-xs mx-auto" dir="ltr">
          {code.map((digit, index) => (
            <input
              key={index}
              ref={(el) => { inputRefs.current[index] = el; }}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={1}
              value={digit}
              onChange={(e) => handleCodeChange(index, e.target.value)}
              onKeyDown={(e) => handleCodeKeyDown(index, e)}
              onPaste={handleCodePaste}
              autoFocus={index === 0}
              disabled={isLoading}
              aria-label={`Digit ${index + 1}`}
              className="w-full min-w-0 h-14 rounded-xl border border-gray-300 dark:border-white/10 bg-gray-50 dark:bg-[#2a2a30] text-center text-xl font-bold text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-150 tabular-nums"
            />
          ))}
        </div>

        <Button
          type="submit"
          fullWidth
          loading={isLoading}
          className="bg-purple-600 hover:bg-purple-500 text-white rounded-xl shadow-lg shadow-purple-500/25"
        >
          {t("verifyCode")}
        </Button>

        <button
          type="button"
          onClick={() => sendCode(toEnDigits(phone))}
          disabled={isLoading}
          className="w-full mt-3 text-center text-sm font-medium text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 transition-colors disabled:opacity-50"
        >
          {t("resendCode")}
        </button>
      </form>
    );
  }

  /**
   * Step 1: Send OTP form
   */
  return (
    <form
      onSubmit={handleSendCode}
      className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 rounded-2xl p-6 md:p-8"
    >
      <div className="flex items-center gap-3 mb-4">
        <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-500/10 flex items-center justify-center shrink-0">
          <Icon name="ShieldCheck" className="w-5 h-5 text-purple-600 dark:text-purple-400" />
        </div>
        <div>
          <h2 className="text-base font-bold text-gray-900 dark:text-white">
            {t("phoneVerification")}
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            {t("phoneVerifyIntro", { phone: toEnDigits(phone) })}
          </p>
        </div>
      </div>

      <Button
        type="submit"
        fullWidth
        loading={isLoading}
        className="bg-purple-600 hover:bg-purple-500 text-white rounded-xl shadow-lg shadow-purple-500/25"
      >
        {t("sendVerificationCode")}
      </Button>
    </form>
  );
};

export default PhoneVerificationForm;
