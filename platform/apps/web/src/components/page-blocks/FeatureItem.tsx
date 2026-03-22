"use client";

import React from "react";
import Icon from "../AppIcon";

/**
 * Feature item card — rendered inside the grid.
 * Clean, isolated, and animation-safe for enterprise UI components.
 */
const FeatureItem: React.FC<{
  icon_name?: string;
  title: string;
  description: string;
}> = ({ icon_name, title, description }) => (
  <div className="text-center group p-4 bg-white/80 backdrop-blur-md rounded-2xl shadow-md hover:shadow-xl border border-gray-200/50 transition-all duration-300 h-full flex flex-col justify-center opacity-0 animate-fade-in">
    {icon_name && (
      <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3 shadow-md transition-all duration-300 group-hover:bg-blue-200 group-hover:scale-110">
        <Icon name={icon_name} size={28} className="text-blue-600" />
      </div>
    )}

    <h3 className="text-lg font-semibold text-gray-800 mb-1">{title}</h3>
    <p className="text-sm text-gray-600">{description}</p>
  </div>
);

// Types
interface FeatureData {
  id: string | number;
  icon_name: string;
  title: string;
  description: string;
}

interface IconGridProps {
  title?: string;
  subtitle?: string;
  IconItem?: FeatureData[];
}

/**
 * IconGrid Component
 * Enterprise-grade section renderer for feature/service highlights.
 * Includes defensive guards and supports Strapi-driven content structures.
 */
const IconGrid: React.FC<IconGridProps> = ({
  title,
  subtitle,
  IconItem = [],
}) => {
  // Defensive guard — do not render empty sections.
  if (!IconItem || IconItem.length === 0) return null;

  return (
    <section className="w-full py-12 bg-gray-50/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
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

        {/* Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 lg:gap-8">
          {IconItem.map((item) => (
            <div key={item.id} className="h-full">
              <FeatureItem
                icon_name={item.icon_name}
                title={item.title}
                description={item.description}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default React.memo(IconGrid);