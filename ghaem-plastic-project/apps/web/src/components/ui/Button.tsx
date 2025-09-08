"use client";

import React, { forwardRef, ElementType, ReactNode, ForwardedRef, ComponentPropsWithoutRef } from "react";
import { motion, HTMLMotionProps } from "framer-motion";
import Icon from "@/components/AppIcon";

// تعریف تایپ برای پراپ‌های پایه دکمه
interface ButtonBaseProps {
  children?: ReactNode;
  variant?: "primary" | "secondary" | "success" | "danger" | "warning" | "info" | "ghost" | "link" | "outline" | "text";
  size?: "2xs" | "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  shape?: "rounded" | "square" | "pill" | "circle";
  fullWidth?: boolean;
  loading?: boolean;
  iconName?: string;
  iconPosition?: "left" | "right";
  iconSize?: number;
  iconColor?: string;
  className?: string;
  spinnerClassName?: string;
  // برای Framer Motion
  whileHover?: HTMLMotionProps<'button'>['whileHover'];
  whileTap?: HTMLMotionProps<'button'>['whileTap'];
}

// تایپ Polymorphic که به ما اجازه می‌دهد پراپ‌های ElementType را به درستی منتقل کنیم
type PolymorphicButtonProps<T extends ElementType = 'button'> = ButtonBaseProps & {
  as?: T;
} & Omit<ComponentPropsWithoutRef<T>, keyof ButtonBaseProps | 'as'>;

const Button = forwardRef(
  <T extends ElementType = 'button'>(
    {
      as,
      children,
      variant = "primary",
      size = "md",
      shape = "rounded",
      fullWidth = false,
      loading = false,
      iconName = undefined,
      iconPosition = "left",
      iconSize,
      iconColor,
      className = "",
      spinnerClassName = "",
      ...rest
    }: PolymorphicButtonProps<T>,
    ref: ForwardedRef<T>
  ) => {
    const Component = motion(as || "button");

    const baseClasses =
      "inline-flex items-center justify-center transition-all duration-200 font-medium focus:ring-2 focus:outline-none focus:ring-blue-500 focus:ring-offset-2";

    const sizeClasses: Record<string, string> = {
      "2xs": "text-xs py-0.5 px-1.5 h-6",
      xs: "text-xs py-1 px-2 h-8",
      sm: "text-sm py-1.5 px-3 h-9",
      md: "text-base py-2 px-4 h-10",
      lg: "text-lg py-2.5 px-5 h-12",
      xl: "text-xl py-3 px-6 h-14",
      "2xl": "text-2xl py-4 px-8 h-16",
    };

    const shapeClasses: Record<string, string> = {
      rounded: "rounded-xl",
      square: "rounded-none",
      pill: "rounded-full",
      circle: "rounded-full aspect-square",
    };

    const variantClasses: Record<string, string> = {
      primary: "bg-gradient-to-r from-blue-600 to-blue-800 hover:from-blue-700 hover:to-blue-900 text-white",
      secondary: "bg-gray-200 text-gray-800 hover:bg-gray-300 border border-gray-300",
      success: "bg-green-600 text-white hover:bg-green-700",
      danger: "bg-red-600 text-white hover:bg-red-700",
      warning: "bg-yellow-500 text-gray-800 hover:bg-yellow-600",
      info: "bg-indigo-600 text-white hover:bg-indigo-700",
      ghost: "bg-transparent text-blue-600 hover:bg-blue-100",
      link: "bg-transparent text-blue-600 underline hover:text-blue-800 p-0",
      outline: "border border-blue-500 bg-transparent text-blue-600 hover:bg-blue-100",
      text: "bg-transparent text-blue-600 hover:bg-blue-100/50",
    };

    const widthClasses = fullWidth ? "w-full" : "";
    const disabledClasses = rest.disabled || loading ? "cursor-not-allowed opacity-60" : "";

    const classes = `
      ${baseClasses}
      ${sizeClasses[size!] || sizeClasses.md}
      ${shapeClasses[shape!] || shapeClasses.rounded}
      ${variantClasses[variant!] || variantClasses.primary}
      ${widthClasses}
      ${disabledClasses}
      ${className}
    `.trim();

    const renderIcon = () => {
      if (iconName) {
        const iconSizeMap: Record<string, number> = {
          "2xs": 12, xs: 14, sm: 16, md: 18, lg: 20, xl: 22, "2xl": 24,
        };
        const calculatedSize = iconSize || iconSizeMap[size!] || 18;
        return (
          <span style={{ color: iconColor || "currentColor" }}>
            <Icon
              name={iconName}
              size={calculatedSize}
              className={`${children ? (iconPosition === "left" ? "ml-2" : "mr-2") : ""}`}
            />
          </span>
        );
      }
      return null;
    };

    const Spinner = () => (
      <svg
        className={`animate-spin h-5 w-5 text-white ${spinnerClassName}`}
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
      >
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
        ></path>
      </svg>
    );

    const isAnchorOrLink = as === 'a' || (typeof as === 'object' && as && '$$typeof' in as);

    // ساخت یک شیء جدید برای پراپ‌ها و افزودن پراپ‌های خاص به آن
    const componentProps: Record<string, unknown> = {
        ref,
        className: classes,
        whileHover: loading || rest.disabled ? {} : { scale: 1.04 },
        whileTap: loading || rest.disabled ? {} : { scale: 0.95 },
        ...rest,
    };
    
    // اگر کامپوننت یک دکمه باشد، پراپ‌های type و disabled را اضافه می‌کنیم
    if (!isAnchorOrLink) {
        componentProps.type = rest.type || 'button';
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

export default Button as <T extends ElementType = 'button'>(
  props: PolymorphicButtonProps<T> & { as?: T } & { ref?: ForwardedRef<T> }
) => React.ReactElement | null;