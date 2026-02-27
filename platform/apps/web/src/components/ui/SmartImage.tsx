"use client";

import React, { useState } from "react";
import { logger } from '@/lib/logger';
import Image, { ImageProps } from "next/image";

const NO_IMAGE_SRC = "/images/placeholder.png";

interface SmartImageProps extends Omit<ImageProps, 'src' | 'alt'> {
  src?: string | null;
  alt?: string;
  objectFit?: 'contain' | 'cover' | 'fill' | 'none' | 'scale-down';
} 

const SmartImage: React.FC<SmartImageProps> = ({
  src: initialSrc,
  alt = "تصویر محصول",
  className = "",
  objectFit = "cover",
  onLoad,
  ...props
}) => {
  const [currentSrc, setCurrentSrc] = useState<string>(initialSrc || NO_IMAGE_SRC);

  const handleError = () => {
    logger.log('[SmartImage] Image load failed, falling back to:', NO_IMAGE_SRC);
    setCurrentSrc(NO_IMAGE_SRC);
  };

  const objectFitClass = objectFit === 'contain' ? 'object-contain' : 
                         objectFit === 'cover' ? 'object-cover' :
                         objectFit === 'fill' ? 'object-fill' :
                         objectFit === 'none' ? 'object-none' :
                         'object-scale-down';

  return (
    <Image
      src={currentSrc}
      alt={alt}
      className={`${objectFitClass} ${className}`}
      fill
      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
      onError={handleError}
      onLoad={onLoad}
      quality={95}
      priority={false}
      style={{ 
        imageRendering: 'auto',
        WebkitFontSmoothing: 'antialiased',
        ...props.style 
      }}
      {...props}
    />
  );
};

export function TestImage() {
  return (
    <Image src="/no-image.png" alt="تست" width={200} height={200} />
  );
}

export default SmartImage;