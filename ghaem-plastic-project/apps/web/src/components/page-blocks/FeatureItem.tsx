"use client";

import React from 'react';
import { motion, Variants } from 'framer-motion';
import Icon from '../AppIcon';

// Local small item component (was incorrectly importing itself)
const FeatureItem: React.FC<{
  icon_name?: string;
  title: string;
  description: string;
}> = ({ icon_name, title, description }) => (
  <div className="text-center group p-4 bg-white/80 backdrop-blur-md rounded-2xl shadow-md hover:shadow-xl border border-gray-200/50 transition-all duration-300 h-full flex flex-col justify-center">
    {icon_name && (
      <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3 shadow-md transition-all duration-300 group-hover:bg-blue-200 group-hover:scale-110">
        <Icon name={icon_name} size={28} className="text-blue-600" />
      </div>
    )}
    <h3 className="text-lg font-semibold text-gray-800 mb-1">{title}</h3>
    <p className="text-sm text-gray-600">{description}</p>
  </div>
);

// ============================================================================
// Types
// ============================================================================

interface FeatureData {
  id: string | number;
  icon_name: string; // نام آیکون (مثلا "Truck", "Shield", etc)
  title: string;
  description: string;
}

interface IconGridProps {
  // این نام‌ها باید با فیلدهای Strapi یکی باشن
  title?: string;      // تیتر کل سکشن (اختیاری)
  subtitle?: string;   // توضیحات زیر تیتر (اختیاری)
  IconItem?: FeatureData[]; // آرایه آیتم‌ها از استرپی
}

// ============================================================================
// Animation Variants (برای اجرای نوبتی انیمیشن‌ها)
// ============================================================================

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.15, // هر آیتم با 0.15 ثانیه تاخیر نسبت به قبلی ظاهر میشه
      delayChildren: 0.1
    }
  }
};

// ============================================================================
// Main Component
// ============================================================================

const IconGrid: React.FC<IconGridProps> = ({ title, subtitle, IconItem = [] }) => {
  // گارد امنیتی: اگر لیستی وجود نداشت، سکشن خالی رندر نشه
  if (!IconItem || IconItem.length === 0) {
    return null;
  }

  return (
    <section className="w-full py-12 bg-gray-50/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header Section (Title & Subtitle) */}
        {(title || subtitle) && (
          <div className="text-center mb-10 max-w-3xl mx-auto">
            {title && (
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3 tracking-tight">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-gray-500 text-sm md:text-base leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>
        )}

        {/* Grid Section */}
        <motion.div 
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 lg:gap-8"
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-50px" }} // انیمیشن فقط یکبار اجرا بشه
        >
          {IconItem.map((item) => (
            <div key={item.id} className="h-full">
              {/* استفاده از کامپوننت خودت */}
              <FeatureItem 
                icon_name={item.icon_name} 
                title={item.title} 
                description={item.description} 
              />
            </div>
          ))}
        </motion.div>

      </div>
    </section>
  );
};

// Memoize for Titan-level performance
export default React.memo(IconGrid);