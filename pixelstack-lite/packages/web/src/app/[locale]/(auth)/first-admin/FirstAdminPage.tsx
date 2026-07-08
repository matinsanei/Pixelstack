'use client';

import React, { useState, useEffect } from 'react';
import { FiMail, FiLock, FiUser, FiEye, FiEyeOff, FiCheckCircle, FiAlertCircle } from 'react-icons/fi';
import { useRouter } from 'next/navigation';
import Button from '../../../../shared/ui/Button';
import useAxios from '../../../../hook/useAxios';
import { toast } from 'sonner';
import Link from 'next/link';

const passwordStrength = (pass = '') => {
  let score = 0;
  if (pass.length >= 8) score++;
  if (/[A-Z]/.test(pass)) score++;
  if (/[a-z]/.test(pass)) score++;
  if (/\d/.test(pass)) score++;
  if (/[^A-Za-z0-9]/.test(pass)) score++;
  return score;
};

const FirstAdminPage = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    username: '',
    fullName: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [checkingSetup, setCheckingSetup] = useState(true);
  
  const router = useRouter();
  const api = useAxios();
  
  const passwordScore = passwordStrength(formData.password);
  
  const passwordChecklist = [
    { label: 'At least 8 characters', valid: formData.password.length >= 8 },
    { label: 'Uppercase letter (A-Z)', valid: /[A-Z]/.test(formData.password) },
    { label: 'Lowercase letter (a-z)', valid: /[a-z]/.test(formData.password) },
    { label: 'Number (0-9)', valid: /\d/.test(formData.password) },
    { label: 'Special character (!@#)', valid: /[^A-Za-z0-9]/.test(formData.password) },
  ];

  // Check if first-time setup is needed
  useEffect(() => {
    const checkFirstTimeSetup = async () => {
      try {
        // Try to access the first-admin endpoint to see if setup is needed
        const response = await api.get('/api/system/first-time-setup', {
          validateStatus: () => true, // Don't throw on non-2xx
        });
        
        if (response.status === 200) {
          if (response.data?.setupRequired === false && response.data?.hasAdmin === true) {
            // Setup already completed, redirect to login
            toast.info('Setup already completed. Redirecting to login...');
            setTimeout(() => router.push('/auth/login'), 2000);
            return;
          }
        }
      } catch (err) {
        console.log('First-time setup check:', err.message);
        // If endpoint doesn't exist, assume setup is needed
      } finally {
        setCheckingSetup(false);
      }
    };

    checkFirstTimeSetup();
  }, [api, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    // Validation
    if (!formData.email || !formData.password) {
      setError('Email and password are required.');
      setLoading(false);
      return;
    }

    const emailRegex = /\S+@\S+\.\S+/;
    if (!emailRegex.test(formData.email)) {
      setError('Invalid email format.');
      setLoading(false);
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      setLoading(false);
      return;
    }

    if (passwordScore < 4) {
      setError('Password is not strong enough.');
      setLoading(false);
      return;
    }

    try {
      const response = await api.post('/api/auth/first-admin', {
        email: formData.email,
        password: formData.password,
        username: formData.username || formData.email.split('@')[0],
        fullName: formData.fullName || 'Administrator',
      });

      if (response.data.success) {
        toast.success('🎉 First admin account created successfully!');
        toast.success('Welcome to PixelStack Lite!');

        // Redirect to dashboard after a brief delay
        setTimeout(() => {
          router.push('/dashboard');
        }, 1500);
      }
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to create admin account.';
      setError(message);
      toast.error(message);
      console.error('First admin creation error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  if (checkingSetup) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 to-blue-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Checking setup status...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 to-blue-50 p-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-r from-purple-600 to-blue-600 rounded-full mb-4">
            <FiUser className="text-white text-2xl" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Create First Admin Account
          </h1>
          <p className="text-gray-600">
            Welcome to PixelStack Lite! Let's create your administrator account.
          </p>
        </div>

        {/* Form */}
        <div className="bg-white rounded-2xl shadow-xl p-8">
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
              <FiAlertCircle className="text-red-500 mt-0.5 flex-shrink-0" />
              <p className="text-red-700 text-sm">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Email */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                Email Address
              </label>
              <div className="relative">
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full h-12 rounded-lg border border-gray-300 pl-12 pr-4 text-base focus:border-purple-500 focus:ring-2 focus:ring-purple-200 transition-all bg-gray-50"
                  placeholder="admin@example.com"
                  disabled={loading}
                />
                <FiMail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              </div>
            </div>

            {/* Username (Optional) */}
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-2">
                Username (Optional)
              </label>
              <div className="relative">
                <input
                  id="username"
                  name="username"
                  type="text"
                  value={formData.username}
                  onChange={handleChange}
                  className="w-full h-12 rounded-lg border border-gray-300 pl-12 pr-4 text-base focus:border-purple-500 focus:ring-2 focus:ring-purple-200 transition-all bg-gray-50"
                  placeholder="admin"
                  disabled={loading}
                />
                <FiUser className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              </div>
            </div>

            {/* Full Name (Optional) */}
            <div>
              <label htmlFor="fullName" className="block text-sm font-medium text-gray-700 mb-2">
                Full Name (Optional)
              </label>
              <div className="relative">
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  value={formData.fullName}
                  onChange={handleChange}
                  className="w-full h-12 rounded-lg border border-gray-300 pl-12 pr-4 text-base focus:border-purple-500 focus:ring-2 focus:ring-purple-200 transition-all bg-gray-50"
                  placeholder="Administrator"
                  disabled={loading}
                />
                <FiUser className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              </div>
            </div>

            {/* Password */}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full h-12 rounded-lg border border-gray-300 pl-12 pr-12 text-base focus:border-purple-500 focus:ring-2 focus:ring-purple-200 transition-all bg-gray-50"
                  placeholder="••••••••"
                  disabled={loading}
                />
                <FiLock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-purple-600"
                  disabled={loading}
                >
                  {showPassword ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>
              
              {/* Password strength indicator */}
              {formData.password && (
                <div className="mt-3">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium text-gray-700">Password strength:</span>
                    <span className="text-sm font-semibold">
                      {passwordScore < 3 ? 'Weak' : passwordScore < 5 ? 'Good' : 'Strong'}
                    </span>
                  </div>
                  <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        passwordScore < 3 ? 'bg-red-500 w-1/3' :
                        passwordScore < 5 ? 'bg-yellow-500 w-2/3' :
                        'bg-green-500 w-full'
                      }`}
                    />
                  </div>
                  
                  {/* Password checklist */}
                  <ul className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    {passwordChecklist.map((item) => (
                      <li key={item.label} className={`flex items-center gap-2 ${item.valid ? 'text-green-600' : 'text-gray-500'}`}>
                        <FiCheckCircle size={14} />
                        <span>{item.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 mb-2">
                Confirm Password
              </label>
              <div className="relative">
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  required
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className="w-full h-12 rounded-lg border border-gray-300 pl-12 pr-4 text-base focus:border-purple-500 focus:ring-2 focus:ring-purple-200 transition-all bg-gray-50"
                  placeholder="••••••••"
                  disabled={loading}
                />
                <FiLock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              </div>
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              loading={loading}
              fullWidth
              className="h-12 text-base font-semibold bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white"
            >
              Create Admin Account
            </Button>

            {/* Info Box */}
            <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-start gap-3">
                <FiAlertCircle className="text-blue-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm text-blue-800">
                    <strong>Important:</strong> This will create the first administrator account with full system access.
                    Make sure to save your credentials securely.
                  </p>
                </div>
              </div>
            </div>

            {/* Already have account? */}
            <div className="text-center pt-4 border-t border-gray-200">
              <p className="text-gray-600 text-sm">
                Already have an account?{' '}
                <Link href="/auth/login" className="text-purple-600 hover:text-purple-800 font-semibold">
                  Sign in here
                </Link>
              </p>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="mt-8 text-center">
          <p className="text-gray-500 text-sm">
            Need help? Check out our{' '}
            <a href="https://docs.pixelstack.cloud" className="text-purple-600 hover:text-purple-800 font-medium">
              documentation
            </a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default FirstAdminPage;