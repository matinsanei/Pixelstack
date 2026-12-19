import React from "react";

interface IconProps {
  className?: string;
  size?: number;
}

const baseProps = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.35,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  className,
  "aria-hidden": true as const,
});

/** Hand-embroidery wooden hoop with botanical stem inside */
export const EmbroideryHoopIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12.5" r="8" />
    <path d="M10.5 4.6V3h3v1.6" />
    <path d="M12 16.5c0-3.5 1.8-5.5 3.5-6.5" />
    <path d="M12 16.5c0-2.5-1.5-4.5-3.2-5.2" />
    <circle cx="15.5" cy="9.8" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

/** Threaded sewing needle curved diagonally */
export const ThreadedNeedleIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M5 19L18.5 5.5" />
    <ellipse cx="16.8" cy="7.2" rx="1.2" ry="2.2" transform="rotate(45 16.8 7.2)" />
    <path d="M17.2 6.8c2.2-1.8 4.2.5 2.5 2.8-1.8 2.4-6.2 2.2-7.8 4.6-1.2 1.8.4 4.2 3.2 4.3" />
  </svg>
);

/** Delicate four-petal blossom stitch */
export const StitchBlossomIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 12c-2.2-2.2-2.2-5.8 0-8 2.2 2.2 2.2 5.8 0 8Z" />
    <path d="M12 12c2.2-2.2 5.8-2.2 8 0-2.2 2.2-5.8 2.2-8 0Z" />
    <path d="M12 12c2.2 2.2 2.2 5.8 0 8-2.2-2.2-2.2-5.8 0-8Z" />
    <path d="M12 12c-2.2 2.2-5.8 2.2-8 0 2.2-2.2 5.8-2.2 8 0Z" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
  </svg>
);

/** Wooden spool wrapped with embroidery floss */
export const ThreadSpoolIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M7 5h10M7 19h10" />
    <path d="M8.5 5v14M15.5 5v14" />
    <path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h7" />
  </svg>
);

/** Fine tailor / embroidery stork scissors */
export const CraftScissorsIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="7" cy="17.5" r="2.2" />
    <circle cx="7" cy="6.5" r="2.2" />
    <path d="M8.7 8l11.3 8.5" />
    <path d="M8.7 16L20 7.5" />
  </svg>
);

/** Natural linen weave swatch */
export const LinenSwatchIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="4" y="4" width="16" height="16" />
    <path d="M4 9.3h16M4 14.7h16" strokeDasharray="2.5 2" />
    <path d="M9.3 4v16M14.7 4v16" strokeDasharray="2.5 2" />
  </svg>
);

/** Tiny running-stitch diamond divider for marquee & rhythm breaks */
export const StitchDiamondIcon: React.FC<IconProps> = ({ size = 10, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 4l8 8-8 8-8-8 8-8Z" fill="currentColor" stroke="none" />
  </svg>
);

export const EMBROIDERY_ICON_CYCLE = [
  ThreadedNeedleIcon,
  EmbroideryHoopIcon,
  StitchBlossomIcon,
  ThreadSpoolIcon,
  LinenSwatchIcon,
  CraftScissorsIcon,
] as const;
