import React from "react";
import Icon from "@/shared/ui/AppIcon";

/**
 * Feature item row — hairline-separated editorial craft promise.
 * Safe under prefers-reduced-motion (never traps content at opacity-0).
 */
const FeatureItem: React.FC<{
  icon_name?: string;
  title: string;
  description: string;
}> = ({ icon_name, title, description }) => (
  <div className="group py-6 border-b border-hairline h-full flex items-start gap-4 text-start transition-colors duration-200">
    {icon_name && (
      <div className="w-10 h-10 shrink-0 flex items-center justify-center text-brass mt-0.5">
        <Icon name={icon_name} size={22} className="stroke-[1.25]" />
      </div>
    )}
    <div className="min-w-0">
      <h3 className="text-base sm:text-lg font-semibold text-forest-ink rtl:tracking-normal mb-1">
        {title}
      </h3>
      <p className="text-sm leading-[1.7] text-muted-olive">{description}</p>
    </div>
  </div>
);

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

const IconGrid: React.FC<IconGridProps> = ({
  title,
  subtitle,
  IconItem = [],
}) => {
  if (!IconItem || IconItem.length === 0) return null;

  return (
    <section className="w-full py-12 sm:py-16 bg-ivory">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        {(title || subtitle) && (
          <div className="text-start mb-8 max-w-2xl">
            {title && (
              <h2 className="font-heading text-2xl sm:text-3xl font-bold text-forest-ink rtl:tracking-normal mb-2">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-muted-olive text-sm sm:text-base leading-[1.7]">
                {subtitle}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 border-t border-hairline">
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

export default IconGrid;