'use client';

import React from 'react';
import Icon from '@/components/AppIcon';

interface AppIconProps {
  icon: string;
  size?: number;
  color?: string;
  strokeWidth?: number;
  className?: string;
}

/**
 * Thin wrapper around the root AppIcon that accepts an `icon` prop
 * (used by recommendation / product-detail components) and forwards
 * it as the `name` prop expected by the underlying component.
 */
export const AppIcon: React.FC<AppIconProps> = ({
  icon,
  size,
  color,
  strokeWidth,
  className,
}) => {
  return (
    <Icon
      name={icon}
      size={size}
      color={color}
      strokeWidth={strokeWidth}
      className={className}
    />
  );
};

export default AppIcon;
