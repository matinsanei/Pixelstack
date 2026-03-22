// app/checkout/payment/PhoneVerificationForm.tsx
"use client";

import React, { useState } from "react";
import api from "@/services/api";
import { toast } from "sonner";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { useAuth } from "@/contexts/AuthContext";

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
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"send_code" | "verify_code">("send_code");
  const [isLoading, setIsLoading] = useState(false);
  const { updateUser } = useAuth();

  /**
   * Sends an OTP to the user's phone number.
   */
  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      await api.post("/me/phone/send-otp", { phone });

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
    setIsLoading(true);

    try {
      const response = await api.post("/me/phone/verify-otp", { phone, code });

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
          <Input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="6-digit code"
            dir="ltr"
            maxLength={6}
            className="w-full mt-1 text-center tracking-[0.5em]"
            required
          />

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