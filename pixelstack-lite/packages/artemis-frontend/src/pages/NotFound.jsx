import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';

const NotFound = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();

  useEffect(() => {
    const timer = setTimeout(() => navigate('/'), 3000);
    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="flex items-center justify-center min-h-screen bg-[#050505] px-4">
      <div className="w-full max-w-md text-center">
        <div className="w-16 h-16 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto mb-6">
          <AlertTriangle className="w-8 h-8 text-white/20" />
        </div>
        <h1 className="text-6xl font-bold text-white/10 mb-2">404</h1>
        <h2 className="text-xl font-semibold text-white/80 mb-3">{t('notFound.title')}</h2>
        <p className="text-sm text-white/40 mb-8">
          {t('notFound.description')}
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="px-5 py-2.5 bg-white/[0.04] border border-white/[0.08] rounded-lg text-white/70 hover:text-white hover:bg-white/[0.08] transition-colors text-sm"
          >
            {t('notFound.goBack')}
          </button>
          <button
            onClick={() => navigate('/')}
            className="px-5 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors text-sm font-medium"
          >
            {t('notFound.home')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
