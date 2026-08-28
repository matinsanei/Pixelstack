"use client";

import React, { useState, useMemo } from "react";
import Image, { ImageProps, StaticImageData } from "next/image";
import { logger } from "@/lib/logger";

const PLACEHOLDER_SRC = "/images/placeholder-v4.webp";
const ERROR_SRC = "/media/error.svg";

interface SmartImageProps extends Omit<ImageProps, "src" | "alt"> {
  src?: string | StaticImageData | null;
  alt?: string;
  objectFit?: "contain" | "cover" | "fill" | "none" | "scale-down";
  quality?: number;
  placeholderBlur?: boolean;
  eager?: boolean;
  containerSizes?: string;
  minWidth?: number;
  noCache?: boolean;
  containerClassName?: string;
}

const SmartImage: React.FC<SmartImageProps> = ({
  src: initialSrc,
  alt = "Product image",
  className = "",
  objectFit = "cover",
  quality = 92,
  placeholderBlur = false,
  eager = false,
  containerSizes,
  minWidth,
  noCache = false,
  containerClassName = "",
  onLoad,
  ...props
}) => {
  const [imgSrc, setImgSrc] = useState<string | StaticImageData>(
    initialSrc ?? PLACEHOLDER_SRC
  );
  const [error, setError] = useState(false);

  // Sync when product image prop changes (e.g., after fetch / pagination)
  React.useEffect(() => {
    setImgSrc(initialSrc ?? PLACEHOLDER_SRC);
    setError(false);
  }, [initialSrc]);

  const handleError = () => {
    if (error) return;
    // Don't loop if placeholder/error itself fails
    if (imgSrc === PLACEHOLDER_SRC || imgSrc === ERROR_SRC) return;
    setError(true);
    if (process.env.NODE_ENV === "development") {
      logger.warn("[SmartImage] Error fallback triggered for:", initialSrc);
    }
    setImgSrc(ERROR_SRC);
  };

  const objectFitClass = useMemo(() => {
    const map = {
      contain: "object-contain",
      cover: "object-cover",
      fill: "object-fill",
      none: "object-none",
      "scale-down": "object-scale-down",
    };
    return map[objectFit] || "object-cover";
  }, [objectFit]);

  const finalSizes = useMemo(() => {
    if (containerSizes) return containerSizes;
    if (minWidth && minWidth > 0) {
      return `(min-width: ${minWidth}px) ${minWidth}px, 100vw`;
    }
    return "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw";
  }, [containerSizes, minWidth]);

  const finalQuality = Math.min(100, Math.max(1, quality));
  const placeholderProp: "blur" | "empty" = placeholderBlur ? "blur" : "empty";

  // Extract priority/loading from props to avoid duplicate-conflict warning:
  // Next warns if both `priority` and `loading='lazy'` are present.
  const { priority: propsPriority, loading: propsLoading, fetchPriority: propsFetchPriority, ...restProps } = props as any;
  const isPriority = eager || Boolean(propsPriority);
  // Only set loading when NOT priority (priority images are automatically eager)
  const loadingValue: "eager" | "lazy" | undefined = isPriority ? undefined : (propsLoading ?? (eager ? "eager" : "lazy"));
  const fetchPriorityValue = propsFetchPriority ?? (isPriority ? "high" : undefined);

  // Local/static/data URLs are returned untouched by the enterprise loader (no
  // width param) → Next would warn next-image-missing-loader-width. Bypass the
  // loader for these so local assets render directly.
  const isLocalSrc =
    typeof imgSrc === "string" &&
    (imgSrc.startsWith("/") || imgSrc.startsWith("data:") || imgSrc.startsWith("blob:"));

  const commonImageProps = {
    src: imgSrc,
    alt,
    className: `${objectFitClass} ${className}`,
    onError: handleError,
    onLoad: (e: React.SyntheticEvent<HTMLImageElement>) => {
      if (onLoad) onLoad(e);
      if (process.env.NODE_ENV === "development") {
        logger.log("[SmartImage] Loaded:", initialSrc);
      }
    },
    quality: finalQuality,
    priority: isPriority,
    ...(loadingValue ? { loading: loadingValue } : {}),
    ...(fetchPriorityValue ? { fetchPriority: fetchPriorityValue } : {}),
    ...(isLocalSrc ? { unoptimized: true } : {}),
    ...(noCache ? { unoptimized: true } : {}),
    ...restProps,
  };

  if (props.fill || (props.width === undefined && props.height === undefined)) {
    return (
      <div className={`relative w-full h-full ${containerClassName}`}>
        <Image
          {...commonImageProps}
          fill
          sizes={finalSizes}
          placeholder={placeholderProp}
          blurDataURL={placeholderBlur ? "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==" : undefined}
        />
      </div>
    );
  }

  return (
    <Image
      {...commonImageProps}
      placeholder={placeholderProp}
      blurDataURL={placeholderBlur ? "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==" : undefined}
    />
  );
};

export default SmartImage;