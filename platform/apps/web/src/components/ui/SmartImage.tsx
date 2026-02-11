"use client";

import React, { useState } from "react";
import { logger } from '@/lib/logger';
import Image, { ImageProps } from "next/image";

const NO_IMAGE_SRC = "/images/placeholder.png";

interface SmartImageProps extends Omit<ImageProps, 'src' | 'alt'> {
  src?: string | null;
  alt?: string;
} 

const SmartImage: React.FC<SmartImageProps> = ({
  src: initialSrc,
  alt = "تصویر محصول",
  className = "",
  ...props
}) => {
  const [currentSrc, setCurrentSrc] = useState<string>(initialSrc || NO_IMAGE_SRC);


  const handleError = () => {
    logger.log('[SmartImage] Image load failed, falling back to:', NO_IMAGE_SRC);
    setCurrentSrc(NO_IMAGE_SRC);
  };

  return (
    <Image
      src={currentSrc}
      alt={alt}
      className={`object-cover ${className}`}
      fill
      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
      onError={handleError}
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