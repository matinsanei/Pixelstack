// src/components/PluginCard.jsx
import React from 'react';
import { Trash2 } from 'lucide-react';

export default function PluginCard({ plugin, onViewDetails, onDelete }) {
  // تشخیص نصب بودن پلاگین: اگر sourceType و registeredAt وجود داشته باشد، یعنی قبلاً نصب شده
  const isInstalled = !!(plugin.sourceType && plugin.registeredAt);

  const handlePrimaryAction = () => {
    if (isInstalled) {
      window.location.href = `/component-vault?pluginId=${plugin.id}`;
    } else {
      window.location.href = `/plugin-installer?pluginId=${plugin.id}`;
    }
  };

  return (
    <div className="border rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200 bg-white dark:bg-gray-800 flex flex-col h-full relative">
      {/* دکمه حذف (در گوشه سمت راست بالای کارت) */}
      <button
        onClick={() => onDelete?.(plugin.id)}
        className="absolute top-3 right-3 p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
        title="Delete plugin from registry"
      >
        <Trash2 className="w-4 h-4" />
      </button>

      {/* هدر کارت */}
      <div className="flex justify-between items-start gap-2 pr-6">
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white truncate">
            {plugin.displayName || plugin.name}
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">v{plugin.version}</p>
        </div>
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
            plugin.verified
              ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
              : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'
          }`}
        >
          {plugin.verified ? 'Verified' : 'Community'}
        </span>
      </div>

      {/* توضیحات */}
      <div className="mt-3 flex-1">
        <p className="text-sm text-gray-600 dark:text-gray-300 line-clamp-2">{plugin.description}</p>
      </div>

      {/* دکمه‌ها */}
      <div className="mt-5 pt-2 border-t border-gray-100 dark:border-gray-700 flex justify-between items-center gap-3">
        <button
          onClick={onViewDetails}
          className="text-sm text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 font-medium transition-colors"
        >
          Details
        </button>
        <button
          onClick={handlePrimaryAction}
          className="inline-flex items-center justify-center px-4 py-1.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 transition-colors"
        >
          {isInstalled ? 'Add Instance' : 'Install'}
        </button>
      </div>
    </div>
  );
}