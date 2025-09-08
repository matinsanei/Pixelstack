// app/checkout/payment/PhoneVerificationForm.tsx
"use client";

import React, { useState } from 'react';
import api from '@/services/api';
import { toast } from 'sonner';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { useAuth } from '@/contexts/AuthContext';

interface PhoneVerificationFormProps {
  phone: string;
  onVerified: () => void;
}

const PhoneVerificationForm: React.FC<PhoneVerificationFormProps> = ({ phone, onVerified }) => {
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'send_code' | 'verify_code'>('send_code');
  const [isLoading, setIsLoading] = useState(false);
  const { updateUser } = useAuth();

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await api.post('/me/phone/send-otp', { phone });
      toast.success(`کد تایید به شماره ${phone} ارسال شد.`);
      setStep('verify_code');
    } catch (error: unknown) {
      const apiError = error as { response?: { data?: { message?: string } } };
      toast.error(apiError.response?.data?.message || 'خطا در ارسال کد.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const response = await api.post('/me/phone/verify-otp', { phone, code });
      toast.success('شماره شما با موفقیت تایید شد!');
      updateUser(response.data.user);
      onVerified();
    } catch (error: unknown) {
      const apiError = error as { response?: { data?: { message?: string } } };
      toast.error(apiError.response?.data?.message || 'کد وارد شده صحیح نیست.');
    } finally {
      setIsLoading(false);
    }
  };

  if (step === 'verify_code') {
    return (
      <form onSubmit={handleVerifyCode} className="bg-surface p-6 rounded-lg shadow-md border border-border">
        <h2 className="text-lg font-semibold text-text-primary mb-4">۲. تایید شماره تماس</h2>
        <p className="text-sm text-text-secondary mb-4">کد ۶ رقمی ارسال شده به <b dir="ltr">{phone}</b> را وارد کنید.</p>
        <div className="space-y-4">
          <Input
            type="text"
            value={code}
            onChange={e => setCode(e.target.value)}
            placeholder="کد ۶ رقمی"
            dir="ltr"
            maxLength={6}
            className="w-full mt-1 text-center tracking-[0.5em]"
            required
          />
          <Button type="submit" variant="secondary" fullWidth loading={isLoading}>
            تایید کد
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleSendCode} className="bg-surface p-6 rounded-lg shadow-md border border-border">
      <h2 className="text-lg font-semibold text-text-primary mb-4">۲. تایید شماره تماس</h2>
      <p className="text-sm text-text-secondary mb-4">برای نهایی کردن سفارش، باید شماره تماس خود را تایید کنید. ما یک کد تایید به شماره <b dir="ltr">{phone}</b> ارسال خواهیم کرد.</p>
      <Button type="submit" variant="secondary" fullWidth loading={isLoading}>
        ارسال کد تایید
      </Button>
    </form>
  );
};

export default PhoneVerificationForm;