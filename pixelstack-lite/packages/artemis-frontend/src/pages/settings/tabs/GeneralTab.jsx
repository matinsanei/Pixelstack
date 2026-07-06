// src/pages/settings/tabs/GeneralTab.jsx
import React from 'react';
import { motion } from 'framer-motion';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import ToggleSwitch from '../../../components/ui/ToggleSwitch';

const spring = { type: 'spring', stiffness: 120, damping: 18 };

export default function GeneralTab({ settings, onChange }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring}
      className="space-y-6"
    >
      <div>
        <h2 className="text-2xl font-bold text-white">General Settings</h2>
        <p className="text-sm text-white/50 mt-1">
          Configure basic application preferences
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {/* Card 1: Core settings */}
        <div className="bg-white/[0.02] border border-white/[0.08] rounded-lg p-6 space-y-6">
          {/* Project Name */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-white/70">
              Project Name
            </label>
            <Input
              value={settings.projectName}
              onChange={(e) => onChange('projectName', e.target.value)}
              placeholder="Enter project name"
              className="w-full bg-white/[0.04] border border-white/[0.08] rounded-md px-4 py-2.5 text-white placeholder:text-white/25 focus:ring-2 focus:ring-white/20 focus:border-white/[0.15] transition-all"
            />
          </div>

          {/* Auto Save Toggle */}
          <div className="flex items-center justify-between">
            <div>
              <label className="block text-sm font-medium text-white/80">
                Auto Save
              </label>
              <p className="text-xs text-white/40 mt-0.5">
                Automatically save changes while working
              </p>
            </div>
            <ToggleSwitch
              checked={settings.autoSave}
              onChange={(e) => onChange('autoSave', e.target.checked)}
              label="Auto Save"
            />
          </div>

          {/* Auto Save Interval (conditional) */}
          {settings.autoSave && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-2"
            >
              <label className="block text-sm font-medium text-white/70">
                Auto Save Interval (seconds)
              </label>
              <Input
                type="number"
                value={settings.autoSaveInterval}
                onChange={(e) =>
                  onChange('autoSaveInterval', parseInt(e.target.value) || 10)
                }
                min={10}
                max={300}
                className="w-full bg-white/[0.04] border border-white/[0.08] rounded-md px-4 py-2.5 text-white placeholder:text-white/25 focus:ring-2 focus:ring-white/20 focus:border-white/[0.15] transition-all"
              />
            </motion.div>
          )}

          {/* Language Selection */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-white/70">
              Language
            </label>
            <Select
              value={settings.language}
              onChange={(e) => onChange('language', e.target.value)}
              className="w-full bg-white/[0.04] border border-white/[0.08] rounded-md px-4 py-2.5 text-white focus:ring-2 focus:ring-white/20 focus:border-white/[0.15] transition-all"
            >
              <option value="en">English</option>
              <option value="fa">فارسی (Persian)</option>
              <option value="ar">العربية (Arabic)</option>
              <option value="es">Español</option>
              <option value="fr">Français</option>
            </Select>
          </div>

          {/* Welcome Screen Toggle */}
          <div className="flex items-center justify-between">
            <div>
              <label className="block text-sm font-medium text-white/80">
                Show Welcome Screen
              </label>
              <p className="text-xs text-white/40 mt-0.5">
                Display welcome screen on startup
              </p>
            </div>
            <ToggleSwitch
              checked={settings.showWelcomeScreen}
              onChange={(e) => onChange('showWelcomeScreen', e.target.checked)}
              label="Show Welcome Screen"
            />
          </div>
        </div>
      </div>
    </motion.div>
  );
}