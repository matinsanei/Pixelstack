import React from 'react';
import { Info } from 'lucide-react';
import Input from '../../../components/ui/Input';
import ToggleSwitch from '../../../components/ui/ToggleSwitch';

export default function ApiTab({ settings, onChange }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground mb-2">API & Backend</h2>
        <p className="text-sm text-muted-foreground">Configure backend connection and API settings</p>
      </div>

      <div className="space-y-4 bg-card p-6 rounded-lg border border-border">
        <div>
          <label className="block text-sm font-medium mb-2 text-foreground">Base URL</label>
          <Input value={settings.baseUrl} onChange={(e) => onChange('baseUrl', e.target.value)} placeholder="http://localhost:3100" />
          <p className="text-xs text-muted-foreground mt-1">The base URL for the Artemis API server</p>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2 text-foreground">Request Timeout (ms)</label>
          <Input type="number" value={settings.timeout} onChange={(e) => onChange('timeout', parseInt(e.target.value))} min={1000} max={120000} />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2 text-foreground">Retry Attempts</label>
          <Input type="number" value={settings.retryAttempts} onChange={(e) => onChange('retryAttempts', parseInt(e.target.value))} min={0} max={10} />
        </div>

        <div className="flex items-center justify-between">
          <div>
            <label className="block text-sm font-medium text-foreground">Enable Caching</label>
            <p className="text-xs text-muted-foreground">Cache API responses for better performance</p>
          </div>
          <ToggleSwitch checked={settings.enableCaching} onChange={(e) => onChange('enableCaching', e.target.checked)} label="Enable Caching" />
        </div>

        {settings.enableCaching && (
          <div>
            <label className="block text-sm font-medium mb-2 text-foreground">Cache Expiry (seconds)</label>
            <Input type="number" value={settings.cacheExpiry} onChange={(e) => onChange('cacheExpiry', parseInt(e.target.value))} min={60} max={3600} />
          </div>
        )}

        <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg">
          <div className="flex items-start space-x-2">
            <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-blue-900 dark:text-blue-100">Connection Status: Connected</p>
              <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">Last checked: Just now</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}