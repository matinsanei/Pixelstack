import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, ArrowRight, Hexagon, Key, Copy, Check, AlertTriangle } from 'lucide-react';
import { setAccessToken } from 'services/authStore';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetStep, setResetStep] = useState(1);
  const [resetMessage, setResetMessage] = useState('');
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const navigate = useNavigate();

  const API_URL = import.meta.env.VITE_ADMIN_API_URL || 'http://api.pixelstack.cloud';

  useEffect(() => {
    const checkSetup = async () => {
      try {
        const res = await fetch(`${API_URL}/api/auth/setup/status`);
        const data = await res.json();
        if (data.success && data.setupRequired) {
          navigate('/first-admin');
        }
      } catch {
        // If API is unreachable, show login anyway
      }
    };
    checkSetup();
  }, [navigate, API_URL]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, deviceId: navigator.userAgent })
      });

      const json = await res.json();

      if (json.success && json.accessToken) {
        const urlParams = new URLSearchParams(window.location.search);
        const isPopup = urlParams.get('returnTo') === 'artemis';

        if (isPopup) {
          if (window.opener) {
            window.opener.postMessage({ type: 'ADMIN_LOGIN_SUCCESS', accessToken: json.accessToken }, '*');
          }
          return;
        }

        setAccessToken(json.accessToken);
        window.location.replace('/');
      } else {
        setError(json.message || 'Authentication failed. Please check your credentials.');
      }
    } catch (err) {
      setError('Unable to connect to server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetRequest = async (e) => {
    e.preventDefault();
    setResetMessage('');
    setError('');
    setResetStep(2);
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setResetMessage('');
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/auth/setup/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail, recoveryToken: resetToken, newPassword }),
      });

      const json = await res.json();

      if (res.ok && json.success) {
        setResetMessage('Password reset successfully. You can now sign in.');
        setShowReset(false);
        setResetStep(1);
        setEmail(resetEmail);
        setPassword('');
      } else {
        setError(json.error || 'Password reset failed.');
      }
    } catch {
      setError('Unable to connect to server.');
    } finally {
      setLoading(false);
    }
  };

  if (showReset) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-neutral-950 via-black to-neutral-950" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.05),transparent_50%)]" />

        <div className="relative z-10 w-full max-w-md">
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-white/5 border border-white/10 mb-6">
              <Key className="w-6 h-6 text-amber-400" />
            </div>
            <h1 className="text-2xl font-semibold text-white tracking-tight">Reset Password</h1>
            <p className="text-sm text-neutral-500 mt-2">Use your recovery token to reset your password</p>
          </div>

          <div className="bg-white/[0.03] border border-white/10 rounded-2xl backdrop-blur-xl shadow-2xl">
            <form onSubmit={handleResetSubmit} className="p-8 space-y-5">
              {error && (
                <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl">
                  <p className="text-sm text-red-400">{error}</p>
                </div>
              )}

              <div className="space-y-2">
                <label className="block text-xs font-medium text-neutral-400 uppercase tracking-wider">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
                  <input type="email" className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all" value={resetEmail} onChange={e => setResetEmail(e.target.value)} required placeholder="admin@example.com" />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-neutral-400 uppercase tracking-wider">Recovery Token</label>
                <div className="relative">
                  <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
                  <input type="text" className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all" value={resetToken} onChange={e => setResetToken(e.target.value)} required placeholder="Paste your recovery token" />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-neutral-400 uppercase tracking-wider">New Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
                  <input type="password" className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all" value={newPassword} onChange={e => setNewPassword(e.target.value)} required placeholder="Min 8 characters" />
                </div>
              </div>

              <button type="submit" className="w-full py-3 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/20" disabled={loading}>
                {loading ? 'Resetting...' : 'Reset Password'}
              </button>
            </form>
          </div>

          <p className="text-center mt-6">
            <button onClick={() => { setShowReset(false); setError(''); }} className="text-xs text-neutral-500 hover:text-neutral-300 transition-colors">
              Back to Sign In
            </button>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-neutral-950 via-black to-neutral-950" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.05),transparent_50%)]" />

      <div className="relative z-10 w-full max-w-md">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-white/5 border border-white/10 mb-6 backdrop-blur-sm">
            <Hexagon className="w-6 h-6 text-indigo-400" />
          </div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">PixelStack</h1>
          <p className="text-sm text-neutral-500 mt-2">Enterprise Administration Console</p>
        </div>

        <div className="bg-white/[0.03] border border-white/10 rounded-2xl backdrop-blur-xl shadow-2xl">
          <form onSubmit={handleSubmit} className="p-8 space-y-6">
            {error && (
              <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl">
                <p className="text-sm text-red-400">{error}</p>
              </div>
            )}

            {resetMessage && (
              <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-xl">
                <p className="text-sm text-green-400">{resetMessage}</p>
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-medium text-neutral-400 uppercase tracking-wider">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
                <input type="email" className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all" value={email} onChange={e => setEmail(e.target.value)} required autoFocus placeholder="admin@company.com" />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-neutral-400 uppercase tracking-wider">Password</label>
                <button type="button" onClick={() => setShowReset(true)} className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors">
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
                <input type={showPassword ? "text" : "password"} className="w-full pl-10 pr-12 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all" value={password} onChange={e => setPassword(e.target.value)} required placeholder="••••••••••••" />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-600 hover:text-neutral-400 transition-colors">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button type="submit" className="w-full py-3 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/20" disabled={loading}>
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                  Authenticating...
                </span>
              ) : (
                <span className="flex items-center gap-2">Sign In <ArrowRight className="w-4 h-4" /></span>
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-neutral-700 mt-6">PixelStack Enterprise</p>
      </div>
    </div>
  );
};

export default Login;
