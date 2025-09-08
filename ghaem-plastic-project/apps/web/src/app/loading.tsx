'use client';

import { motion } from 'framer-motion';
import Icon from '@/components/AppIcon';

const loadingTexts = [
  'در حال بارگذاری...',
  'لطفاً کمی صبر کنید...',
  'در حال آماده‌سازی...',
  'چند لحظه دیگر...',
];

export default function Loading() {
  const randomText = loadingTexts[Math.floor(Math.random() * loadingTexts.length)];

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center bg-background">
      <motion.div
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{
          duration: 0.5,
          repeat: Infinity,
          repeatType: "reverse"
        }}
        className="text-primary-500"
      >
        <Icon name="Loader2" className="w-16 h-16 animate-spin" />
      </motion.div>
      
      <motion.p
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="mt-4 text-lg font-medium text-text-secondary"
      >
        {randomText}
      </motion.p>

      {/* Loading Bar */}
      <motion.div
        className="w-48 h-1 mt-6 bg-gray-200 rounded-full overflow-hidden"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
      >
        <motion.div
          className="h-full bg-primary-500"
          initial={{ width: "0%" }}
          animate={{ width: "100%" }}
          transition={{
            duration: 1.5,
            repeat: Infinity,
            ease: "easeInOut"
          }}
        />
      </motion.div>
    </div>
  );
}
