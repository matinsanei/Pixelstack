import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      // Saleor GraphQL endpoint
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
        // رفرش کامل صفحه برای اطمینان از مقداردهی Apollo و روتینگ
        window.location.replace('/');
      } else {
        setError(errors?.map(e => e.message).join(', ') || 'ورود ناموفق بود');
      }
    } catch (err) {
      setError('خطا در ارتباط با سرور');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <form onSubmit={handleSubmit} className="bg-surface p-8 rounded-lg shadow-md w-full max-w-sm border border-border">
        <h2 className="text-2xl font-bold mb-6 text-center text-primary">ورود به پنل مدیریت</h2>
        {error && <div className="mb-4 text-error text-sm text-center">{error}</div>}
        <div className="mb-4">
          <label className="block text-text-secondary mb-1">ایمیل</label>
          <input
            type="email"
            className="w-full px-3 py-2 rounded border border-border bg-background-100 text-text-primary placeholder:text-text-secondary focus:outline-none focus:ring-2 focus:ring-primary"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            autoFocus
            placeholder="ایمیل خود را وارد کنید"
            dir="ltr"
          />
        </div>
        <div className="mb-6">
          <label className="block text-text-secondary mb-1">رمز عبور</label>
          <input
            type="password"
            className="w-full px-3 py-2 rounded border border-border bg-background-100 text-text-primary placeholder:text-text-secondary focus:outline-none focus:ring-2 focus:ring-primary"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            placeholder="رمز عبور را وارد کنید"
            dir="ltr"
          />
        </div>
        <button
          type="submit"
          className="w-full btn-primary py-2 rounded font-bold text-lg disabled:opacity-60"
          disabled={loading}
        >
          {loading ? (
            <span className="flex items-center justify-center">
              <span className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin ml-2"></span>
              در حال ورود...
            </span>
          ) : 'ورود'}
        </button>
      </form>
    </div>
  );
};

export default Login;
