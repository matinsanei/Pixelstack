// src/pages/NotFound.jsx — unified dark monochrome 404 (no gradients, no color).

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Home, Compass } from 'lucide-react';

const translations = {
  en: {
    subtitle: 'Nothing here.',
    description: "The page you're looking for doesn't exist or was moved. Let's get you back.",
    goBack: 'Go Back',
    backToHome: 'Dashboard',
    orExplore: 'Or explore',
    pluginHub: 'Plugins',
    toDiscover: 'to discover new tools.',
  },
  fa: {
    subtitle: 'اینجا چیزی نیست.',
    description: 'صفحه‌ای که دنبالش هستید وجود ندارد یا جابه‌جا شده. برگردیم.',
    goBack: 'بازگشت',
    backToHome: 'داشبورد',
    orExplore: 'یا کاوش کنید در',
    pluginHub: 'پلاگین‌ها',
    toDiscover: 'ابزارهای جدید کشف کنید.',
  },
};

const getLang = () => {
  // English-only for now (fa strings kept above for later).
  return 'en';
};

const NotFound = () => {
  const navigate = useNavigate();
  const t = translations[getLang()];

  return (
    <div className="relative flex items-center justify-center min-h-[70vh] bg-[#050505] overflow-hidden px-4 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-xl mx-auto text-center"
      >
        <p className="font-mono text-sm text-white/30 tracking-widest">404</p>
        <h1 className="mt-3 text-5xl sm:text-7xl font-black text-white tracking-tight select-none">
          {t.subtitle}
        </h1>
        <p className="mt-4 text-sm sm:text-base text-white/40 max-w-md mx-auto">
          {t.description}
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="group inline-flex items-center gap-2 px-5 py-2.5 bg-white/[0.04] border border-white/10 rounded-md text-sm text-white/70 font-medium hover:text-white hover:bg-white/[0.08] transition-colors"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            {t.goBack}
          </button>
          <button
            onClick={() => navigate('/')}
            className="group inline-flex items-center gap-2 px-5 py-2.5 bg-white text-black text-sm font-semibold rounded-md hover:bg-zinc-200 transition-colors"
          >
            <Home className="w-4 h-4" />
            {t.backToHome}
          </button>
        </div>

        <p className="mt-6 text-xs text-white/30">
          {t.orExplore}{' '}
          <button onClick={() => navigate('/plugins')} className="text-white/60 hover:text-white hover:underline font-medium">
            <Compass className="w-3.5 h-3.5 inline -mt-0.5" /> {t.pluginHub}
          </button>{' '}
          {t.toDiscover}
        </p>
      </motion.div>
    </div>
  );
};

export default NotFound;
