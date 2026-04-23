import { HTMLAttributes } from 'react';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info';
}

export function Badge({ 
  children, 
  variant = 'default', 
  className = '',
  ...props 
}: BadgeProps) {
  const variants = {
    default: 'bg-slate-800 text-slate-300',
    success: 'bg-green-500/10 text-green-400',
    warning: 'bg-orange-500/10 text-orange-400',
    danger: 'bg-red-500/10 text-red-400',
    info: 'bg-blue-500/10 text-blue-400',
  };
  
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
