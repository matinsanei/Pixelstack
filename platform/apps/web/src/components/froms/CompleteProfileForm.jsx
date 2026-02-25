import React, { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import FingerprintJS from '@fingerprintjs/fingerprintjs';
import { toast } from 'sonner';
import clsx from 'clsx';
import api from '../../../services/api';
import { useAuth } from '../../../contexts/AuthContext';
import Button from '../../../components/ui/Button';

const CompleteProfileForm = () => {
  const [username, setUsername] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim()) return toast.error('نام کاربری نمی‌تواند خالی باشد.');

    setIsLoading(true);
    try {
      const token = searchParams.get('token');
      if (!token) {
        throw new Error('توکن تکمیل پروفایل یافت نشد.');
      }

      const fp = await FingerprintJS.load();
      const result = await fp.get();
      const deviceId = result.visitorId;

      const response = await api.post(
        '/auth/complete-profile',
        { username },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'x-device-id': deviceId,
          },
        }
      );

      await login(response.data.accessToken);
      toast.success('ثبت‌نام شما با موفقیت تکمیل شد!');
      navigate('/dashboard');
    } catch (error) {
      toast.error(error.response?.data?.message || 'خطا در تکمیل پروفایل.');
      console.error('Complete profile error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative z-10">
      <h3
        className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white text-center text-shadow-sm opacity-0 animate-fade-in-up"
      >
        فقط یک قدم دیگر باقیست!
      </h3>
      <p
        className="text-center text-sm sm:text-base text-gray-600 dark:text-gray-300 mt-3 opacity-0 animate-fade-in"
        style={{ animationDelay: '100ms' }}
      >
        یک نام کاربری برای خود انتخاب کنید.
      </p>
      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="نام کاربری (انگلیسی و بدون فاصله)"
          className={clsx(
            'w-full px-4 py-3 rounded-xl bg-white/80 dark:bg-gray-800/80',
            'border-2 border-transparent focus:border-blue-500',
            'text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500',
            'backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-blue-300 dark:focus:ring-blue-600',
            'transition-all duration-300 opacity-0 animate-fade-in',
            'focus:scale-[1.02]'
          )}
          style={{ animationDelay: '200ms' }}
          required
        />
        <div
          className="opacity-0 animate-fade-in hover:scale-105 active:scale-95 transition-transform duration-300"
          style={{ animationDelay: '300ms' }}
        >
          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={isLoading}
            className={clsx(
              'bg-transparent border-2 border-blue-600 text-white font-medium',
              'px-4 py-3 rounded-xl backdrop-blur-lg',
              'hover:bg-blue-600/20 transition-all duration-300'
            )}
          >
            {isLoading ? 'در حال ثبت...' : 'تکمیل ثبت‌نام و ورود'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default CompleteProfileForm;