// src/pages/settings/tabs/AppearanceTab.jsx
import React from 'react';
import { Check } from 'lucide-react';
import Select from '../../../components/ui/Select';
import Input from '../../../components/ui/Input';
import { useTheme } from '../../../hooks/useTheme';
import { themes } from '../../../themes';

// تابع کمکی برای دریافت رنگ از تم (قدیمی یا جدید)
function getThemeColor(theme, variableName) {
  if (!theme) return '#cccccc';
  // ساختار جدید (light/dark)
  if (theme.light && theme.dark) {
    // می‌توانید بر اساس حالت فعلی light/dark یکی را انتخاب کنید، اینجا light را نشان می‌دهیم
    return theme.light[variableName] || '#cccccc';
  }
  // ساختار قدیمی (variables مستقیم)
  if (theme.variables) {
    return theme.variables[variableName] || '#cccccc';
  }
  return '#cccccc';
}

export default function AppearanceTab({ settings, onChange }) {
  const { themeId, changeTheme } = useTheme();
  const currentThemeId = settings.theme || themeId || 'default';

  const handleThemeChange = (id) => {
    onChange('theme', id);
    changeTheme(id);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground mb-2">Appearance</h2>
        <p className="text-sm text-muted-foreground">Choose a theme for Artemis</p>
      </div>

      <div className="space-y-4 bg-card p-6 rounded-lg border border-border">
        <div>
          <label className="block text-sm font-medium mb-3 text-foreground">Theme</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {themes.map((theme) => {
              const isActive = currentThemeId === theme.id;
              const bgColor = getThemeColor(theme, '--color-background');
              const primaryColor = getThemeColor(theme, '--color-primary');
              const foreColor = getThemeColor(theme, '--color-foreground');
              const borderColor = getThemeColor(theme, '--color-border');

              return (
                <button
                  key={theme.id}
                  onClick={() => handleThemeChange(theme.id)}
                  className={`relative flex flex-col items-center justify-center p-4 rounded-lg border-2 transition-all ${
                    isActive
                      ? 'border-primary ring-2 ring-primary/20'
                      : 'border-border hover:border-primary/50'
                  }`}
                  style={{
                    backgroundColor: bgColor,
                    borderColor: isActive ? undefined : borderColor,
                  }}
                >
                  <div
                    className="w-8 h-8 rounded-full mb-2"
                    style={{ backgroundColor: primaryColor }}
                  />
                  <span className="text-sm font-medium" style={{ color: foreColor }}>
                    {theme.name}
                  </span>
                  {isActive && (
                    <div className="absolute top-2 right-2 bg-primary rounded-full p-0.5">
                      <Check className="w-3 h-3 text-primary-foreground" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* بقیه تنظیمات ظاهری */}
        <div className="mt-6 border-t border-border pt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2 text-foreground">Font Size</label>
            <Select
              value={settings.fontSize}
              onChange={(e) => onChange('fontSize', e.target.value)}
            >
              <option value="small">Small</option>
              <option value="medium">Medium</option>
              <option value="large">Large</option>
            </Select>
          </div>

          <SettingRow label="Compact Mode" description="Reduce spacing for more content">
            <ToggleSwitch
              checked={settings.compactMode}
              onChange={(e) => onChange('compactMode', e.target.checked)}
              label="Compact Mode"
            />
          </SettingRow>

          <SettingRow label="Show Grid Lines" description="Display grid overlay in canvas">
            <ToggleSwitch
              checked={settings.showGridLines}
              onChange={(e) => onChange('showGridLines', e.target.checked)}
              label="Show Grid Lines"
            />
          </SettingRow>

          <SettingRow label="Snap to Grid" description="Automatically align elements">
            <ToggleSwitch
              checked={settings.snapToGrid}
              onChange={(e) => onChange('snapToGrid', e.target.checked)}
              label="Snap to Grid"
            />
          </SettingRow>

          {settings.snapToGrid && (
            <div>
              <label className="block text-sm font-medium mb-2 text-foreground">
                Grid Size (pixels)
              </label>
              <Input
                type="number"
                value={settings.gridSize}
                onChange={(e) => onChange('gridSize', parseInt(e.target.value) || 8)}
                min={4}
                max={32}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SettingRow({ label, description, children }) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-border last:border-0">
      <div>
        <label className="block text-sm font-medium text-foreground">{label}</label>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}

function ToggleSwitch({ checked, onChange, label }) {
  return (
    <label className="relative inline-flex items-center cursor-pointer">
      <input
        type="checkbox"
        className="sr-only peer"
        checked={checked}
        onChange={onChange}
        aria-label={label}
      />
      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
    </label>
  );
}