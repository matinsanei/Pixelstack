'use client';

import { createContext, useContext, useState, useRef, useEffect, ReactNode } from 'react';
import { Button } from './button';

interface DropdownContextValue {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

const DropdownContext = createContext<DropdownContextValue | null>(null);

interface DropdownProps {
  children: ReactNode;
}

export function Dropdown({ children }: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  
  return (
    <DropdownContext.Provider value={{ isOpen, setIsOpen }}>
      <div className="relative inline-block">{children}</div>
    </DropdownContext.Provider>
  );
}

interface DropdownTriggerProps {
  children: ReactNode;
  className?: string;
}

export function DropdownTrigger({ children, className = '' }: DropdownTriggerProps) {
  const context = useContext(DropdownContext);
  if (!context) throw new Error('DropdownTrigger must be used within Dropdown');
  
  const { isOpen, setIsOpen } = context;
  
  return (
    <Button
      as="div"
      onClick={() => setIsOpen(!isOpen)}
      className={className}
      role="button"
      tabIndex={0}
      onKeyDown={(e: any) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setIsOpen(!isOpen);
        }
      }}
    >
      {children}
    </Button>
  );
}

interface DropdownContentProps {
  children: ReactNode;
  align?: 'left' | 'right';
  className?: string;
}

export function DropdownContent({ 
  children, 
  align = 'left', 
  className = '' 
}: DropdownContentProps) {
  const context = useContext(DropdownContext);
  if (!context) throw new Error('DropdownContent must be used within Dropdown');
  
  const { isOpen, setIsOpen } = context;
  const ref = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen, setIsOpen]);
  
  if (!isOpen) return null;
  
  const alignClass = align === 'right' ? 'right-0' : 'left-0';
  
  return (
    <div
      ref={ref}
      className={`absolute ${alignClass} mt-2 min-w-[200px] rounded-lg bg-slate-900 border border-slate-800 shadow-xl z-50 py-1 ${className}`}
    >
      {children}
    </div>
  );
}

interface DropdownItemProps {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
}

export function DropdownItem({ children, onClick, className = '' }: DropdownItemProps) {
  const context = useContext(DropdownContext);
  if (!context) throw new Error('DropdownItem must be used within Dropdown');
  
  const { setIsOpen } = context;
  
  const handleClick = () => {
    onClick?.();
    setIsOpen(false);
  };
  
  return (
    <button
      onClick={handleClick}
      className={`w-full text-left px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 hover:text-white transition-colors ${className}`}
    >
      {children}
    </button>
  );
}
