import React, { memo } from 'react';
import Icon from "@/shared/ui/AppIcon";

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
  <div className="cms-card cms-reveal-fade h-full flex flex-col items-center text-center p-6">
    {icon_name && (
      <div className="cms-icon-box mb-4">
        <Icon name={icon_name} size={32} />
      </div>
    )}
    <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100 mb-2">{title}</h3>
    <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">{description}</p>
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
    <section className="relative z-20 -mt-24 mb-16 cms-section" style={{ paddingTop: 0, paddingBottom: 0 }}>
      <div className="cms-container">
        {title && (
          <div className="cms-header">
            <h2 className="cms-header-title">{title}</h2>
          </div>
        )}
        <div className="cms-grid-4">
          {dataList.map((item) => (
            <FeatureCard key={item.id} {...item} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default memo(FeatureGrid);