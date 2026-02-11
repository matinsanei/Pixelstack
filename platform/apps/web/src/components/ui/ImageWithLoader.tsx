"use client";

import React, { useState } from "react";
import Image, { ImageProps } from "next/image";
import { motion, AnimatePresence } from "framer-motion";

// By extending ImageProps, we get all the standard next/image props for free
interface ImageWithLoaderProps extends Omit<ImageProps, 'src' | 'alt'> {
  src?: string | null;
  alt: string;
  fallbackSrc?: string;
  placeholderSrc?: string;
}

const ImageWithLoader: React.FC<ImageWithLoaderProps> = ({
  src,
  alt,
  className,
  fallbackSrc = "/no-image.png",
  placeholderSrc,
  ...props
}) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  // Use the state to determine the final source for the Image component
  const [currentSrc, setCurrentSrc] = useState(src || fallbackSrc);

  const handleImageLoad = () => {
    setIsLoaded(true);
  };

  // On error, update the state to the fallback source
  const handleImageError = () => {
    setHasError(true);
    setCurrentSrc(fallbackSrc);
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-gray-100 rounded-lg">
      {/* The placeholder logic remains the same */}
      <AnimatePresence>
        {!isLoaded && !hasError && (
          <motion.img
            key="placeholder"
            src={placeholderSrc || "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='1' height='1'></svg>"}
            alt=""
            className="w-full h-full object-cover absolute top-0 left-0"
            initial={{ opacity: 1, filter: "blur(20px)" }}
            exit={{ opacity: 0 }}
          />
        )}
      </AnimatePresence>

      {/* The main image is now animated by its parent div */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: isLoaded || hasError ? 1 : 0 }}
        transition={{ duration: 0.5 }}
        className="relative w-full h-full"
      >
        <Image
          src={currentSrc}
          alt={alt}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className={className}
          onLoad={handleImageLoad}
          onError={handleImageError}
          {...props}
        />
      </motion.div>
    </div>
  );
};

export default ImageWithLoader;