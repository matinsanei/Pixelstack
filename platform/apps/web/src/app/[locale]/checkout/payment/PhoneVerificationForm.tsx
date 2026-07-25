// app/checkout/payment/PhoneVerificationForm.tsx
"use client";

import React, { useState, useRef, useCallback } from "react";
import api from "@/services/api";
import { toast } from "sonner";
import Button from "@/shared/ui/Button";
import { useAuth } from "@/core/providers/AuthContext";

interface PhoneVerificationFormProps {
  phone: string;
  onVerified: () => void;
}

/**
 * PhoneVerificationForm
 *
 * Handles phone number verification during checkout.
 * The flow consists of two steps:
 *
 * 1. Sending a one-time password (OTP) to the provided phone number.
 * 2. Verifying the OTP entered by the user.
 *
 * After successful verification, the authenticated user context is updated
 * and the checkout process proceeds.
 */

const PhoneVerificationForm: React.FC<PhoneVerificationFormProps> = ({
  phone,
  onVerified,
}) => {
  const [code, setCode] = useState<string[]>(["", "", "", "", "", ""]);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [step, setStep] = useState<"send_code" | "verify_code">("send_code");
  const [isLoading, setIsLoading] = useState(false);
  const { updateUser } = useAuth();

  const handleCodeChange = useCallback(
    (index: number, value: string) => {
      if (!/^\d*$/.test(value)) return;
      const newCode = [...code];
      newCode[index] = value.slice(0, 1);
      setCode(newCode);
      if (value && index < 5) {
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
      const pasteData = e.clipboardData.getData("text").trim();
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

  /**
   * Sends an OTP to the user's phone number.
   */
  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      await api.post("/api/me/phone/send-otp", { phone });

      toast.success(`Verification code sent to ${phone}.`);
      setStep("verify_code");
    } catch (error: unknown) {
      const apiError = error as { response?: { data?: { message?: string } } };

      toast.error(
        apiError.response?.data?.message ||
          "Failed to send verification code."
      );
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Verifies the OTP entered by the user.
   */
  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const codeString = code.join("");
    if (codeString.length !== 6) {
      toast.error("Code must be 6 digits.");
      return;
    }
    setIsLoading(true);

    try {
      const response = await api.post("/api/me/phone/verify-otp", { phone, code: codeString });

      toast.success("Phone number verified successfully.");

      updateUser(response.data.user);
      onVerified();
    } catch (error: unknown) {
      const apiError = error as { response?: { data?: { message?: string } } };

      toast.error(
        apiError.response?.data?.message || "The verification code is invalid."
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
        className="bg-surface p-6 rounded-lg shadow-md border border-border"
      >
        <h2 className="text-lg font-semibold text-text-primary mb-4">
          2. Phone Number Verification
        </h2>

        <p className="text-sm text-text-secondary mb-4">
          Enter the 6‑digit verification code sent to{" "}
          <b dir="ltr">{phone}</b>.
        </p>

        <div className="space-y-4">
          <div className="flex justify-center gap-2">
            {code.map((digit, index) => (
              <input
                key={index}
                ref={(el) => { inputRefs.current[index] = el; }}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={1}
                value={digit}
                onChange={(e) => handleCodeChange(index, e.target.value)}
                onKeyDown={(e) => handleCodeKeyDown(index, e)}
                onPaste={handleCodePaste}
                autoFocus={index === 0}
                disabled={isLoading}
                aria-label={`Digit ${index + 1}`}
                className="w-10 h-12 sm:w-12 sm:h-14 bg-surface border border-border text-text-primary text-center text-xl font-semibold rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all duration-150 placeholder-text-muted"
              />
            ))}
          </div>

          <Button
            type="submit"
            variant="secondary"
            fullWidth
            loading={isLoading}
          >
            Verify Code
          </Button>
        </div>
      </form>
    );
  }

  /**
   * Step 1: Send OTP form
   */
  return (
    <form
      onSubmit={handleSendCode}
      className="bg-surface p-6 rounded-lg shadow-md border border-border"
    >
      <h2 className="text-lg font-semibold text-text-primary mb-4">
        2. Phone Number Verification
      </h2>

      <p className="text-sm text-text-secondary mb-4">
        To complete your order, your phone number must be verified.
        A verification code will be sent to <b dir="ltr">{phone}</b>.
      </p>

      <Button
        type="submit"
        variant="secondary"
        fullWidth
        loading={isLoading}
      >
        Send Verification Code
      </Button>
    </form>
  );
};

export default PhoneVerificationForm;