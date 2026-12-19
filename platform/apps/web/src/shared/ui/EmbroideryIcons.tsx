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

/** Stitched Atelier Home icon for mobile navigation */
export const StitchedHomeIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M3.5 11.2L12 4l8.5 7.2" />
    <path d="M5.5 9.8V19a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.8" />
    <path d="M9.5 20v-5.5a2.5 2.5 0 0 1 5 0V20" strokeDasharray="2 1.8" />
    <circle cx="12" cy="8.5" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

/** Stitched Fabric Grid / Categories icon for mobile navigation */
export const StitchedGridIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" strokeDasharray="2 1.6" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" strokeDasharray="2 1.6" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    <circle cx="7.25" cy="7.25" r="0.8" fill="currentColor" stroke="none" />
    <circle cx="16.75" cy="16.75" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

/** Stitched Linen Tote Bag / Cart icon for mobile navigation */
export const StitchedBagIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M5.5 8.5h13l-1 11a1.5 1.5 0 0 1-1.5 1.5H8a1.5 1.5 0 0 1-1.5-1.5l-1-11Z" />
    <path d="M8.5 8.5V6.5a3.5 3.5 0 0 1 7 0v2" />
    <path d="M8.5 13.5h7" strokeDasharray="2 1.8" />
    <circle cx="12" cy="16.8" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

/** Stitched Hoop Portrait / Profile icon for mobile navigation */
export const StitchedUserIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="8" />
    <path d="M10.8 4V2.8h2.4V4" />
    <circle cx="12" cy="10" r="2.5" />
    <path d="M7.5 17.5a5 5 0 0 1 9 0" strokeDasharray="2 1.6" />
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

/* -------------------------------------------------------------------------- */
/* Stitched Cart & Atelier UI Icons                                           */
/* -------------------------------------------------------------------------- */

/** Decorative 96x96 stitched hoop & linen bag illustration for Empty Cart */
export const StitchedEmptyBagIllustration: React.FC<IconProps> = ({ size = 112, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 112 112"
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {/* Outer embroidery hoop */}
    <circle cx="56" cy="58" r="44" strokeWidth="1.5" opacity="0.28" />
    <circle cx="56" cy="58" r="39" strokeWidth="1" strokeDasharray="4 3.5" opacity="0.55" />
    {/* Hoop brass clasp at top */}
    <path d="M51 14V10.5h10V14" strokeWidth="1.4" opacity="0.6" />
    <line x1="49" y1="10.5" x2="63" y2="10.5" strokeWidth="1.4" opacity="0.6" />
    {/* Linen tote bag body */}
    <path
      d="M36 46h40l-3.2 31a4.5 4.5 0 0 1-4.5 4H43.7a4.5 4.5 0 0 1-4.5-4L36 46Z"
      strokeWidth="1.6"
    />
    {/* Bag handles */}
    <path d="M45 46v-6.5a11 11 0 0 1 22 0V46" strokeWidth="1.6" />
    {/* Running stitch seam across bag */}
    <path d="M42 56.5h28" strokeWidth="1.25" strokeDasharray="3.2 2.8" opacity="0.7" />
    {/* Small embroidered botanical motif on bag */}
    <path d="M56 73v-9.5" strokeWidth="1.25" />
    <path d="M56 67.5c-3.5-.5-5.5-2.8-5.5-5.2 2.8.2 5 2 5.5 5.2Z" strokeWidth="1.2" />
    <path d="M56 65.5c3.2-.5 5-2.6 5-5-2.6.3-4.6 1.8-5 5Z" strokeWidth="1.2" />
    <circle cx="56" cy="61.5" r="1.3" fill="currentColor" stroke="none" />
    {/* Curved floating thread with needle */}
    <path d="M22 36c6-6 11-1 14-6" strokeWidth="1.15" strokeDasharray="2.5 2.5" opacity="0.55" />
    <path d="M77 32l12-12" strokeWidth="1.25" opacity="0.75" />
    <ellipse cx="87.2" cy="21.8" rx="1.1" ry="2.2" transform="rotate(45 87.2 21.8)" strokeWidth="1.1" opacity="0.75" />
    <path d="M87.5 21.5c3-2 6 1.2 4 4.5" strokeWidth="1.1" strokeDasharray="2.2 2" opacity="0.55" />
    {/* Delicate accent French knots */}
    <circle cx="31" cy="74" r="1.5" fill="currentColor" stroke="none" opacity="0.45" />
    <circle cx="81" cy="70" r="1.5" fill="currentColor" stroke="none" opacity="0.45" />
    <circle cx="77" cy="80" r="1" fill="currentColor" stroke="none" opacity="0.35" />
  </svg>
);

/** Stitched delivery parcel / truck icon */
export const StitchedTruckIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M3 6.5h11v9.5H3z" />
    <path d="M14 9.5h4l3 3.5V16h-7V9.5Z" />
    <path d="M5.5 10.5h6" strokeDasharray="2 1.8" />
    <circle cx="7" cy="17.5" r="2" />
    <circle cx="17.5" cy="17.5" r="2" />
  </svg>
);

/** Stitched shield with cross-stitch check */
export const StitchedShieldIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 3.5l7 2.8v5.4c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6.3l7-2.8Z" />
    <path d="M9 12.2l2.1 2.1 4.2-4.3" />
    <path d="M12 6.2v11.5" strokeDasharray="1.8 2.4" opacity="0.45" />
  </svg>
);

/** Stitched needle-loop return / exchange icon */
export const StitchedReturnIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4.5 9.5h10.5a4.5 4.5 0 0 1 0 9H9" strokeDasharray="2.5 1.8" />
    <path d="M4.5 9.5L8.2 5.8M4.5 9.5l3.7 3.7" />
    <circle cx="15.5" cy="14" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

/** Stitched atelier care / headphones support icon */
export const StitchedSupportIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4.5 13v-1.5a7.5 7.5 0 0 1 15 0V13" />
    <rect x="3.5" y="12.5" width="3.5" height="5.5" rx="1.5" />
    <rect x="17" y="12.5" width="3.5" height="5.5" rx="1.5" />
    <path d="M18.5 18a3.5 3.5 0 0 1-3.5 2.5h-2.5" strokeDasharray="2 1.6" />
    <circle cx="11.5" cy="20.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);

/** Stitched woven trash / snip remove icon */
export const StitchedTrashIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4.5 6.5h15" />
    <path d="M9 6.5V4.8A1.3 1.3 0 0 1 10.3 3.5h3.4A1.3 1.3 0 0 1 15 4.8v1.7" />
    <path d="M6.5 6.5l1 12.5a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-12.5" />
    <path d="M10 11v5M14 11v5" strokeDasharray="1.8 1.6" />
  </svg>
);

/** Stitched linen receipt / order slip */
export const StitchedReceiptIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M6 3.5h12v17l-2.4-1.6-2.4 1.6-2.4-1.6L8.4 20.5 6 18.9V3.5Z" />
    <path d="M9 8h6M9 11.5h6M9 15h3.5" strokeDasharray="2 1.6" />
  </svg>
);

/** Stitched fabric tag / discount label */
export const StitchedTagIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 12.2V5.5A1.5 1.5 0 0 1 5.5 4h6.7l7.5 7.5a1.5 1.5 0 0 1 0 2.1l-6.1 6.1a1.5 1.5 0 0 1-2.1 0L4 12.2Z" />
    <circle cx="8.2" cy="8.2" r="1.2" />
    <path d="M11 13.5l2.5-2.5" strokeDasharray="1.6 1.5" />
  </svg>
);

/** Stitched 4-point spark / recommendation star */
export const StitchedSparkIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 3.5l1.9 5.6 5.6 1.9-5.6 1.9L12 18.5l-1.9-5.6-5.6-1.9 5.6-1.9L12 3.5Z" />
    <circle cx="18.2" cy="5.8" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="5.8" cy="18.2" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

/** Stitched gift box tied with embroidery ribbon */
export const StitchedGiftBoxIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="4" y="9.5" width="16" height="10.5" rx="1.5" />
    <path d="M3 7h18v2.5H3z" />
    <path d="M12 7v13" strokeDasharray="2 1.8" />
    <path d="M12 7c-2.2 0-4.2-1.2-3.5-2.8C9.2 2.8 11.2 4.5 12 7Z" />
    <path d="M12 7c2.2 0 4.2-1.2 3.5-2.8C14.8 2.8 12.8 4.5 12 7Z" />
  </svg>
);

/** Stitched thread-knot help icon */
export const StitchedHelpIcon: React.FC<IconProps> = ({ size = 24, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="8.5" strokeDasharray="3 2.2" />
    <path d="M9.6 9.5a2.6 2.6 0 0 1 5 .8c0 1.8-2.6 2.3-2.6 4" />
    <circle cx="12" cy="16.8" r="0.9" fill="currentColor" stroke="none" />
  </svg>
);

/** Stitched percent / promo embroidery mark */
export const StitchedPercentIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M6 18L18 6" strokeDasharray="2.2 1.6" />
    <circle cx="7.5" cy="7.5" r="2.2" />
    <circle cx="16.5" cy="16.5" r="2.2" />
  </svg>
);

/** Stitched phone / direct atelier contact */
export const StitchedPhoneIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M6.6 4.5h3l1.2 4-1.8 1.5a11.5 11.5 0 0 0 5 5l1.5-1.8 4 1.2v3a1.8 1.8 0 0 1-2 1.8C10.5 19.2 4.8 13.5 4.8 6.5a1.8 1.8 0 0 1 1.8-2Z" />
  </svg>
);

/** Minimal delicate arrow pointing left (RTL forward) */
export const StitchedArrowLeftIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M19 12H5" />
    <path d="M10.5 6.5L5 12l5.5 5.5" />
  </svg>
);

/** Minimal delicate arrow pointing right (RTL back) */
export const StitchedArrowRightIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M5 12h14" />
    <path d="M13.5 6.5L19 12l-5.5 5.5" />
  </svg>
);

/** Minimal stitched chevron down */
export const StitchedChevronDownIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M6 9.5l6 5.5 6-5.5" />
  </svg>
);

/** Minimal stitched plus */
export const StitchedPlusIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 5.5v13M5.5 12h13" />
  </svg>
);

/** Minimal stitched minus */
export const StitchedMinusIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M5.5 12h13" />
  </svg>
);

/** Minimal stitched login / enter icon */
export const StitchedLogInIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M14 4.5h4a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-4" strokeDasharray="2.5 1.8" />
    <path d="M4.5 12h10.5M11.2 8.2L15 12l-3.8 3.8" />
  </svg>
);

/** Minimal stitched star */
export const StitchedStarIcon: React.FC<IconProps> = ({ size = 12, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 3.8l2.3 4.9 5.3.7-3.9 3.7 1 5.3L12 15.8l-4.7 2.6 1-5.3-3.9-3.7 5.3-.7L12 3.8Z" fill="currentColor" stroke="none" />
  </svg>
);
