import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Lock, Mail, User, ArrowRight, ArrowLeft, Hexagon, CheckCircle, Copy, AlertTriangle } from 'lucide-react';
import LanguageSwitcher from 'components/LanguageSwitcher';
import { setAccessToken, getAccessToken } from 'services/authStore';

const API_URL = import.meta.env.VITE_ADMIN_API_URL || '';

const FirstAdmin = () => {
  const { t, i18n } = useTranslation();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [recoveryToken, setRecoveryToken] = useState('');
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(true);
  const navigate = useNavigate();
  const Arrow = i18n.dir() === 'rtl' ? ArrowLeft : ArrowRight;

  useEffect(() => {
    const checkSetup = async () => {
      try {
        const res = await fetch(`${API_URL}/api/auth/setup/status`, { credentials: 'include' });
        if (res.ok) {
          const data = await res.json();
          if (!data.setupRequired) {
            navigate('/login', { replace: true });
            return;
          }
        }
      } catch {
        // If server is down, show form anyway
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
      const res = await fetch(`${API_URL}/api/auth/setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email,
          password,
          firstName: fullName.split(' ')[0] || 'Admin',
          lastName: fullName.split(' ').slice(1).join(' ') || 'User',
        }),
      });

      const json = await res.json();

      if (json.success && json.accessToken) {
        setAccessToken(json.accessToken);
        if (json.recoveryToken) {
          setRecoveryToken(json.recoveryToken);
        } else {
          window.location.replace('/');
        }
      } else if (json.success && json.recoveryToken) {
        setRecoveryToken(json.recoveryToken);
      } else {
        setError(json.error || t('firstAdmin:errorCreate'));
      }
    } catch {
      setError(t('firstAdmin:errorConnection'));
    } finally {
      setLoading(false);
    }
  };

  const handleContinue = () => {
    const token = getAccessToken();
    if (token) {
      window.location.replace('/');
    } else {
      navigate('/login', { replace: true });
    }
  };

  const copyToken = () => {
    navigator.clipboard.writeText(recoveryToken);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Hexagon className="w-8 h-8 text-indigo-400 animate-spin" />
      </div>
    );
  }

  if (recoveryToken) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-neutral-950 via-black to-neutral-950" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(34,197,94,0.05),transparent_50%)]" />

        <div className="absolute top-4 right-4 z-20">
          <LanguageSwitcher compact />
        </div>

        <div className="relative z-10 w-full max-w-md">
          <div className="text-center mb-8">
            <CheckCircle className="w-12 h-12 text-emerald-400 mx-auto mb-4" />
            <h1 className="text-2xl font-semibold text-white">{t('firstAdmin:createdTitle')}</h1>
            <p className="text-sm text-neutral-500 mt-2">{t('firstAdmin:createdSubtitle')}</p>
          </div>

          <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-8">
            <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl mb-6 flex gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-sm text-amber-300">
                {t('firstAdmin:tokenWarning')}
              </p>
            </div>

            <div className="space-y-2 mb-6">
              <label className="block text-xs font-medium text-neutral-400 uppercase tracking-wider">{t('firstAdmin:recoveryToken')}</label>
              <div className="flex items-center gap-2">
                <code className="flex-1 p-3 bg-white/5 border border-white/10 rounded-xl text-xs text-emerald-300 font-mono break-all">
                  {recoveryToken}
                </code>
                <button onClick={copyToken} className="p-3 bg-white/5 border border-white/10 rounded-xl text-neutral-400 hover:text-white transition-colors">
                  {copied ? <CheckCircle className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button onClick={handleContinue} className="w-full py-3 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-all flex items-center justify-center gap-2">
              {t('firstAdmin:continue')} <Arrow className="w-4 h-4" />
            </button>
          </div>
        </div>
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
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-white/5 border border-white/10 mb-6">
            <Hexagon className="w-6 h-6 text-indigo-400" />
          </div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">{t('firstAdmin:title')}</h1>
          <p className="text-sm text-neutral-500 mt-2">{t('firstAdmin:subtitle')}</p>
        </div>

        <div className="bg-white/[0.03] border border-white/10 rounded-2xl backdrop-blur-xl shadow-2xl">
          <form onSubmit={handleSubmit} className="p-8 space-y-5">
            {error && (
              <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl">
                <p className="text-sm text-red-400">{error}</p>
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-medium text-neutral-400 uppercase tracking-wider">{t('firstAdmin:fullName')}</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
                <input type="text" className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all" value={fullName} onChange={e => setFullName(e.target.value)} required autoFocus placeholder={t('firstAdmin:fullNamePlaceholder')} />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-neutral-400 uppercase tracking-wider">{t('firstAdmin:email')}</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
                <input type="email" className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all" value={email} onChange={e => setEmail(e.target.value)} required placeholder={t('firstAdmin:emailPlaceholder')} />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-neutral-400 uppercase tracking-wider">{t('firstAdmin:password')}</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
                <input type={showPassword ? "text" : "password"} className="w-full pl-10 pr-12 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all" value={password} onChange={e => setPassword(e.target.value)} required placeholder={t('firstAdmin:passwordPlaceholder')} minLength={8} />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-600 hover:text-neutral-400 transition-colors">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button type="submit" className="w-full py-3 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/20" disabled={loading}>
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                  {t('firstAdmin:creating')}
                </span>
              ) : (
                <span className="flex items-center gap-2">{t('firstAdmin:createAdmin')} <Arrow className="w-4 h-4" /></span>
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-neutral-700 mt-6">{t('firstAdmin:footer')}</p>
      </div>
    </div>
  );
};

export default FirstAdmin;
