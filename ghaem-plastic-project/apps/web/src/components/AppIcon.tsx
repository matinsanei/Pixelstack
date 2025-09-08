"use client";

import React from "react";
import { getIcon } from "@/icon-library";
import { LucideIcon } from "lucide-react";

interface AppIconProps {
  name: string;
  size?: number;
  color?: string;
  strokeWidth?: number;
  className?: string;
}

const AppIcon: React.FC<AppIconProps> = ({
  name,
  size = 24,
  color = "currentColor",
  strokeWidth = 2,
  className = "",
}) => {
  const IconComponent: LucideIcon | null = getIcon(name);

  if (!IconComponent) {
    console.warn(`Icon "${name}" component not found in the library.`);
    return null;
  }

  return <IconComponent size={size} color={color} strokeWidth={strokeWidth} className={className} />;
};

export default AppIcon;