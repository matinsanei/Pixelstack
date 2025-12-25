import React, { useState } from 'react';
import { useAuth } from './AuthContext';

const MASKED = '********';

export const LoginPage: React.FC<{ onSuccess?: () => void }> = ({ onSuccess }) => {
  const { signIn, lockedUntil } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockedUntil && Date.now() < lockedUntil) {
      setError(`Locked until ${new Date(lockedUntil).toLocaleTimeString()}`);
      return;
    }
    if (!username || !password) {
      setError('Username and password are required.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const res = await signIn(username.trim(), password);
      if (res.ok) {
        setUsername('');
        setPassword('');
        // invoke onSuccess and rely on auth-change handler to navigate to pending route
        onSuccess?.();
      } else {
        setError(res.message || 'Invalid credentials');
      }
    } catch (e) {
      setError('Unexpected error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="w-full max-w-md glass-card p-6">
        <h2 className="text-2xl font-bold text-white mb-4">Admin Login</h2>
        <p className="text-sm text-gray-400 mb-4">This area is protected. Enter admin credentials to continue.</p>
        <form onSubmit={handleSubmit}>
          <label className="block text-sm text-gray-300 mb-2">Username</label>
          <input value={username} onChange={(e) => setUsername(e.target.value)} className="w-full p-3 rounded bg-gray-800 text-white mb-4" autoComplete="username" />

          <label className="block text-sm text-gray-300 mb-2">Password</label>
          <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" className="w-full p-3 rounded bg-gray-800 text-white mb-4" autoComplete="current-password" />

          <div className="flex items-center gap-3">
            <button type="submit" disabled={isSubmitting} className="bg-primary text-white px-4 py-2 rounded">{isSubmitting ? 'Signing in...' : 'Sign in'}</button>
            <button type="button" onClick={() => { setUsername(''); setPassword(''); }} className="bg-gray-700 text-white px-4 py-2 rounded">Clear</button>
            <div className="ml-auto text-xs text-gray-400">Password is never displayed</div>
          </div>

          {error && <div className="mt-4 text-sm text-danger-100 bg-gradient-danger/10 p-3 rounded">{error}</div>}
        </form>

        <div className="mt-4 text-xs text-gray-500">
          <strong>Mock creds:</strong> <code>admin</code> / <code>ignite123</code> (development only)
        </div>
      </div>
    </div>
  );
};
