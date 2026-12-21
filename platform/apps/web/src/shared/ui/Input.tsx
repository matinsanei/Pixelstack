import React, { forwardRef, InputHTMLAttributes } from "react";

// The interface can be simplified as className and type are already in InputHTMLAttributes
export type InputProps = InputHTMLAttributes<HTMLInputElement>;

const Input = forwardRef<HTMLInputElement, InputProps>(({ className = "", type = "text", ...props }, ref) => {
  if (type === "checkbox") {
    const checkboxClass =
      "h-4 w-4 mx-1 rounded-sm border border-border-subtle bg-canvas text-brand focus:ring-2 focus:ring-brand focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

    return <input type="checkbox" className={checkboxClass} ref={ref} {...props} />;
  }

  if (type === "radio") {
    const radioClass =
      "h-4 w-4 mx-1 rounded-full border border-border-subtle bg-canvas text-brand focus:ring-2 focus:ring-brand focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

    return <input type="radio" className={`${radioClass} ${className}`} ref={ref} {...props} />;
  }

  const baseClass =
    "flex h-10 w-full rounded-md border border-[#C4BBAA] dark:border-[#524940] bg-white dark:bg-[#1E1A17] px-3 py-2 text-base text-text-primary ring-offset-canvas file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:border-[#5B7344] dark:focus-visible:border-[#8CA86E] focus-visible:ring-2 focus-visible:ring-[#5B7344]/20 disabled:cursor-not-allowed disabled:opacity-50 transition-colors md:text-sm";

  return <input type={type} className={`${baseClass} ${className}`} ref={ref} {...props} />;
});

Input.displayName = "Input";

export default Input;