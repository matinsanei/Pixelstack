/**
 * Configurable Alert Plugin
 * 
 * یک پلاگین تست که صفحه تنظیمات داره
 * 
 * @component ConfigurableAlert
 * @category notification
 * @displayName Configurable Alert Box
 * 
 * Features:
 * - قابل تنظیم از طریق configSchema
 * - پشتیبانی از theme های مختلف
 * - قابلیت نمایش icon
 * - قابلیت dismiss
 */

import React, { useState } from 'react';

export interface ConfigurableAlertProps {
  /** عنوان alert */
  title?: string;
  
  /** متن پیام */
  message: string;
  
  /** نوع alert */
  type?: 'info' | 'success' | 'warning' | 'error';
  
  /** نمایش icon */
  showIcon?: boolean;
  
  /** قابلیت بستن */
  dismissible?: boolean;
  
  /** تابع callback برای زمان بستن */
  onDismiss?: () => void;
}

/**
 * Configurable Alert Component
 * 
 * این کامپوننت یک alert box قابل تنظیم است که می‌تواند
 * از طریق Plugin Configuration تنظیم شود.
 */
export default function ConfigurableAlert({
  title,
  message,
  type = 'info',
  showIcon = true,
  dismissible = true,
  onDismiss
}: ConfigurableAlertProps) {
  const [isVisible, setIsVisible] = useState(true);

  if (!isVisible) return null;

  const handleDismiss = () => {
    setIsVisible(false);
    onDismiss?.();
  };

  // Theme colors based on type
  const themes = {
    info: {
      bg: 'bg-blue-50 dark:bg-blue-900/20',
      border: 'border-blue-200 dark:border-blue-800',
      text: 'text-blue-800 dark:text-blue-200',
      icon: '💡'
    },
    success: {
      bg: 'bg-green-50 dark:bg-green-900/20',
      border: 'border-green-200 dark:border-green-800',
      text: 'text-green-800 dark:text-green-200',
      icon: '✅'
    },
    warning: {
      bg: 'bg-yellow-50 dark:bg-yellow-900/20',
      border: 'border-yellow-200 dark:border-yellow-800',
      text: 'text-yellow-800 dark:text-yellow-200',
      icon: '⚠️'
    },
    error: {
      bg: 'bg-red-50 dark:bg-red-900/20',
      border: 'border-red-200 dark:border-red-800',
      text: 'text-red-800 dark:text-red-200',
      icon: '❌'
    }
  };

  const theme = themes[type];

  return (
    <div
      className={`
        relative rounded-lg border-2 p-4 
        ${theme.bg} ${theme.border} ${theme.text}
        transition-all duration-300
        shadow-sm hover:shadow-md
      `}
      role="alert"
    >
      <div className="flex items-start gap-3">
        {/* Icon */}
        {showIcon && (
          <div className="flex-shrink-0 text-2xl">
            {theme.icon}
          </div>
        )}

        {/* Content */}
        <div className="flex-1">
          {title && (
            <h3 className="font-bold text-lg mb-1">
              {title}
            </h3>
          )}
          <p className="text-sm leading-relaxed">
            {message}
          </p>
        </div>

        {/* Dismiss Button */}
        {dismissible && (
          <button
            onClick={handleDismiss}
            className={`
              flex-shrink-0 ml-2 p-1 rounded-full
              hover:bg-black/10 dark:hover:bg-white/10
              transition-colors
            `}
            aria-label="Close alert"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Plugin Configuration Schema
 * 
 * این تنظیمات در Plugin Dashboard نمایش داده می‌شوند
 * و توسط کاربر قابل تغییر هستند.
 * 
 * مثال استفاده:
 * 
 * ```json
 * {
 *   "defaultType": "success",
 *   "defaultShowIcon": true,
 *   "defaultDismissible": true,
 *   "customTheme": {
 *     "primaryColor": "#3b82f6",
 *     "borderRadius": "8px"
 *   }
 * }
 * ```
 */
export const pluginConfig = {
  // Default alert type
  defaultType: 'info' as 'info' | 'success' | 'warning' | 'error',
  
  // Default show icon
  defaultShowIcon: true,
  
  // Default dismissible
  defaultDismissible: true,
  
  // Custom theme (optional)
  customTheme: {
    primaryColor: '#3b82f6',
    borderRadius: '8px',
    fontSize: '14px'
  },
  
  // Animation settings
  animation: {
    enabled: true,
    duration: 300
  }
};

/**
 * Plugin Metadata
 * این metadata توسط reverse-plugin service استخراج می‌شود
 */
export const pluginMetadata = {
  id: 'configurable-alert',
  displayName: 'Configurable Alert Box',
  description: 'A customizable alert component with configuration support',
  category: 'notification',
  tags: ['alert', 'notification', 'configurable', 'ui'],
  version: '1.0.0',
  author: 'Artemis Team',
  
  // Configuration Schema - این در Plugin Dashboard نمایش داده می‌شود
  configSchema: [
    {
      name: 'defaultType',
      type: 'select',
      label: 'Default Alert Type',
      description: 'نوع پیش‌فرض alert',
      required: false,
      defaultValue: 'info',
      options: [
        { value: 'info', label: 'Information' },
        { value: 'success', label: 'Success' },
        { value: 'warning', label: 'Warning' },
        { value: 'error', label: 'Error' }
      ]
    },
    {
      name: 'defaultShowIcon',
      type: 'boolean',
      label: 'Show Icon by Default',
      description: 'آیا icon به صورت پیش‌فرض نمایش داده شود',
      required: false,
      defaultValue: true
    },
    {
      name: 'defaultDismissible',
      type: 'boolean',
      label: 'Dismissible by Default',
      description: 'آیا alert به صورت پیش‌فرض قابل بستن باشد',
      required: false,
      defaultValue: true
    },
    {
      name: 'customTheme.primaryColor',
      type: 'color',
      label: 'Primary Color',
      description: 'رنگ اصلی theme',
      required: false,
      defaultValue: '#3b82f6'
    },
    {
      name: 'customTheme.borderRadius',
      type: 'text',
      label: 'Border Radius',
      description: 'شعاع گوشه‌ها (مثلاً: 8px)',
      required: false,
      defaultValue: '8px'
    },
    {
      name: 'animation.enabled',
      type: 'boolean',
      label: 'Enable Animations',
      description: 'فعال‌سازی انیمیشن‌ها',
      required: false,
      defaultValue: true
    },
    {
      name: 'animation.duration',
      type: 'number',
      label: 'Animation Duration (ms)',
      description: 'مدت زمان انیمیشن به میلی‌ثانیه',
      required: false,
      defaultValue: 300,
      min: 0,
      max: 1000
    }
  ]
};
