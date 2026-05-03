// src/components/InstanceCard.jsx
import React from 'react';

export default function InstanceCard({ instance, onToggle, onUninstall, onEditConfig }) {
  return (
    <div className="border rounded-lg p-4 shadow-sm">
      <div className="flex justify-between items-start">
        <div>
          <h3 className="text-lg font-semibold">{instance.manifest.displayName || instance.pluginId}</h3>
          <p className="text-sm text-gray-500">
            Version: {instance.installedVersion} | Variant: {instance.variant || 'default'}
          </p>
          <p className="text-sm mt-1 text-gray-700">Config: <code className="bg-gray-100 px-1 rounded">{JSON.stringify(instance.config)}</code></p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={onEditConfig}
            className="text-blue-600 hover:text-blue-800 text-sm"
          >
            Edit Config
          </button>
          <button
            onClick={() => onToggle(instance.id, !instance.enabled)}
            className={`px-2 py-1 rounded text-sm ${instance.enabled ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'}`}
          >
            {instance.enabled ? 'Disable' : 'Enable'}
          </button>
          <button
            onClick={() => onUninstall(instance.id)}
            className="text-red-600 hover:text-red-800 text-sm"
          >
            Uninstall
          </button>
        </div>
      </div>
      <div className="mt-2 text-xs text-gray-400">
        Installed: {new Date(instance.installedAt).toLocaleString()}
      </div>
    </div>
  );
}