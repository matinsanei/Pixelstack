import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import BorderGlow from '../components/BorderGlow';

const NotFound = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => navigate('/'), 15000);
    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center p-4">
      <BorderGlow
        animated={true}
        edgeSensitivity={30}
        glowColor="260 80 70"
        backgroundColor="#120F17"
        borderRadius={24}
        glowRadius={40}
        glowIntensity={1.2}
        coneSpread={25}
        colors={['#6366f1', '#a855f7', '#38bdf8']}
      >
        <div className="text-center px-12 py-16">
          <div className="text-7xl font-bold text-white/[0.06] mb-4 select-none">404</div>
          <h1 className="text-xl font-medium text-white mb-2">Page not found</h1>
          <p className="text-neutral-500 text-sm mb-8 max-w-xs mx-auto leading-relaxed">
            This page doesn't exist or has been moved. Redirecting to dashboard...
          </p>
          <button
            onClick={() => navigate('/')}
            className="px-6 py-2.5 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-colors"
          >
            Go to Dashboard
          </button>
        </div>
      </BorderGlow>
    </div>
  );
};

export default NotFound;
