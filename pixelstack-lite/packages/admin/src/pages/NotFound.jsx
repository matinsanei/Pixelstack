import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const NotFound = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => navigate('/'), 5000);
    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4">
      <div className="text-center">
        <div className="text-8xl font-bold text-white/[0.08] mb-6 select-none">404</div>
        <h1 className="text-xl font-medium text-white mb-2">Page not found</h1>
        <p className="text-neutral-500 text-sm mb-8 max-w-sm mx-auto">
          This page doesn't exist or has been moved. Redirecting to dashboard...
        </p>
        <button
          onClick={() => navigate('/')}
          className="px-6 py-2.5 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-colors"
        >
          Go to Dashboard
        </button>
      </div>
    </div>
  );
};

export default NotFound;
