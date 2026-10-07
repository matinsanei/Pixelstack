import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const SplashScreen = ({ onComplete }) => {
  const [exit, setExit] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setExit(true), 2000);
    const gauge = setInterval(() => {
      setProgress((p) => (p >= 100 ? 100 : p + Math.random() * 18));
    }, 160);
    return () => {
      clearTimeout(timer);
      clearInterval(gauge);
    };
  }, []);

  return (
    <AnimatePresence onExitComplete={onComplete}>
      {!exit && (
        <motion.div
          key="splash"
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#050505]"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.5, ease: 'easeInOut' } }}
        >
          <motion.img
            src="/artemis-logo.png"
            alt="Artemis"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="w-24 h-24 object-contain mb-6"
          />

          <motion.h1
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.4 }}
            className="text-3xl font-bold tracking-tight text-white mb-2"
          >
            Artemis
          </motion.h1>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.4 }}
            className="text-xs text-white/40 uppercase tracking-[0.25em] mb-10"
          >
            Visual Development Platform
          </motion.p>

          <div className="w-44 h-px bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-white transition-[width] duration-150"
              style={{ width: `${Math.min(progress, 100)}%` }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SplashScreen;
