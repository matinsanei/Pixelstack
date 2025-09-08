import React from 'react';

import Icon from '../AppIcon';
import { motion, Variants } from 'framer-motion';

// تعریف نوع برای آیتم ویژگی
interface FeatureItemData {
  id: string | number;
  data: {
    icon_name?: string;
    title: string;
    description: string;
  };
}

// تعریف نوع برای پراپ‌های کامپوننت
interface FeatureGridProps {
  title: string;
  feature_items?: FeatureItemData[];
}

// کامپوننت کوچک برای نمایش هر آیتم
const FeatureItem: React.FC<FeatureItemData['data']> = ({ icon_name, title, description }) => (
  <div className="text-center group p-4 bg-white/80 backdrop-blur-md rounded-2xl shadow-md hover:shadow-xl border border-gray-200/50 transition-all duration-300">
    {/* ✅ حل مشکل: قبل از رندر کامپوننت Icon، از وجود icon_name مطمئن می‌شویم */}
    {icon_name && (
      <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3 shadow-md transition-all duration-300 group-hover:bg-blue-200 group-hover:scale-110">
        <Icon name={icon_name} size={32} className="text-blue-600" />
      </div>
    )}
    <h3 className="text-lg font-semibold text-gray-800 mb-1">{title}</h3>
    <p className="text-sm text-gray-600">{description}</p>
  </div>
);

// کامپوننت اصلی
const FeatureGrid: React.FC<FeatureGridProps> = ({ feature_items = [] }) => {
  if (!feature_items || feature_items.length === 0) {
    return null;
  }
  
  // ✅ حل مشکل: تعریف صریح نوع containerVariants به عنوان Variants
  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  return (
    <section className="relative z-10 -mt-24 rounded-3xl shadow-md hover:shadow-xl transition-all duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div 
            className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6"
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
        >
          {feature_items.map((item) => (
            <FeatureItem key={item.id} {...item.data} />
          ))}
        </motion.div>
      </div>
    </section>
  );
};

export default FeatureGrid;