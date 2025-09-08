// src/components/page-blocks/FeatureItem.tsx

import React, { useCallback } from 'react';
import Icon from '../AppIcon';
import { motion, Variants } from 'framer-motion';

// --- Core Brand Guidelines ---
// Container: "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
// Border Radius: rounded-2xl for cards
// Shadows: shadow-md, hover:shadow-xl, transition-all duration-300
// Typography: h3 is "text-lg font-semibold"

// --- Props Type ---
interface FeatureItemProps {
  icon_name?: string;
  title: string;
  description: string;
}

// --- Phoenix (UI/UX): Animation Variants ---
const itemVariants: Variants = {
  hidden: { y: 20, opacity: 0 },
  visible: { 
    y: 0, 
    opacity: 1,
    transition: { type: 'spring', stiffness: 100 }
  }
};

// --- Oracle (A11y): Focus-visible style ---
const focusRing =
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2';

// --- Titan (Performance): Memoized Component ---
const FeatureItem: React.FC<FeatureItemProps> = React.memo(({ icon_name, title, description }) => {
  // --- Titan: Memoize icon rendering ---
  const renderIcon = useCallback(() => {
    if (!icon_name) return null;
    return (
      <div
        className="flex-shrink-0 bg-blue-100 text-blue-600 rounded-full p-3 shadow-md hover:shadow-xl transition-all duration-300 group-hover:bg-blue-200 group-hover:scale-110"
        aria-hidden="true" // Oracle: Icon is decorative
      >
        <Icon name={icon_name} size={32} />
      </div>
    );
  }, [icon_name]);

  return (
    // Oracle: Use <article> for semantic meaning, add role and aria-label
    <motion.article
      className={`group ${focusRing} max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-6 p-6 bg-white/80 rounded-2xl shadow-md hover:shadow-xl backdrop-blur-md border border-gray-200/50 transition-all duration-300`}
      variants={itemVariants}
      role="article"
      aria-label={title}
      tabIndex={0} // Oracle: Keyboard navigable
      // Phoenix: Animate on hover/tap for delight
      whileHover={{ y: -4, scale: 1.02, boxShadow: '0 8px 32px rgba(0,0,0,0.12)' }}
      whileTap={{ scale: 0.98 }}
      initial="hidden"
      animate="visible"
    >
      {/* Phoenix: Icon pops on hover, Oracle: aria-hidden */}
      {renderIcon()}
      <div className="flex-grow">
        {/* Phoenix: Card title stands out, Oracle: semantic h3 */}
        <h3 className="text-lg font-semibold text-gray-800 mb-1">{title}</h3>
        {/* Phoenix: Description is secondary, Oracle: readable */}
        <p className="text-sm text-gray-600">{description}</p>
      </div>
    </motion.article>
  );
});

FeatureItem.displayName = 'FeatureItem';

export default FeatureItem;