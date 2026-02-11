'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import Button from '@/components/ui/Button';
import Icon from '@/components/AppIcon';

// Simplified animated particles using SVG for better performance
const generateParticles = () => [...Array(15)].map(() => ({
  size: Math.random() * 30 + 5,
  x: Math.random() * 100,
  y: Math.random() * 100,
  duration: Math.random() * 4 + 3,
  delay: Math.random() * 2,
}));

export default function NotFound() {
  const [particles, setParticles] = useState<Array<{size: number, x: number, y: number, duration: number, delay: number}>>([]);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setParticles(generateParticles());
    setIsMounted(true);
  }, []);
  if (!isMounted) {
    return (
      <div className="min-h-screen relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-background via-background to-primary-50 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="text-center relative z-10 max-w-3xl mx-auto">
          <h1 className="text-[140px] sm:text-[180px] md:text-[240px] font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-primary-600 to-primary-400 leading-none">
            404
          </h1>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-background via-background to-primary-50 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Animated SVG background particles for lightness */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none">
        {particles.map((particle, i) => (
          <motion.circle
            key={i}
            cx={`${particle.x}%`}
            cy={`${particle.y}%`}
            r={particle.size / 2}
            fill="url(#primaryGradient)"
            initial={{ opacity: 0.1 }}
            animate={{
              cy: [`${particle.y}%`, `${particle.y - 15}%`, `${particle.y}%`],
              opacity: [0.1, 0.25, 0.1],
            }}
            transition={{
              duration: particle.duration,
              repeat: Infinity,
              delay: particle.delay,
              ease: 'easeInOut',
            }}
          />
        ))}
        <defs>
          <radialGradient id="primaryGradient" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
            <stop offset="0%" stopColor="var(--primary-300)" stopOpacity="1" />
            <stop offset="100%" stopColor="var(--primary-100)" stopOpacity="0" />
          </radialGradient>
        </defs>
      </svg>
      
      <div className="text-center relative z-10 max-w-3xl mx-auto">
        {/* Enhanced 404 with subtle glow and bounce */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 15 }}
          className="relative flex justify-center"
        >
          <motion.h1
            className="text-[140px] sm:text-[180px] md:text-[240px] font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-primary-600 to-primary-400 leading-none drop-shadow-md"
            animate={{
              y: [0, -10, 0],
              textShadow: ['0 0 0 rgba(0,0,0,0)', '0 0 20px var(--primary-300)', '0 0 0 rgba(0,0,0,0)'],
            }}
            transition={{
              duration: 3,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            404
          </motion.h1>
          <motion.div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
            animate={{
              scale: [1, 1.1, 1],
              rotate: [0, 5, -5, 0],
            }}
            transition={{
              duration: 2.5,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            <Icon name="AlertTriangle" className="w-20 h-20 sm:w-24 sm:h-24 md:w-32 md:h-32 text-warning-500 opacity-90" />
          </motion.div>
        </motion.div>

        {/* Message with fade-in and subtle pulse */}
        <motion.div
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.6 }}
        >
          <h2 className="mt-6 text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-text-primary">
            صفحه مورد نظر پیدا نشد!
          </h2>
          <p className="mt-4 text-base sm:text-lg md:text-xl leading-6 text-text-secondary max-w-xl mx-auto">
            متأسفانه صفحه‌ای که به دنبال آن هستید وجود ندارد یا جابجا شده است. بیایید به جایی بهتر برویم!
          </p>
          
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6">
            <motion.div
              whileHover={{ scale: 1.05, boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}
              whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.2 }}
            >
              <Button
                as={Link}
                href="/"
                variant="primary"
                className="w-full sm:w-auto px-6 py-3 rounded-full font-medium shadow-md hover:shadow-lg transition-shadow"
                iconName="Home"
                iconPosition="right"
              >
                بازگشت به صفحه اصلی
              </Button>
            </motion.div>
            
            <motion.div
              whileHover={{ scale: 1.05, boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}
              whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.2 }}
            >
              <Button
                as={Link}
                href="/products"
                variant="outline"
                className="w-full sm:w-auto px-6 py-3 rounded-full font-medium border-2 border-primary-300 hover:border-primary-400 transition-colors"
                iconName="ShoppingBag"
                iconPosition="right"
              >
                مشاهده محصولات
              </Button>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}