// src/components/PluginCard.jsx
import React from 'react';

export default function PluginCard({ plugin, onViewDetails }) {
  // تشخیص نصب بودن پلاگین: اگر sourceType و registeredAt وجود داشته باشد، یعنی قبلاً نصب شده
  const isInstalled = !!(plugin.sourceType && plugin.registeredAt);

  const handlePrimaryAction = () => {
    if (isInstalled) {
      // اگر پلاگین قبلاً نصب شده، به صفحه Component Vault برو و مودال نصب نمونه جدید را باز کن
      window.location.href = `/component-vault?pluginId=${plugin.id}`;
    } else {
      // اگر پلاگین نصب نشده، به صفحه نصب جدید برو
      window.location.href = `/plugin-installer?pluginId=${plugin.id}`;
    }
  };

  return (
    <div className="border rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200 bg-white flex flex-col h-full">
      {/* هدر کارت: نام و وضعیت */}
      <div className="flex justify-between items-start gap-2">
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-semibold text-gray-900 truncate">
            {plugin.displayName || plugin.name}
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">v{plugin.version}</p>
        </div>
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
            plugin.verified
              ? 'bg-green-100 text-green-800'
              : 'bg-gray-100 text-gray-600'
          }`}
        >
          {plugin.verified ? 'Verified' : 'Community'}
        </span>
      </div>

      {/* توضیحات – دو خط با ellipse */}
      <div className="mt-3 flex-1">
        <p className="text-sm text-gray-600 line-clamp-2">{plugin.description}</p>
      </div>

      {/* دکمه‌ها – همیشه در پایین کارت */}
      <div className="mt-5 pt-2 border-t border-gray-100 flex justify-between items-center gap-3">
        <button
          onClick={onViewDetails}
          className="text-sm text-blue-600 hover:text-blue-800 font-medium transition-colors"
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