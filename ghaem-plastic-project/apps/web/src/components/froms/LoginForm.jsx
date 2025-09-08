import React, { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { FiUser, FiLock, FiEye, FiEyeOff } from 'react-icons/fi';
import Button from '../../../components/ui/Button';
import api from '../../../services/api';
import { useAuth } from '../../../contexts/AuthContext.jsx';
import { toast } from 'sonner';
import { getDeviceId } from '../../../utils/device';

const LoginForm = ({ formState, updateState, setTab }) => {
  const [loginData, setLoginData] = useState({ username: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();
  const { login } = useAuth();

  useEffect(() => {
    document.activeElement.blur();
  }, []);

  const handleLogin = useCallback(
    async (e) => {
      e.preventDefault();
      updateState({ error: '', loading: true });

      if (!loginData.username || !loginData.password) {
        return updateState({ error: 'لطفاً تمام فیلدها را پر کنید.', loading: false });
      }

      try {
        const isPhone = /^09\d{9}$/.test(loginData.username);
        const deviceId = getDeviceId();
        const endpoint = isPhone ? 'auth/phone/login' : 'auth/login';
        const body = isPhone
          ? { phone: loginData.username, password: loginData.password, deviceId }
          : { email: loginData.username, password: loginData.password, deviceId };

        const response = await api.post(endpoint, body);
        await login(response.data.accessToken);
        updateState({ success: true, loading: false });
        toast.success('ورود موفقیت‌آمیز!');
        setTimeout(() => router.push('/dashboard'), 1000);
      } catch (err) {
        const message = err.response?.data?.message || 'ورود ناموفق بود.';
        updateState({ error: message, loading: false });
        console.error('Login error:', err);
      }
    },
    [loginData, router, updateState, login]
  );

  return (
    <form onSubmit={handleLogin} className="space-y-6" aria-labelledby="login-heading">
      <div className="mb-4 text-center">
        <FiUser size={32} className="text-blue-600 mb-2 mx-auto" aria-hidden="true" />
        <h2 id="login-heading" className="font-bold text-lg text-blue-800">ورود</h2>
      </div>
      <div className="relative">
        <label htmlFor="username" className="sr-only">ایمیل یا شماره موبایل</label>
        <input
          id="username"
          type="text"
          className="w-full h-10 rounded-lg border border-gray-300 pr-10 pl-4 text-base font-semibold outline-none transition-colors focus:border-blue-500 bg-gray-50"
          placeholder="ایمیل یا شماره موبایل"
          value={loginData.username}
          onChange={(e) => setLoginData((v) => ({ ...v, username: e.target.value }))}
          disabled={formState.loading}
          autoComplete="username"
          aria-required="true"
        />
        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500" aria-hidden="true">
          <FiUser size={18} />
        </span>
      </div>
      <div className="relative">
        <label htmlFor="password" className="sr-only">رمز عبور</label>
        <input
          id="password"
          type={showPassword ? 'text' : 'password'}
          className="w-full h-10 rounded-lg border border-gray-300 pr-10 pl-10 text-base font-semibold outline-none transition-colors focus:border-blue-500 bg-gray-50"
          placeholder="رمز عبور"
          value={loginData.password}
          onChange={(e) => setLoginData((v) => ({ ...v, password: e.target.value }))}
          disabled={formState.loading}
          autoComplete="current-password"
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
      <button
        type="button"
        className="text-blue-600 hover:text-blue-800 text-sm underline text-right w-full"
        onClick={() => setTab('magic')}
        aria-label="ورود بدون رمز عبور"
      >
        ورود بدون رمز
      </button>
      {formState.error && (
        <p className="text-red-600 text-sm text-center font-semibold" role="alert">
          {formState.error}
        </p>
      )}
      <Button
        type="submit"
        variant="primary"
        size="lg"
        fullWidth
        loading={formState.loading}
        className="font-semibold text-base h-10"
        aria-label="ورود به حساب"
      >
        ورود
      </Button>
      <div className="text-center text-sm">
        <span className="text-gray-700">حساب ندارید؟ </span>
        <button
          type="button"
          className="text-blue-600 hover:text-blue-800 font-semibold"
          onClick={() => setTab('register')}
          aria-label="ثبت‌نام حساب جدید"
        >
          ثبت‌نام
        </button>
      </div>
    </form>
  );
};

export default React.memo(LoginForm);