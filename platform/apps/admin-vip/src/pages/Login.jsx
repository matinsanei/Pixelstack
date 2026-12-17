import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Lock, Mail, ArrowRight, ArrowLeft, Hexagon } from 'lucide-react';
import LanguageSwitcher from 'components/LanguageSwitcher';
import { setAccessToken } from 'services/authStore';

const API_URL = import.meta.env.VITE_ADMIN_API_URL || '';

const Login = () => {
  const { t, i18n } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(true);
  const navigate = useNavigate();
  const Arrow = i18n.dir() === 'rtl' ? ArrowLeft : ArrowRight;

  useEffect(() => {
    const checkSetup = async () => {
      try {
        const res = await fetch(`${API_URL}/api/auth/setup/status`, { credentials: 'include' });
        const data = await res.json();
        if (data.setupRequired) {
          navigate('/first-admin', { replace: true });
          return;
        }
      } catch {
        // Server down, show login anyway
      }
      setChecking(false);
    };
    checkSetup();
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password, deviceId: navigator.userAgent })
      });

      const json = await res.json();

      if (json.success && json.accessToken) {
        if (json.user && json.user.role !== 'admin') {
          setError(t('login:errorAccessDenied'));
          return;
        }

        const urlParams = new URLSearchParams(window.location.search);
        const isPopup = urlParams.get('returnTo') === 'artemis';

        if (isPopup) {
          if (window.opener) {
            const domain = import.meta.env.VITE_DOMAIN_NAME;
            const artemisOrigin =
              import.meta.env.VITE_ARTEMIS_ORIGIN ||
              (domain ? `https://artemis.${domain}` : window.location.origin);
            window.opener.postMessage(
              { type: 'ADMIN_LOGIN_SUCCESS', accessToken: json.accessToken },
              artemisOrigin
            );
          }
          return;
        }

        setAccessToken(json.accessToken);
        window.location.replace('/');
      } else {
        setError(json.message || t('login:errorAuthFailed'));
      }
    } catch {
      setError(t('login:errorConnection'));
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Hexagon className="w-8 h-8 text-indigo-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-neutral-950 via-black to-neutral-950" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.05),transparent_50%)]" />

      <div className="absolute top-4 right-4 z-20">
        <LanguageSwitcher compact />
      </div>

      <div className="relative z-10 w-full max-w-md">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-white/5 border border-white/10 mb-6 backdrop-blur-sm">
            <Hexagon className="w-6 h-6 text-indigo-400" />
          </div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">PixelStack</h1>
          <p className="text-sm text-neutral-500 mt-2">{t('login:subtitle')}</p>
        </div>

        <div className="bg-white/[0.03] border border-white/10 rounded-2xl backdrop-blur-xl shadow-2xl">
          <form onSubmit={handleSubmit} className="p-8 space-y-6">
            {error && (
              <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl">
                <p className="text-sm text-red-400">{error}</p>
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-medium text-neutral-400 uppercase tracking-wider">{t('login:email')}</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
                <input type="email" className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all" value={email} onChange={e => setEmail(e.target.value)} required autoFocus placeholder={t('login:emailPlaceholder')} />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-neutral-400 uppercase tracking-wider">{t('login:password')}</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
                <input type={showPassword ? "text" : "password"} className="w-full pl-10 pr-12 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all" value={password} onChange={e => setPassword(e.target.value)} required placeholder={t('login:passwordPlaceholder')} />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-600 hover:text-neutral-400 transition-colors">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button type="submit" className="w-full py-3 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/20" disabled={loading}>
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                  {t('login:authenticating')}
                </span>
              ) : (
                <span className="flex items-center gap-2">{t('login:signIn')} <Arrow className="w-4 h-4" /></span>
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-neutral-700 mt-6">{t('login:footer')}</p>
      </div>
    </div>
  );
};

export default Login;
