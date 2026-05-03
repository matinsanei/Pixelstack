// src/components/ConfigEditor.jsx
import React, { useState } from 'react';

export default function ConfigEditor({ instance, onSave, onClose }) {
  const [config, setConfig] = useState(JSON.stringify(instance.config, null, 2));
  const [error, setError] = useState(null);

  const handleSave = () => {
    try {
      const parsed = JSON.parse(config);
      onSave(parsed);
    } catch (err) {
      setError('Invalid JSON');
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-2xl">
        <h2 className="text-xl font-bold mb-2">Edit Configuration</h2>
        <p className="text-sm text-gray-500 mb-4">Plugin: {instance.manifest.displayName}</p>
        <textarea
          value={config}
          onChange={(e) => setConfig(e.target.value)}
          rows={12}
          className="w-full font-mono text-sm border rounded-md p-3"
        />
        {error && <p className="text-red-600 text-sm mt-2">{error}</p>}
        <div className="flex justify-end gap-3 mt-4">
          <button onClick={onClose} className="px-4 py-2 border rounded-md">Cancel</button>
          <button onClick={handleSave} className="px-4 py-2 bg-blue-600 text-white rounded-md">Save</button>
        </div>
      </div>
    </div>
  );
}