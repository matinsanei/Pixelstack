import React from 'react';
import Input from '../../../components/ui/Input';
import ToggleSwitch from '../../../components/ui/ToggleSwitch';

export default function PerformanceTab({ settings, onChange }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground mb-2">Performance</h2>
        <p className="text-sm text-muted-foreground">Optimize application performance</p>
      </div>

      <div className="space-y-4 bg-card p-6 rounded-lg border border-border">
        <div className="flex items-center justify-between">
          <div>
            <label className="block text-sm font-medium text-foreground">GPU Acceleration</label>
            <p className="text-xs text-muted-foreground">Use GPU for rendering (requires restart)</p>
          </div>
          <ToggleSwitch checked={settings.enableGPUAcceleration} onChange={(e) => onChange('enableGPUAcceleration', e.target.checked)} label="GPU Acceleration" />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2 text-foreground">Max Undo History</label>
          <Input type="number" value={settings.maxUndoHistory} onChange={(e) => onChange('maxUndoHistory', parseInt(e.target.value))} min={10} max={200} />
        </div>

        <div className="flex items-center justify-between">
          <div>
            <label className="block text-sm font-medium text-foreground">Preload Components</label>
            <p className="text-xs text-muted-foreground">Load components in advance for faster access</p>
          </div>
          <ToggleSwitch checked={settings.preloadComponents} onChange={(e) => onChange('preloadComponents', e.target.checked)} label="Preload Components" />
        </div>

        <div className="flex items-center justify-between">
          <div>
            <label className="block text-sm font-medium text-foreground">Lazy Load Assets</label>
            <p className="text-xs text-muted-foreground">Load images and assets on demand</p>
          </div>
          <ToggleSwitch checked={settings.lazyLoadAssets} onChange={(e) => onChange('lazyLoadAssets', e.target.checked)} label="Lazy Load Assets" />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2 text-foreground">Memory Limit (MB)</label>
          <Input type="number" value={settings.memoryLimit} onChange={(e) => onChange('memoryLimit', parseInt(e.target.value))} min={512} max={8192} step={256} />
        </div>
      </div>
    </div>
  );
}