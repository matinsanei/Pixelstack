import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';

const ProjectSettings = ({ className = "" }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [settings, setSettings] = useState({
    projectName: "Artemis Project",
    version: "1.0.0",
    description: "Professional website builder application with drag-and-drop interface",
    framework: "react",
    buildTool: "vite",
    deploymentTarget: "vercel",
    autoSave: true,
    livePreview: true,
    codeGeneration: "typescript"
  });

  const frameworkOptions = [
    { value: 'react', label: 'React' },
    { value: 'vue', label: 'Vue.js' },
    { value: 'angular', label: 'Angular' },
    { value: 'svelte', label: 'Svelte' }
  ];

  const buildToolOptions = [
    { value: 'vite', label: 'Vite' },
    { value: 'webpack', label: 'Webpack' },
    { value: 'parcel', label: 'Parcel' },
    { value: 'rollup', label: 'Rollup' }
  ];

  const deploymentOptions = [
    { value: 'vercel', label: 'Vercel' },
    { value: 'netlify', label: 'Netlify' },
    { value: 'github-pages', label: 'GitHub Pages' },
    { value: 'aws', label: 'AWS S3' },
    { value: 'custom', label: 'Custom Server' }
  ];

  const codeGenOptions = [
    { value: 'typescript', label: 'TypeScript' },
    { value: 'javascript', label: 'JavaScript' }
  ];

  const handleSettingChange = (key, value) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handleSaveSettings = () => {
    // Save settings logic here
    console.log('Saving settings:', settings);
  };

  const handleExportProject = () => {
    // Export project logic here
    console.log('Exporting project...');
  };

  const projectStats = {
    totalFiles: 47,
    totalSize: "12.8 MB",
    lastBackup: "2025-11-07T09:30:00Z",
    collaborators: 3,
    deployments: 12
  };

  return (
    <div className={`bg-workspace-surface border border-workspace-border rounded-lg ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-workspace-border">
        <div className="flex items-center space-x-2">
          <Icon name="Settings" size={16} className="text-primary" />
          <h3 className="text-sm font-medium text-foreground">Project Settings</h3>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsExpanded(!isExpanded)}
          iconName={isExpanded ? "ChevronUp" : "ChevronDown"}
          iconSize={14}
          className="h-8"
        />
      </div>
      {/* Collapsed View - Project Stats */}
      {!isExpanded && (
        <div className="p-4">
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Files:</span>
                <span className="text-foreground font-medium">{projectStats?.totalFiles}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Size:</span>
                <span className="text-foreground font-medium">{projectStats?.totalSize}</span>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Team:</span>
                <span className="text-foreground font-medium">{projectStats?.collaborators}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Deploys:</span>
                <span className="text-foreground font-medium">{projectStats?.deployments}</span>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Expanded View - Full Settings */}
      {isExpanded && (
        <div className="p-4 space-y-4">
          {/* Basic Settings */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-foreground">Basic Information</h4>
            
            <Input
              label="Project Name"
              type="text"
              value={settings?.projectName}
              onChange={(e) => handleSettingChange('projectName', e?.target?.value)}
              className="text-xs"
            />
            
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Version"
                type="text"
                value={settings?.version}
                onChange={(e) => handleSettingChange('version', e?.target?.value)}
                className="text-xs"
              />
              <Select
                label="Framework"
                options={frameworkOptions}
                value={settings?.framework}
                onChange={(value) => handleSettingChange('framework', value)}
              />
            </div>
            
            <Input
              label="Description"
              type="text"
              value={settings?.description}
              onChange={(e) => handleSettingChange('description', e?.target?.value)}
              className="text-xs"
            />
          </div>

          {/* Build Configuration */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-foreground">Build Configuration</h4>
            
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Build Tool"
                options={buildToolOptions}
                value={settings?.buildTool}
                onChange={(value) => handleSettingChange('buildTool', value)}
              />
              <Select
                label="Code Generation"
                options={codeGenOptions}
                value={settings?.codeGeneration}
                onChange={(value) => handleSettingChange('codeGeneration', value)}
              />
            </div>
          </div>

          {/* Deployment Settings */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-foreground">Deployment</h4>
            
            <Select
              label="Deployment Target"
              options={deploymentOptions}
              value={settings?.deploymentTarget}
              onChange={(value) => handleSettingChange('deploymentTarget', value)}
            />
          </div>

          {/* Editor Preferences */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-foreground">Editor Preferences</h4>
            
            <div className="space-y-2">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings?.autoSave}
                  onChange={(e) => handleSettingChange('autoSave', e?.target?.checked)}
                  className="w-4 h-4 text-primary border-workspace-border rounded focus:ring-primary"
                />
                <span className="text-sm text-foreground">Auto-save changes</span>
              </label>
              
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings?.livePreview}
                  onChange={(e) => handleSettingChange('livePreview', e?.target?.checked)}
                  className="w-4 h-4 text-primary border-workspace-border rounded focus:ring-primary"
                />
                <span className="text-sm text-foreground">Live preview updates</span>
              </label>
            </div>
          </div>

          {/* Project Statistics */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-foreground">Project Statistics</h4>
            
            <div className="grid grid-cols-2 gap-4 p-3 bg-workspace-panel rounded-md">
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Files:</span>
                  <span className="text-foreground font-medium">{projectStats?.totalFiles}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Project Size:</span>
                  <span className="text-foreground font-medium">{projectStats?.totalSize}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Collaborators:</span>
                  <span className="text-foreground font-medium">{projectStats?.collaborators}</span>
                </div>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Deployments:</span>
                  <span className="text-foreground font-medium">{projectStats?.deployments}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Last Backup:</span>
                  <span className="text-foreground font-medium">
                    {new Date(projectStats.lastBackup)?.toLocaleDateString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Created:</span>
                  <span className="text-foreground font-medium">Oct 15, 2025</span>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex space-x-2 pt-2">
            <Button
              variant="default"
              size="sm"
              onClick={handleSaveSettings}
              iconName="Save"
              iconPosition="left"
              iconSize={14}
              className="flex-1"
            >
              Save Settings
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportProject}
              iconName="Download"
              iconPosition="left"
              iconSize={14}
              className="flex-1"
            >
              Export Project
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectSettings;