// File: src/pages/NotFound.jsx
// Description: Elegant 404 page with floating blobs, gradient typography, and smooth motion

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Home, Compass } from 'lucide-react';

const translations = {
  en: {
    subtitle: 'Lost in the Cosmos?',
    description: "The page you're looking for has drifted into a black hole or never existed. Let's navigate you back to civilization.",
    goBack: 'Go Back',
    backToHome: 'Back to Home',
    orExplore: 'Or explore',
    pluginHub: 'Plugin Hub',
    toDiscover: 'to discover new tools.',
  },
  fa: {
    subtitle: 'در فضا گم شدید؟',
    description: 'صفحه‌ای که دنبال آن هستید در سیاهچاله گم شده یا اصلاً وجود نداشته. بیایید شما را به تمدن برگردانیم.',
    goBack: 'بازگشت',
    backToHome: 'خانه',
    orExplore: 'یا کاوش کنید در',
    pluginHub: 'مرکز پلاگین‌ها',
    toDiscover: 'ابزارهای جدید کشف کنید.',
  },
};

const getLang = () => {
  const saved = localStorage.getItem('pixelstack-lang');
  if (saved) return saved;
  return navigator.language.startsWith('fa') ? 'fa' : 'en';
};

const NotFound = () => {
  const navigate = useNavigate();
  const t = translations[getLang()];

  return (
    <div className="relative flex items-center justify-center min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950 overflow-hidden px-4 sm:px-6">
      
      {/* =============== Floating Blobs =============== */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          animate={{ x: [0, 20, -20, 0], y: [0, -30, 10, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
          className="absolute top-1/4 -left-10 w-72 h-72 bg-blue-400/20 dark:bg-blue-400/10 rounded-full blur-3xl"
        />
        <motion.div
          animate={{ x: [0, -30, 40, 0], y: [0, 40, -20, 0] }}
          transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
          className="absolute bottom-1/3 -right-10 w-96 h-96 bg-purple-400/20 dark:bg-purple-400/10 rounded-full blur-3xl"
        />
        <motion.div
          animate={{ scale: [1, 1.1, 0.95, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-2/3 left-1/3 w-64 h-64 bg-teal-300/20 dark:bg-teal-300/10 rounded-full blur-2xl"
        />
      </div>

      {/* =============== Content =============== */}
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="relative z-10 w-full max-w-2xl mx-auto text-center"
      >
        {/* Giant 404 */}
        <motion.h1
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 100, delay: 0.2 }}
          className="text-[10rem] sm:text-[12rem] md:text-[14rem] font-black leading-none select-none
                     bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 
                     dark:from-blue-400 dark:via-purple-400 dark:to-indigo-400
                     bg-clip-text text-transparent opacity-90"
        >
          404
        </motion.h1>

        {/* Subtitle */}
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="mt-2 text-2xl sm:text-3xl md:text-4xl font-bold text-slate-800 dark:text-slate-100"
        >
          {t.subtitle}
        </motion.h2>

        {/* Description */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-md mx-auto"
        >
          {t.description}
        </motion.p>

        {/* Action Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4"
        >
          <button
            onClick={() => navigate(-1)}
            className="group inline-flex items-center gap-2 px-6 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl
                       text-slate-700 dark:text-slate-200 font-medium shadow-sm hover:shadow-md 
                       hover:bg-slate-50 dark:hover:bg-slate-700 transition-all duration-300"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            {t.goBack}
          </button>

          <button
            onClick={() => navigate('/')}
            className="group inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 
                       hover:from-blue-700 hover:to-purple-700 text-white font-semibold rounded-xl shadow-lg 
                       shadow-blue-500/25 hover:shadow-xl hover:shadow-purple-500/30 transition-all duration-300"
          >
            <Home className="w-4 h-4 group-hover:scale-110 transition-transform" />
            {t.backToHome}
          </button>
        </motion.div>

        {/* Optional: Explore link */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.0 }}
          className="mt-8 text-sm text-slate-500 dark:text-slate-400"
        >
          {t.orExplore}{' '}
          <button onClick={() => navigate('/plugin-dashboard')} className="text-blue-600 dark:text-blue-400 hover:underline font-medium">
            {t.pluginHub}
          </button>{' '}
          {t.toDiscover}
        </motion.p>
      </motion.div>
    </div>
  );
};

export default NotFound;