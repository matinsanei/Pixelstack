'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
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
          <circle
            key={i}
            cx={`${particle.x}%`}
            cy={`${particle.y}%`}
            r={particle.size / 2}
            fill="url(#primaryGradient)"
            className="opacity-10 animate-float"
            style={{ animationDuration: `${particle.duration}s`, animationDelay: `${particle.delay}s` }}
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
        <div className="relative flex justify-center opacity-0 animate-scale-in">
          <h1
            className="text-[140px] sm:text-[180px] md:text-[240px] font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-primary-600 to-primary-400 leading-none drop-shadow-md animate-bounce-slow"
          >
            404
          </h1>
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-wiggle"
          >
            <Icon name="AlertTriangle" className="w-20 h-20 sm:w-24 sm:h-24 md:w-32 md:h-32 text-warning-500 opacity-90" />
          </div>
        </div>

        {/* Message with fade-in and subtle pulse */}
        <div className="opacity-0 animate-fade-in animation-delay-300">
          <h2 className="mt-6 text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-text-primary">
            صفحه مورد نظر پیدا نشد!
          </h2>
          <p className="mt-4 text-base sm:text-lg md:text-xl leading-6 text-text-secondary max-w-xl mx-auto">
            متأسفانه صفحه‌ای که به دنبال آن هستید وجود ندارد یا جابجا شده است. بیایید به جایی بهتر برویم!
          </p>
          
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6">
            <div className="hover:scale-105 active:scale-98 transition-transform">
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
            </div>
            
            <div className="hover:scale-105 active:scale-98 transition-transform">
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
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}