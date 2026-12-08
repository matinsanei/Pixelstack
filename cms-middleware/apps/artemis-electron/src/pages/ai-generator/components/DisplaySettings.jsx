// src/pages/ai-generator/components/DisplaySettings.jsx
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings, X, Type, AlignLeft, AlignRight } from 'lucide-react';

const STORAGE_KEY = 'artemis_display_settings';

const FONT_OPTIONS = [
  { label: 'Default', value: '' },
  { label: 'Inter', value: 'Inter, system-ui, sans-serif' },
  { label: 'Vazirmatn', value: 'Vazirmatn, Tahoma, sans-serif' },
  { label: 'JetBrains Mono', value: 'JetBrains Mono, monospace' },
];

const SIZE_OPTIONS = [
  { label: 'Small', value: '14px' },
  { label: 'Medium', value: '16px' },
  { label: 'Large', value: '18px' },
];

const defaultSettings = {
  direction: 'ltr',
  fontFamily: '',
  fontSize: '16px',
};

export default function DisplaySettings({ settings, onSettingsChange }) {
  const [showModal, setShowModal] = useState(false);
  const [localSettings, setLocalSettings] = useState(settings || defaultSettings);

  useEffect(() => {
    setLocalSettings(settings || defaultSettings);
  }, [settings]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        onSettingsChange(parsed);
      }
    } catch {}
  }, []);

  const handleSave = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(localSettings));
    onSettingsChange(localSettings);
    setShowModal(false);
  };

  const currentDirection = localSettings.direction || 'ltr';

  const modal =
    showModal &&
    createPortal(
      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ scale: 0.95, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 10 }}
              transition={{ type: 'spring', stiffness: 200, damping: 20 }}
              className="w-full max-w-md bg-[#0a0a0a] border border-white/[0.1] rounded-xl p-5 sm:p-6 shadow-2xl max-h-[calc(100dvh_-_2rem)] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Type className="w-5 h-5 text-white/50" />
                  Display Settings
                </h3>
                <button onClick={() => setShowModal(false)} className="p-1 rounded-lg hover:bg-white/10">
                  <X className="w-5 h-5 text-white/60" />
                </button>
              </div>

              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-medium text-white/60 mb-2">Text Direction</label>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setLocalSettings({ ...localSettings, direction: 'ltr' })}
                      className={`flex-1 px-3 py-2 rounded-lg border text-sm flex items-center justify-center gap-2 transition-all ${
                        currentDirection === 'ltr'
                          ? 'bg-white/[0.06] border-white/[0.15] text-white'
                          : 'bg-white/[0.03] border-white/[0.08] text-white/50 hover:text-white/70'
                      }`}
                    >
                      <AlignLeft className="w-4 h-4" />
                      LTR (English)
                    </button>
                    <button
                      onClick={() => setLocalSettings({ ...localSettings, direction: 'rtl' })}
                      className={`flex-1 px-3 py-2 rounded-lg border text-sm flex items-center justify-center gap-2 transition-all ${
                        currentDirection === 'rtl'
                          ? 'bg-white/[0.06] border-white/[0.15] text-white'
                          : 'bg-white/[0.03] border-white/[0.08] text-white/50 hover:text-white/70'
                      }`}
                    >
                      <AlignRight className="w-4 h-4" />
                      RTL (فارسی)
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-white/60 mb-2">Font Family</label>
                  <div className="grid grid-cols-2 gap-2">
                    {FONT_OPTIONS.map((f) => (
                      <button
                        key={f.value}
                        onClick={() => setLocalSettings({ ...localSettings, fontFamily: f.value })}
                        className={`px-3 py-2 rounded-lg border text-sm text-left transition-all ${
                          localSettings.fontFamily === f.value
                            ? 'bg-white/[0.06] border-white/[0.15] text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-white/50 hover:text-white/70'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-white/60 mb-2">Font Size</label>
                  <div className="flex gap-2">
                    {SIZE_OPTIONS.map((s) => (
                      <button
                        key={s.value}
                        onClick={() => setLocalSettings({ ...localSettings, fontSize: s.value })}
                        className={`flex-1 px-3 py-2 rounded-lg border text-sm transition-all ${
                          localSettings.fontSize === s.value
                            ? 'bg-white/[0.06] border-white/[0.15] text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-white/50 hover:text-white/70'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg border border-white/10 text-white/60 hover:bg-white/5 transition-colors text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  className="px-5 py-2 rounded-md bg-white text-black font-semibold text-sm hover:bg-white/90 transition-all"
                >
                  Apply
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>,
      document.body
    );

  return (
    <>
      <button
        onClick={() => setShowModal(true)}
        className="p-2.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-white/50 hover:text-white/70 hover:border-white/[0.15] transition-colors shrink-0 min-w-[40px] min-h-[40px] flex items-center justify-center"
        title="Display Settings"
        aria-label="Display Settings"
      >
        <Settings className="w-4 h-4" />
      </button>
      {modal}
    </>
  );
}