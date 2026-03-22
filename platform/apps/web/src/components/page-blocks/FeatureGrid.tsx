import React, { memo } from 'react';
import Icon from '../AppIcon';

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
  title?: string; // Optional title from Strapi

  // Different possible field names Strapi may send
  feature_items?: FeatureItemProps[];
  items?: FeatureItemProps[];
  FeatureItem?: FeatureItemProps[]; // Component-name-based variant

  [key: string]: unknown; // Safer than 'any' for unknown extra props
}

// ============================================================================
// Sub-Component: Single Card
// ============================================================================

const FeatureCard: React.FC<FeatureItemProps> = ({ icon_name, title, description }) => (
  <div 
    className="
      h-full flex flex-col items-center text-center 
      p-6 rounded-3xl 
      bg-white/90 backdrop-blur-md 
      shadow-lg hover:shadow-2xl 
      border border-gray-100 hover:border-blue-100
      transition-all duration-300 transform hover:-translate-y-2
      opacity-0 animate-fade-in
    "
  >
    {/* Icon */}
    {icon_name && (
      <div
        className="
          w-16 h-16 mb-4 rounded-2xl 
          flex items-center justify-center 
          bg-blue-50 text-blue-600 
          shadow-sm
          transition-all duration-500
          group-hover:bg-blue-600 group-hover:text-white group-hover:rotate-6
        "
      >
        <Icon name={icon_name} size={32} />
      </div>
    )}

    {/* Content */}
    <h3 className="text-lg font-bold text-gray-800 mb-2">{title}</h3>
    <p className="text-sm text-gray-500 leading-relaxed">{description}</p>
  </div>
);

// ============================================================================
// Main Component
// ============================================================================

const FeatureGrid: React.FC<FeatureGridProps> = ({ feature_items, items, FeatureItem, title, ...props }) => {
  // 1. Data normalization: Pick the first valid array Strapi may send
  const dataList =
    feature_items ||
    items ||
    FeatureItem ||
    (Array.isArray(props.features) ? props.features : []) ||
    [];

  // Safety guard
  if (!Array.isArray(dataList) || dataList.length === 0) {
    return null;
  }

  return (
    // '-mt-24' positions this section overlapping the previous (e.g., Hero)
    // 'z-20' ensures it renders above the previous layer
    <section className="relative z-20 -mt-24 mb-16 px-4">
      <div className="max-w-7xl mx-auto">
        
        {/* Optional title */}
        {title && (
          <div className="mb-8 text-center bg-white/80 inline-block px-6 py-2 rounded-full shadow-sm backdrop-blur">
            <h2 className="text-xl font-bold text-gray-800">{title}</h2>
          </div>
        )}

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {dataList.map((item) => (
            <FeatureCard 
              key={item.id}
              {...item}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default memo(FeatureGrid);