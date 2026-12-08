"use client";

import React, {
  forwardRef,
  ElementType,
  ReactNode,
  ForwardedRef,
  ComponentPropsWithoutRef,
} from "react";
import Icon from "@/shared/ui/AppIcon";

/**
 * Base button properties shared across all polymorphic variants.
 */
interface ButtonBaseProps {
  children?: ReactNode;
  variant?:
    | "primary"
    | "secondary"
    | "success"
    | "danger"
    | "warning"
    | "info"
    | "ghost"
    | "link"
    | "outline"
    | "text";
  size?: "2xs" | "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  shape?: "rounded" | "square" | "pill" | "circle";
  fullWidth?: boolean;
  loading?: boolean;

  /** Optional icon configuration */
  iconName?: string;
  iconPosition?: "left" | "right";
  iconSize?: number;
  iconColor?: string;

  /** Styling overrides */
  className?: string;
  spinnerClassName?: string;
}

/**
 * Polymorphic component typing.
 * Allows the Button to render as different HTML elements (button, a, Link, etc.)
 * while preserving proper TypeScript prop inference.
 */
type PolymorphicButtonProps<T extends ElementType = "button"> = ButtonBaseProps & {
  as?: T;
} & Omit<ComponentPropsWithoutRef<T>, keyof ButtonBaseProps | "as">;

const Button = forwardRef(
  <T extends ElementType = "button">(
    {
      as,
      children,
      variant = "primary",
      size = "md",
      shape = "rounded",
      fullWidth = false,
      loading = false,
      iconName,
      iconPosition = "left",
      iconSize,
      iconColor,
      className = "",
      spinnerClassName = "",
      ...rest
    }: PolymorphicButtonProps<T>,
    ref: ForwardedRef<T>
  ) => {
    const Component = as || "button";

    /**
     * Base structural styling shared by all variants.
     */
    const baseClasses =
      "inline-flex items-center justify-center transition-all duration-200 font-medium focus:ring-2 focus:outline-none focus:ring-zinc-400 focus:ring-offset-2 hover:scale-[1.04] active:scale-95";

    /**
     * Size configuration mapping.
     */
    const sizeClasses: Record<string, string> = {
      "2xs": "text-xs py-0.5 px-1.5 h-6",
      xs: "text-xs py-1 px-2 h-8",
      sm: "text-sm py-1.5 px-3 h-9",
      md: "text-base py-2 px-4 h-10",
      lg: "text-lg py-2.5 px-5 h-12",
      xl: "text-xl py-3 px-6 h-14",
      "2xl": "text-2xl py-4 px-8 h-16",
    };

    /**
     * Shape presets.
     */
    const shapeClasses: Record<string, string> = {
      rounded: "rounded-xl",
      square: "rounded-none",
      pill: "rounded-full",
      circle: "rounded-full aspect-[1/1]",
    };

    /**
     * Visual style variants.
     * Clean enterprise monochromatic styling.
     */
    const variantClasses: Record<string, string> = {
      primary:
        "bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-950 shadow-sm transition-colors",
      secondary:
        "bg-zinc-100 text-zinc-900 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700",
      success: "bg-green-600 text-white hover:bg-green-700",
      danger: "bg-red-600 text-white hover:bg-red-700",
      warning: "bg-yellow-500 text-gray-800 hover:bg-yellow-600",
      info: "bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950",
      ghost: "bg-transparent text-zinc-900 hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-white/10",
      link: "bg-transparent text-zinc-900 underline hover:text-zinc-700 p-0 dark:text-zinc-100 dark:hover:text-white",
      outline:
        "border border-zinc-300 dark:border-zinc-700 bg-transparent text-zinc-900 hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-white/10",
      text: "bg-transparent text-zinc-900 hover:bg-zinc-100/50 dark:text-zinc-100 dark:hover:bg-white/10",
    };

    const widthClasses = fullWidth ? "w-full" : "";
    const disabledClasses =
      rest.disabled || loading ? "cursor-not-allowed opacity-60" : "";

    const classes = `
      ${baseClasses}
      ${sizeClasses[size] || sizeClasses.md}
      ${shapeClasses[shape] || shapeClasses.rounded}
      ${variantClasses[variant] || variantClasses.primary}
      ${widthClasses}
      ${disabledClasses}
      ${className}
    `.trim();

    /**
     * Renders the optional icon.
     */
    const renderIcon = () => {
      if (!iconName) return null;

      const iconSizeMap: Record<string, number> = {
        "2xs": 12,
        xs: 14,
        sm: 16,
        md: 18,
        lg: 20,
        xl: 22,
        "2xl": 24,
      };

      const calculatedSize = iconSize || iconSizeMap[size] || 18;

      return (
        <span style={{ color: iconColor || "currentColor" }}>
          <Icon
            name={iconName}
            size={calculatedSize}
            className={
              children
                ? iconPosition === "left"
                  ? "ml-2"
                  : "mr-2"
                : ""
            }
          />
        </span>
      );
    };

    /**
     * Loading spinner displayed during async actions.
     */
    const Spinner = () => (
      <svg
        className={`animate-spin h-5 w-5 text-white ${spinnerClassName}`}
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2
             5.291A7.962 7.962 0 014 12H0c0
             3.042 1.135 5.824 3 7.938l3-2.647z"
        />
      </svg>
    );

    /**
     * Detects whether the rendered component behaves like an anchor/link.
     * If so, `type` and `disabled` attributes should not be applied.
     */
    const isAnchorOrLink =
      as === "a" || (typeof as === "object" && as && "$$typeof" in as);

    /**
     * Build the final props object dynamically.
     */
    const componentProps: Record<string, unknown> = {
      ref,
      className: classes,
      ...rest,
    };

    /**
     * Only native button elements should receive
     * `type` and `disabled` attributes.
     */
    if (!isAnchorOrLink) {
      componentProps.type = rest.type || "button";
      componentProps.disabled = rest.disabled || loading;
    }

    return (
      <Component {...componentProps}>
        {loading ? (
          <div className="flex items-center justify-center">
            <Spinner />
          </div>
        ) : (
          <>
            {iconName && iconPosition === "left" && renderIcon()}
            {children}
            {iconName && iconPosition === "right" && renderIcon()}
          </>
        )}
      </Component>
    );
  }
);

Button.displayName = "Button";

export default Button as <T extends ElementType = "button">(
  props: PolymorphicButtonProps<T> & { as?: T } & { ref?: ForwardedRef<T> }
) => React.ReactElement | null;