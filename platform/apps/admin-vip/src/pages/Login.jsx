import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Footer from '../components/ui/Footer';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const url = import.meta.env.VITE_API_URL;
      const query = `mutation TokenAuth($email: String!, $password: String!) {\n  tokenCreate(email: $email, password: $password) {\n    token\n    errors { field message }\n  }\n}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          variables: { email, password }
        })
      });
      const json = await res.json();
      const token = json?.data?.tokenCreate?.token;
      const errors = json?.data?.tokenCreate?.errors;
      if (token) {
        localStorage.setItem('saleor_token', token);
        window.location.replace('/admin-panel/');
      } else {
        setError(errors?.map(e => e.message).join(', ') || 'Login failed');
      }
    } catch (err) {
      setError('Error connecting to server');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="bg-surface border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-16">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm">PS</span>
              </div>
              <div>
                <h1 className="text-lg font-semibold text-text-primary">PixelStack</h1>
                <p className="text-xs text-text-secondary">Enterprise Dashboard</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-12 pb-8">
        <div className="w-full max-w-sm">
          <div className="text-center mb-8">
            <h1 className="text-2xl font-bold text-text-primary mb-2 persian-font">ورود به پنل مدیریت</h1>
            <p className="text-sm text-text-secondary persian-font">اطلاعات خود را وارد کنید</p>
          </div>

          <div className="bg-surface rounded-lg border border-border shadow-sm">
            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              {error && (
                <div className="p-3 bg-error-light border border-error rounded-md">
                  <p className="text-sm text-error">{error}</p>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-text-primary mb-1.5 persian-font">
                  ایمیل
                </label>
                <input
                  type="email"
                  className="w-full px-3 py-2 border border-border rounded-md text-sm text-text-primary placeholder:text-text-muted bg-background focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-shadow persian-font"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  autoFocus
                  placeholder="name@company.com"
                  dir="ltr"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-text-primary mb-1.5 persian-font">
                  رمز عبور
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    className="w-full pl-3 pr-10 py-2 border border-border rounded-md text-sm text-text-primary placeholder:text-text-muted bg-background focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-shadow persian-font"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    placeholder="رمز عبور"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-0 inset-y-0 px-3 flex items-center text-text-secondary hover:text-text-primary transition-colors"
                  >
                    {showPassword ? (
                      <span>🙈</span>
                    ) : (
                      <span>👁️</span>
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-primary hover:bg-primary-hover text-white text-sm font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed persian-font"
                disabled={loading}
              >
                {loading ? 'در حال ورود...' : 'ورود'}
              </button>
            </form>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Login;
