"use client";

import React from "react";
import SmartImage from '@/shared/ui/SmartImage';

interface AppImageProps {
  src: string;
  alt?: string;
  className?: string;
  [key: string]: unknown;
}

const AppImage: React.FC<AppImageProps> = ({ src, alt = "Image Name", className = "", ...props }) => {
  return <SmartImage src={src} alt={alt} className={className} {...props} />;
};

export default AppImage;