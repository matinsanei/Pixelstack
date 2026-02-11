import React, { memo } from 'react';
import Icon from '../AppIcon';
import { motion, Variants } from 'framer-motion';

// ============================================================================
// Types
// ============================================================================

interface FeatureItemProps {
  id: string | number;
  icon_name?: string;
  title: string;
  description: string;
}

interface FeatureGridProps {
  title?: string; // اگر عنوانی در استرپی ست شده باشد
  
  // انواع مختلف نام‌گذاری که ممکنه استرپی بفرسته
  feature_items?: FeatureItemProps[];
  items?: FeatureItemProps[];
  FeatureItem?: FeatureItemProps[]; // نام‌گذاری بر اساس اسم کامپوننت

  [key: string]: unknown; // استفاده از unknown بهتر از any برای ایمن‌تر کردن پراپ‌های اضافه
}

// ============================================================================
// Animation Variants
// ============================================================================

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { 
      staggerChildren: 0.15, // هر آیتم با تاخیر 0.15s ظاهر می‌شود
      delayChildren: 0.2
    }
  }
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 30 },
  visible: { 
    opacity: 1, 
    y: 0,
    transition: { type: "spring", stiffness: 50, damping: 20 }
  }
};

// ============================================================================
// Sub-Component: Single Card
// ============================================================================

const FeatureCard: React.FC<FeatureItemProps> = ({ icon_name, title, description }) => (
  <motion.div 
    variants={itemVariants} // 👈 حیاتی: اتصال انیمیشن فرزند به پدر
    className="
      h-full flex flex-col items-center text-center 
      p-6 rounded-3xl 
      bg-white/90 backdrop-blur-md 
      shadow-lg hover:shadow-2xl 
      border border-gray-100 hover:border-blue-100
      transition-all duration-300 transform hover:-translate-y-2
    "
  >
    {/* آیکون */}
    {icon_name && (
      <div className="
        w-16 h-16 mb-4 rounded-2xl 
        flex items-center justify-center 
        bg-blue-50 text-blue-600 
        shadow-sm
        transition-all duration-500
        group-hover:bg-blue-600 group-hover:text-white group-hover:rotate-6
      ">
        <Icon name={icon_name} size={32} />
      </div>
    )}

    {/* محتوا */}
    <h3 className="text-lg font-bold text-gray-800 mb-2">{title}</h3>
    <p className="text-sm text-gray-500 leading-relaxed">{description}</p>
  </motion.div>
);

// ============================================================================
// Main Component
// ============================================================================

const FeatureGrid: React.FC<FeatureGridProps> = ({ feature_items, items, FeatureItem, title, ...props }) => {
  // 1. نرمال‌سازی دیتا: پیدا کردن آرایه از هر اسمی که ممکن است داشته باشد
  const dataList = feature_items || items || FeatureItem || props.features || [];

  // گارد امنیتی
  if (!Array.isArray(dataList) || dataList.length === 0) {
    return null;
  }

  return (
    // کلاس -mt-24 باعث می‌شود این سکشن روی سکشن قبلی (Hero) بیفتد
    // z-10 باعث می‌شود بالاتر از Hero قرار بگیرد
    <section className="relative z-20 -mt-24 mb-16 px-4">
      <div className="max-w-7xl mx-auto">
        
        {/* رندر تایتل اگر وجود داشته باشد (اختیاری) */}
        {title && (
          <div className="mb-8 text-center bg-white/80 inline-block px-6 py-2 rounded-full shadow-sm backdrop-blur">
            <h2 className="text-xl font-bold text-gray-800">{title}</h2>
          </div>
        )}

        <motion.div 
            className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6"
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
        >
          {dataList.map((item) => (
            // دقت کن: اینجا {...item} تمام فیلدها را مستقیم به کامپوننت فرزند می‌دهد
            <FeatureCard 
              key={item.id} 
              {...item} 
            />
          ))}
        </motion.div>
      </div>
    </section>
  );
};

export default memo(FeatureGrid);