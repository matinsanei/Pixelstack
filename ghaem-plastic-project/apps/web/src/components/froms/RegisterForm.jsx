import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { FiPhone, FiMail, FiLock, FiEye, FiEyeOff, FiCheckCircle } from 'react-icons/fi';
import Button from '../../../components/ui/Button';
import useAxios from '../../../hook/useAxios';
import { toast } from 'sonner';
import { getDeviceId } from '../../../utils/device';

const passwordStrength = (pass = '') => {
  let score = 0;
  if (pass.length >= 8) score++;
  if (/[A-Z]/.test(pass)) score++;
  if (/[a-z]/.test(pass)) score++;
  if (/\d/.test(pass)) score++;
  if (/[^A-Za-z0-9]/.test(pass)) score++;
  return score;
};

const normalizePhoneNumber = (phone) => {
  if (!phone) return '';
  let cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('98')) cleaned = cleaned.substring(2);
  if (cleaned.startsWith('0') && cleaned.length === 11) return cleaned;
  if (cleaned.startsWith('9') && cleaned.length === 10) return '0' + cleaned;
  return cleaned;
};

const RegisterForm = ({ updateState, onCodeSent, setTab, formState }) => {
  const [registerData, setRegisterData] = useState({ identifier: '', password: '', confirmPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const api = useAxios();
  const regStrength = useMemo(() => passwordStrength(registerData.password), [registerData.password]);

  useEffect(() => {
    document.activeElement.blur();
  }, []);

  const passwordChecklist = useMemo(
    () => [
      { label: 'حداقل ۸ کاراکتر', valid: registerData.password.length >= 8 },
      { label: 'حرف بزرگ (A-Z)', valid: /[A-Z]/.test(registerData.password) },
      { label: 'حرف کوچک (a-z)', valid: /[a-z]/.test(registerData.password) },
      { label: 'عدد (0-9)', valid: /\d/.test(registerData.password) },
      { label: 'نماد خاص (!@#)', valid: /[^A-Za-z0-9]/.test(registerData.password) },
    ],
    [registerData.password]
  );

  const handleRegister = useCallback(
    async (e) => {
      e.preventDefault();
      updateState({ error: '', loading: true });

      const identifier = registerData.identifier.trim();
      const isPhone = /^09\d{9}$/.test(identifier) || /^\+989\d{9}$/.test(identifier) || /^9\d{9}$/.test(identifier);
      const isEmail = /\S+@\S+\.\S+/.test(identifier);

      if (!isPhone && !isEmail) {
        return updateState({ error: 'شماره موبایل یا ایمیل معتبر وارد کنید.', loading: false });
      }
      if (registerData.password !== registerData.confirmPassword) {
        return updateState({ error: 'رمزهای عبور مطابقت ندارند.', loading: false });
      }
      if (regStrength < 4) {
        return updateState({ error: 'رمز عبور به اندازه کافی قوی نیست.', loading: false });
      }

      try {
        const deviceId = getDeviceId();
        if (isPhone) {
          const normalizedPhone = normalizePhoneNumber(identifier);
          if (!/^09\d{9}$/.test(normalizedPhone)) {
            return updateState({ error: 'شماره موبایل معتبر نیست.', loading: false });
          }
          await api.post('auth/phone/send-code', { phone: normalizedPhone, deviceId });
          toast.success('کد تأیید ارسال شد.');
          onCodeSent(normalizedPhone, registerData.password);
        } else {
          await api.post('auth/register', { email: identifier, password: registerData.password, deviceId });
          updateState({ loading: false, emailVerificationSent: true });
          toast.success('ثبت‌نام موفق! ایمیل تأیید را بررسی کنید.');
        }
      } catch (err) {
        const message = err.response?.data?.message || 'خطا در ثبت‌نام.';
        updateState({ error: message, loading: false });
        console.error('Register error:', err);
      }
    },
    [registerData, regStrength, api, updateState, onCodeSent]
  );

  return (
    <form onSubmit={handleRegister} className="space-y-4" aria-labelledby="register-heading">
      <div className="mb-4 text-center">
        <FiPhone size={32} className="text-emerald-600 mb-2 mx-auto" aria-hidden="true" />
        <h2 id="register-heading" className="font-bold text-lg text-emerald-800">ثبت‌نام</h2>
      </div>
      <div className="relative">
        <label htmlFor="identifier" className="sr-only">موبایل یا ایمیل</label>
        <input
          id="identifier"
          type="text"
          className="w-full h-10 rounded-lg border border-gray-300 pr-10 pl-4 text-base font-semibold outline-none transition-colors focus:border-blue-500 bg-gray-50"
          placeholder="موبایل یا ایمیل"
          value={registerData.identifier}
          onChange={(e) => setRegisterData((v) => ({ ...v, identifier: e.target.value }))}
          disabled={formState.loading}
          autoComplete="username"
          aria-required="true"
        />
        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500" aria-hidden="true">
          {/^09\d{9}$/.test(registerData.identifier) || /^\+989\d{9}$/.test(registerData.identifier) || /^9\d{9}$/.test(registerData.identifier) ? (
            <FiPhone size={18} />
          ) : (
            <FiMail size={18} />
          )}
        </span>
      </div>
      <div className="relative">
        <label htmlFor="password" className="sr-only">رمز عبور</label>
        <input
          id="password"
          type={showPassword ? 'text' : 'password'}
          className="w-full h-10 rounded-lg border border-gray-300 pr-10 pl-10 text-base font-semibold outline-none transition-colors focus:border-blue-500 bg-gray-50"
          placeholder="رمز عبور"
          value={registerData.password}
          onChange={(e) => setRegisterData((v) => ({ ...v, password: e.target.value }))}
          disabled={formState.loading}
          autoComplete="new-password"
          aria-required="true"
        />
        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500" aria-hidden="true">
          <FiLock size={18} />
        </span>
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-600 hover:text-blue-600"
          tabIndex={-1}
          aria-label={showPassword ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
        >
          {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
        </button>
      </div>
      <ul className="grid grid-cols-2 gap-2 text-xs" aria-label="چک‌لیست قدرت رمز عبور">
        {passwordChecklist.map((item) => (
          <li key={item.label} className={`flex items-center gap-1 ${item.valid ? 'text-green-700' : 'text-gray-600'}`}>
            <FiCheckCircle size={14} aria-hidden="true" />
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
      <div className="relative">
        <label htmlFor="confirmPassword" className="sr-only">تکرار رمز عبور</label>
        <input
          id="confirmPassword"
          type="password"
          className="w-full h-10 rounded-lg border border-gray-300 pr-10 pl-4 text-base font-semibold outline-none transition-colors focus:border-blue-500 bg-gray-50"
          placeholder="تکرار رمز عبور"
          value={registerData.confirmPassword}
          onChange={(e) => setRegisterData((v) => ({ ...v, confirmPassword: e.target.value }))}
          disabled={formState.loading}
          autoComplete="new-password"
          aria-required="true"
        />
        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500" aria-hidden="true">
          <FiLock size={18} />
        </span>
      </div>
      {formState.error && (
        <p className="text-red-600 text-sm text-center font-semibold" role="alert">
          {formState.error}
        </p>
      )}
      <Button
        type="submit"
        fullWidth
        loading={formState.loading}
        className="font-semibold text-base h-10"
        aria-label="ثبت‌نام حساب جدید"
      >
        ثبت‌نام
      </Button>
      <div className="text-center text-sm">
        <span className="text-gray-700">قبلاً حساب دارید؟ </span>
        <button
          type="button"
          className="text-blue-600 hover:text-blue-800 font-semibold"
          onClick={() => setTab('login')}
          aria-label="ورود به حساب موجود"
        >
          ورود
        </button>
      </div>
    </form>
  );
};

export default React.memo(RegisterForm);