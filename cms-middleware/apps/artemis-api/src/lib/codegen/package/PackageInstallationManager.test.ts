import { describe, it, expect, beforeEach } from 'vitest';
import { PackageInstallationManager } from './PackageInstallationManager';

describe('PackageInstallationManager', () => {
  let manager: PackageInstallationManager;
  
  beforeEach(() => {
    manager = new PackageInstallationManager('npm');
  });
  
  describe('Package Detection', () => {
    it('should detect ES6 imports', () => {
      const code = `import React from 'react';\nimport { useState } from 'react';`;
      const detected = manager.detectMissingPackages(code);
      
      expect(detected.length).toBe(1);
      expect(detected[0].name).toBe('react');
    });
    
    it('should detect CommonJS requires', () => {
      const code = `const express = require('express');`;
      const detected = manager.detectMissingPackages(code);
      
      expect(detected.length).toBe(1);
      expect(detected[0].name).toBe('express');
    });
    
    it('should detect type imports', () => {
      const code = `import type { FC } from 'react';`;
      const detected = manager.detectMissingPackages(code);
      
      expect(detected.length).toBe(1);
      expect(detected[0].name).toBe('react');
      expect(detected[0].isTypeImport).toBe(true);
    });
    
    it('should detect scoped packages', () => {
      const code = `import { Button } from '@mui/material';`;
      const detected = manager.detectMissingPackages(code);
      
      expect(detected.length).toBe(1);
      expect(detected[0].name).toBe('@mui/material');
    });
    
    it('should detect side-effect imports', () => {
      const code = `import './styles.css';\nimport 'normalize.css';`;
      const detected = manager.detectMissingPackages(code);
      
      expect(detected.some((p) => p.name === 'normalize.css')).toBe(true);
    });
    
    it('should exclude built-in modules', () => {
      const code = `import fs from 'fs';\nimport path from 'path';`;
      const detected = manager.detectMissingPackages(code);
      
      expect(detected).toHaveLength(0);
    });
    
    it('should exclude node: protocol imports', () => {
      const code = `import fs from 'node:fs';`;
      const detected = manager.detectMissingPackages(code);
      
      expect(detected).toHaveLength(0);
    });
    
    it('should deduplicate packages', () => {
      const code = `
        import React from 'react';
        import { useState } from 'react';
        import type { FC } from 'react';
      `;
      const detected = manager.detectMissingPackages(code);
      
      expect(detected.length).toBe(1);
    });
    
    it('should track line numbers', () => {
      const code = `import React from 'react';\nimport Vue from 'vue';`;
      const detected = manager.detectMissingPackages(code);
      
      expect(detected[0].line).toBe(1);
      expect(detected[1].line).toBe(2);
    });
  });
  
  describe('Installation Plan', () => {
    it('should create installation plan', async () => {
      const plan = await manager.createInstallationPlan(['react', 'vue']);
      
      expect(plan.packages).toHaveLength(2);
      expect(plan.commands).toBeDefined();
      expect(plan.estimatedSize).toBeGreaterThan(0);
      expect(plan.estimatedTime).toBeGreaterThan(0);
    });
    
    it('should parse package versions', async () => {
      const plan = await manager.createInstallationPlan(['react@18.0.0']);
      
      expect(plan.packages[0].name).toBe('react');
      expect(plan.packages[0].version).toBe('18.0.0');
    });
    
    it('should default to latest version', async () => {
      const plan = await manager.createInstallationPlan(['lodash']);
      
      expect(plan.packages[0].version).toBe('latest');
    });
    
    it('should mark dev dependencies', async () => {
      const plan = await manager.createInstallationPlan(['vitest'], { saveDev: true });
      
      expect(plan.packages[0].type).toBe('devDependency');
    });
    
    it('should estimate bundle size', async () => {
      const plan = await manager.createInstallationPlan(['react', 'lodash', 'moment']);
      
      expect(plan.estimatedSize).toBeGreaterThan(100000);
    });
    
    it('should estimate install time', async () => {
      const plan = await manager.createInstallationPlan(['pkg1', 'pkg2', 'pkg3']);
      
      expect(plan.estimatedTime).toBeGreaterThanOrEqual(3);
    });
  });
  
  describe('Conflict Resolution', () => {
    it('should resolve conflicts with latest strategy', () => {
      const conflicts = [
        {
          package: 'react',
          requiredBy: [
            { parent: 'pkg1', versionRange: '^17.0.0' },
            { parent: 'pkg2', versionRange: '^18.0.0' },
          ],
          conflictType: 'version' as const,
        },
      ];
      
      const resolutions = manager.resolveConflicts(conflicts, 'latest');
      
      expect(resolutions).toHaveLength(1);
      expect(resolutions[0].package).toBe('react');
      expect(resolutions[0].strategy).toBe('latest');
    });
    
    it('should resolve conflicts with oldest strategy', () => {
      const conflicts = [
        {
          package: 'lodash',
          requiredBy: [
            { parent: 'pkg1', versionRange: '^4.0.0' },
            { parent: 'pkg2', versionRange: '^4.17.0' },
          ],
          conflictType: 'version' as const,
        },
      ];
      
      const resolutions = manager.resolveConflicts(conflicts, 'oldest');
      
      expect(resolutions[0].strategy).toBe('oldest');
    });
    
    it('should provide resolution reasons', () => {
      const conflicts = [
        {
          package: 'axios',
          requiredBy: [{ parent: 'pkg1', versionRange: '^1.0.0' }],
          conflictType: 'version' as const,
        },
      ];
      
      const resolutions = manager.resolveConflicts(conflicts);
      
      expect(resolutions[0].reason).toBeDefined();
      expect(resolutions[0].reason.length).toBeGreaterThan(0);
    });
  });
  
  describe('Package.json Updates', () => {
    it('should generate dependencies update', () => {
      const packages = [
        { name: 'react', version: '^18.0.0', type: 'dependency' },
        { name: 'vue', version: '^3.0.0', type: 'dependency' },
      ];
      
      const update = manager.generatePackageJsonUpdate(packages);
      
      expect(update.dependencies).toHaveProperty('react', '^18.0.0');
      expect(update.dependencies).toHaveProperty('vue', '^3.0.0');
    });
    
    it('should generate devDependencies update', () => {
      const packages = [
        { name: 'vitest', version: '^1.0.0', type: 'devDependency' },
      ];
      
      const update = manager.generatePackageJsonUpdate(packages);
      
      expect(update.devDependencies).toHaveProperty('vitest', '^1.0.0');
    });
    
    it('should merge with existing dependencies', () => {
      const packages = [
        { name: 'lodash', version: '^4.17.0', type: 'dependency' },
      ];
      
      const existing = {
        dependencies: { react: '^18.0.0' },
        devDependencies: {},
      };
      
      const update = manager.generatePackageJsonUpdate(packages, existing);
      
      expect(update.dependencies).toHaveProperty('react', '^18.0.0');
      expect(update.dependencies).toHaveProperty('lodash', '^4.17.0');
    });
    
    it('should handle peer dependencies', () => {
      const packages = [
        { name: 'react', version: '>=16.8.0', type: 'peerDependency' },
      ];
      
      const update = manager.generatePackageJsonUpdate(packages);
      
      expect(update.peerDependencies).toHaveProperty('react', '>=16.8.0');
    });
  });
  
  describe('Package Name Validation', () => {
    it('should validate correct package names', () => {
      const validation = manager.validatePackageName('react');
      
      expect(validation.valid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });
    
    it('should validate scoped packages', () => {
      const validation = manager.validatePackageName('@mui/material');
      
      expect(validation.valid).toBe(true);
    });
    
    it('should reject empty names', () => {
      const validation = manager.validatePackageName('');
      
      expect(validation.valid).toBe(false);
      expect(validation.errors.length).toBeGreaterThan(0);
    });
    
    it('should reject names with spaces', () => {
      const validation = manager.validatePackageName('my package');
      
      expect(validation.valid).toBe(false);
      expect(validation.errors.some((e) => e.includes('space'))).toBe(true);
    });
    
    it('should reject names starting with dot', () => {
      const validation = manager.validatePackageName('.hidden');
      
      expect(validation.valid).toBe(false);
    });
    
    it('should reject uppercase letters', () => {
      const validation = manager.validatePackageName('MyPackage');
      
      expect(validation.valid).toBe(false);
    });
    
    it('should reject too long names', () => {
      const longName = 'a'.repeat(215);
      const validation = manager.validatePackageName(longName);
      
      expect(validation.valid).toBe(false);
      expect(validation.errors.some((e) => e.includes('214'))).toBe(true);
    });
  });
  
  describe('Install Commands', () => {
    it('should generate npm install command', () => {
      const packages = [
        { name: 'react', version: 'latest', type: 'dependency' },
      ];
      
      const commands = manager.generateInstallCommands(packages, { packageManager: 'npm' });
      
      expect(commands[0]).toContain('npm install');
      expect(commands[0]).toContain('react');
    });
    
    it('should generate yarn add command', () => {
      const packages = [
        { name: 'vue', version: 'latest', type: 'dependency' },
      ];
      
      const commands = manager.generateInstallCommands(packages, { packageManager: 'yarn' });
      
      expect(commands[0]).toContain('yarn add');
    });
    
    it('should generate pnpm add command', () => {
      const packages = [
        { name: 'svelte', version: 'latest', type: 'dependency' },
      ];
      
      const commands = manager.generateInstallCommands(packages, { packageManager: 'pnpm' });
      
      expect(commands[0]).toContain('pnpm add');
    });
    
    it('should add dev flag', () => {
      const packages = [
        { name: 'vitest', version: 'latest', type: 'devDependency' },
      ];
      
      const commands = manager.generateInstallCommands(packages);
      
      expect(commands[0]).toContain('--save-dev');
    });
    
    it('should add exact flag', () => {
      const packages = [
        { name: 'react', version: '18.0.0', type: 'dependency' },
      ];
      
      const commands = manager.generateInstallCommands(packages, { saveExact: true });
      
      expect(commands[0]).toMatch(/--save-exact|--exact/);
    });
    
    it('should add force flag', () => {
      const packages = [
        { name: 'pkg', version: 'latest', type: 'dependency' },
      ];
      
      const commands = manager.generateInstallCommands(packages, { force: true });
      
      expect(commands[0]).toContain('--force');
    });
    
    it('should add legacy peer deps flag', () => {
      const packages = [
        { name: 'pkg', version: 'latest', type: 'dependency' },
      ];
      
      const commands = manager.generateInstallCommands(packages, { legacy: true });
      
      expect(commands[0]).toContain('--legacy-peer-deps');
    });
    
    it('should include version in command', () => {
      const packages = [
        { name: 'react', version: '18.0.0', type: 'dependency' },
      ];
      
      const commands = manager.generateInstallCommands(packages);
      
      expect(commands[0]).toContain('react@18.0.0');
    });
  });
  
  describe('Package Installation', () => {
    it('should install packages', async () => {
      const result = await manager.installPackages(['react', 'vue']);
      
      expect(result.installed.length).toBeGreaterThan(0);
      expect(result.duration).toBeGreaterThanOrEqual(0);
    });
    
    it('should track installed packages', async () => {
      const result = await manager.installPackages(['lodash']);
      
      expect(result.installed).toContain('lodash');
      expect(manager.isInstalled('lodash')).toBe(true);
    });
    
    it('should skip already installed packages', async () => {
      const first = await manager.installPackages(['axios']);
      expect(first.installed).toContain('axios');
      
      const result = await manager.installPackages(['axios']);
      expect(result.skipped).toContain('axios');
    });
    
    it('should validate package names before install', async () => {
      const result = await manager.installPackages(['Invalid Package']);
      
      expect(result.failed.length).toBeGreaterThan(0);
      expect(result.warnings.length).toBeGreaterThan(0);
    });
    
    it('should return duration', async () => {
      const result = await manager.installPackages(['pkg1', 'pkg2']);
      
      expect(result.duration).toBeGreaterThanOrEqual(0);
    });
  });
  
  describe('Package Management', () => {
    it('should check if package is installed', async () => {
      await manager.installPackages(['react']);
      
      expect(manager.isInstalled('react')).toBe(true);
      expect(manager.isInstalled('vue')).toBe(false);
    });
    
    it('should get installed version', async () => {
      const result = await manager.installPackages(['react@18.0.0']);
      
      expect(result.installed).toContain('react');
      const version = manager.getInstalledVersion('react');
      expect(version).toBe('18.0.0');
    });
    
    it('should get all installed packages', async () => {
      await manager.installPackages(['react', 'vue', 'svelte']);
      
      const installed = manager.getInstalledPackages();
      expect(installed.size).toBeGreaterThanOrEqual(3);
    });
    
    it('should uninstall packages', async () => {
      await manager.installPackages(['lodash']);
      
      const result = manager.uninstall('lodash');
      expect(result).toBe(true);
      expect(manager.isInstalled('lodash')).toBe(false);
    });
    
    it('should clear all installed packages', async () => {
      await manager.installPackages(['react', 'vue', 'angular']);
      
      manager.clearInstalled();
      expect(manager.getInstalledPackages().size).toBe(0);
    });
  });
  
  describe('Package Manager Selection', () => {
    it('should get current package manager', () => {
      expect(manager.getPackageManager()).toBe('npm');
    });
    
    it('should set package manager', () => {
      manager.setPackageManager('yarn');
      expect(manager.getPackageManager()).toBe('yarn');
    });
    
    it('should use selected package manager in commands', () => {
      manager.setPackageManager('pnpm');
      
      const packages = [{ name: 'react', version: 'latest', type: 'dependency' }];
      const commands = manager.generateInstallCommands(packages);
      
      expect(commands[0]).toContain('pnpm');
    });
  });
});
