'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import Button from '@/components/ui/Button';
import Icon from '@/components/AppIcon';

// Custom animated shapes for the background
const shapes = [...Array(20)].map(() => ({
  size: Math.random() * 40 + 10,
  x: Math.random() * 100,
  y: Math.random() * 100,
  duration: Math.random() * 3 + 2,
  delay: Math.random(),
}));

export default function NotFound() {
  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-background via-background to-primary-50 px-6 py-12 sm:py-16 lg:px-8">
      {/* Animated background shapes */}
      {shapes.map((shape, i) => (
        <motion.div
          key={i}
          className="absolute opacity-20 rounded-full bg-primary-200"
          style={{
            width: shape.size,
            height: shape.size,
            left: `${shape.x}%`,
            top: `${shape.y}%`,
          }}
          animate={{
            y: [0, -20, 0],
            opacity: [0.2, 0.3, 0.2],
          }}
          transition={{
            duration: shape.duration,
            repeat: Infinity,
            delay: shape.delay,
          }}
        />
      ))}
      
      <div className="text-center relative z-10">
        {/* Animated 404 */}
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{
            type: "spring",
            stiffness: 260,
            damping: 20
          }}
          className="relative"
        >
          <motion.div 
            className="relative"
            animate={{ 
              rotateX: [0, 360],
              rotateY: [0, 360]
            }}
            transition={{
              duration: 20,
              repeat: Infinity,
              ease: "linear"
            }}
          >
            <h1 className="flex justify-center text-[180px] md:text-[220px] font-black bg-clip-text text-transparent bg-gradient-to-r from-primary-500 to-primary-700 leading-none">
              404
            </h1>
          </motion.div>
          <motion.div 
            className="absolute inset-0 flex items-center justify-center"
            animate={{ 
              rotate: [0, 10, -10, 0],
            }}
            transition={{
              duration: 4,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          >
            <Icon name="AlertTriangle" className="w-28 h-28 md:w-32 md:h-32 text-warning-500 drop-shadow-lg" />
          </motion.div>
        </motion.div>

        {/* Error message */}
        <motion.div
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="relative"
        >
          <motion.div
            animate={{ 
              scale: [1, 1.02, 1],
            }}
            transition={{
              duration: 2,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          >
            <h2 className="mt-8 text-3xl md:text-4xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-text-primary to-primary-600">
              صفحه مورد نظر پیدا نشد!
            </h2>
            <p className="mt-6 text-lg md:text-xl leading-7 text-text-secondary backdrop-blur-sm bg-white/30 p-6 rounded-xl shadow-inner max-w-2xl">
              متأسفانه صفحه‌ای که به دنبال آن هستید وجود ندارد یا جابجا شده است.
            </p>
          </motion.div>
          
          <div className="mt-8 flex items-center justify-center gap-x-6">
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Button
                as={Link}
                href="/"
                variant="primary"
                className="shadow-lg bg-gradient-to-r from-primary-500 to-primary-600 hover:from-primary-600 hover:to-primary-700"
                iconName="Home"
                iconPosition="right"
              >
                بازگشت به صفحه اصلی
              </Button>
            </motion.div>
            
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Button
                as={Link}
                href="/products"
                variant="outline"
                className="shadow-lg backdrop-blur-sm bg-white/50 hover:bg-white/70 border-primary-200"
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
