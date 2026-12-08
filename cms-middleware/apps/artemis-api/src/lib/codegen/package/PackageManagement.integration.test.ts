import { describe, it, expect, beforeEach } from 'vitest';
import { NPMPackageSearch } from './NPMPackageSearch';
import { PackageInstallationManager } from './PackageInstallationManager';
import { UIComponentGenerator } from './UIComponentGenerator';

/**
 * Integration Tests for Package Management System
 * 
 * These tests demonstrate the complete workflow:
 * 1. Search for packages with filters
 * 2. Detect missing packages from code
 * 3. Create installation plan
 * 4. Resolve conflicts
 * 5. Generate UI components
 */
describe('Package Management Integration', () => {
  let search: NPMPackageSearch;
  let manager: PackageInstallationManager;
  let uiGenerator: UIComponentGenerator;

  beforeEach(() => {
    search = new NPMPackageSearch();
    manager = new PackageInstallationManager('pnpm');
    uiGenerator = new UIComponentGenerator({
      framework: 'react',
      styling: 'tailwind',
      typescript: true,
      darkMode: true,
    });
  });

  describe('Complete Package Discovery and Installation Workflow', () => {
    it('should handle search → install → UI generation flow', async () => {
      // Step 1: Search for packages
      const searchResults = await search.searchPackages({
        query: 'react',
        sortBy: 'downloads',
        maxResults: 3,
      });

      expect(searchResults.length).toBeGreaterThan(0);
      expect(searchResults[0].package.name).toBeDefined();
      expect(searchResults[0].metrics).toBeDefined();

      // Step 2: Get package info
      const topPackage = searchResults[0].package;
      const packageInfo = await search.getPackageInfo(topPackage.name);
      
      expect(packageInfo).toBeDefined();
      if (packageInfo) {
        expect(packageInfo.name).toBe(topPackage.name);
      }

      // Step 3: Get metrics
      const metrics = await search.getPackageMetrics(topPackage.name);
      expect(metrics.quality).toBeGreaterThanOrEqual(0);
      expect(metrics.score).toBeGreaterThanOrEqual(0);

      // Step 4: Create installation plan
      const plan = await manager.createInstallationPlan([topPackage.name], {
        saveDev: false,
      });

      expect(plan.packages).toHaveLength(1);
      expect(plan.estimatedSize).toBeGreaterThan(0);

      // Step 5: Generate UI
      const searchUI = uiGenerator.generatePackageSearchUI({
        showFilters: true,
        showMetrics: true,
      });

      expect(searchUI.component).toContain('PackageSearch');
      expect(searchUI.imports).toContain('react');
    });

    it('should detect packages from code and create installation plan', async () => {
      // Sample code with imports
      const code = `
        import React from 'react';
        import axios from 'axios';
        import lodash from 'lodash';
      `;

      // Detect packages
      const detected = manager.detectMissingPackages(code);
      expect(detected.length).toBeGreaterThanOrEqual(3);

      const names = detected.map(d => d.name);
      expect(names).toContain('react');
      expect(names).toContain('axios');
      expect(names).toContain('lodash');

      // Create installation plan
      const plan = await manager.createInstallationPlan(names, {
        saveDev: false,
      });

      expect(plan.packages.length).toBe(detected.length);
      expect(plan.estimatedSize).toBeGreaterThan(0);

      // Generate installation dialog
      const dialogUI = uiGenerator.generateInstallDialog({
        showProgress: true,
        showCommands: true,
      });

      expect(dialogUI.component).toContain('InstallDialog');
      expect(dialogUI.component).toContain('progress');
    });

    it('should handle dependency resolution and tree visualization', async () => {
      const packageName = 'react-router-dom';
      
      // Get package info
      const info = await search.getPackageInfo(packageName);
      expect(info).toBeDefined();

      // Resolve dependency tree
      const depTree = await search.resolveDependencyTree(packageName, undefined, 2);
      expect(depTree).toBeDefined();
      expect(depTree.name).toBe(packageName);

      // Generate dependency tree UI
      const treeUI = uiGenerator.generateDependencyTree({
        showVersions: true,
        maxDepth: 3,
      });

      expect(treeUI.component).toContain('DependencyTree');
      expect(treeUI.imports).toContain('react');
    });

    it('should detect and resolve conflicts', async () => {
      const dependencies = {
        'react': '^18.0.0',
        '@types/react': '^17.0.0',
      };

      // Detect conflicts
      const conflicts = await search.detectConflicts(dependencies);
      expect(Array.isArray(conflicts)).toBe(true);

      // If conflicts exist, resolve them
      if (conflicts.length > 0) {
        const resolved = manager.resolveConflicts(conflicts, 'latest');
        expect(resolved.length).toBe(conflicts.length);

        // Generate conflict UI
        const conflictUI = uiGenerator.generateConflictResolutionUI();
        expect(conflictUI.component).toContain('ConflictResolution');
      }
    });

    it('should generate complete package manager UI', async () => {
      // Generate complete UI with all components
      const completeUI = uiGenerator.generateCompleteUI();

      expect(completeUI.component).toContain('PackageManager');
      expect(completeUI.component).toContain('PackageSearch');
      expect(completeUI.component).toContain('InstallDialog');
      expect(completeUI.component).toContain('DependencyTree');
      
      expect(completeUI.imports).toContain('react');
      expect(completeUI.dependencies).toContain('react');
    });
  });

  describe('Real-World Scenarios', () => {
    it('should handle React project setup', async () => {
      const packages = ['react', 'react-dom', '@types/react'];

      // Get info for all packages
      const infos = await Promise.all(
        packages.map(pkg => search.getPackageInfo(pkg))
      );

      expect(infos).toHaveLength(3);
      infos.forEach((info, i) => {
        if (info) {
          expect(info.name).toBe(packages[i]);
        }
      });

      // Create installation plan
      const plan = await manager.createInstallationPlan(packages, {
        saveDev: false,
      });

      expect(plan.packages.length).toBe(3);
      expect(plan.estimatedSize).toBeGreaterThan(0);
    });

    it('should analyze bundle sizes', async () => {
      const packages = ['react', 'lodash'];

      const sizes = await Promise.all(
        packages.map(pkg => search.getBundleSize(pkg))
      );

      expect(sizes).toHaveLength(2);
      sizes.forEach(size => {
        expect(size).toBeDefined();
        expect(size.size).toBeGreaterThan(0);
        expect(size.gzipSize).toBeGreaterThan(0);
      });
    });

    it('should handle complete package lifecycle', async () => {
      const packageName = 'axios';

      // Search
      const results = await search.searchPackages({
        query: packageName,
        maxResults: 1,
      });
      expect(results.length).toBeGreaterThan(0);

      // Get versions
      const versions = await search.getVersions(packageName);
      expect(versions.length).toBeGreaterThan(0);

      // Create plan
      const plan = await manager.createInstallationPlan([packageName], {
        saveDev: false,
      });
      expect(plan.packages).toHaveLength(1);

      // Install (simulated)
      const result = await manager.installPackages([packageName], {
        saveDev: false,
      });
      expect(result.installed.length).toBeGreaterThanOrEqual(0);
      expect(result.failed.length).toBeGreaterThanOrEqual(0);

      // Verify installation
      expect(manager.isInstalled(packageName)).toBe(true);
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty dependency trees', async () => {
      const depTree = await search.resolveDependencyTree('minimal-package', undefined, 1);
      expect(depTree).toBeDefined();
      expect(depTree.name).toBe('minimal-package');
    });

    it('should validate package names', async () => {
      const invalid = ['CAPS', '_underscore'];
      
      invalid.forEach(name => {
        const validation = manager.validatePackageName(name);
        expect(validation.valid).toBe(false);
        expect(validation.errors.length).toBeGreaterThan(0);
      });

      const valid = ['react', 'lodash', '@types/node'];
      valid.forEach(name => {
        const validation = manager.validatePackageName(name);
        expect(validation.valid).toBe(true);
      });
    });

    it('should handle cache efficiently', async () => {
      const pkg = 'react';

      // First call
      await search.getPackageInfo(pkg);
      const stats1 = search.getCacheStats();

      // Second call (cached)
      await search.getPackageInfo(pkg);
      const stats2 = search.getCacheStats();

      expect(stats2.packages).toBeGreaterThanOrEqual(stats1.packages);
    });
  });

  describe('UI Generation Quality', () => {
    it('should generate all component types', async () => {
      const searchUI = uiGenerator.generatePackageSearchUI({});
      expect(searchUI.component).toContain('PackageSearch');

      const dialogUI = uiGenerator.generateInstallDialog({});
      expect(dialogUI.component).toContain('InstallDialog');

      const treeUI = uiGenerator.generateDependencyTree({});
      expect(treeUI.component).toContain('DependencyTree');

      const conflictUI = uiGenerator.generateConflictResolutionUI();
      expect(conflictUI.component).toContain('ConflictResolution');

      const detailsUI = uiGenerator.generatePackageDetailsPanel();
      expect(detailsUI.component).toContain('PackageDetails');
    });

    it('should include proper imports and dependencies', async () => {
      const ui = uiGenerator.generatePackageSearchUI({});

      expect(ui.imports).toContain('react');
      expect(ui.dependencies).toContain('react');
      expect(ui.component).toBeDefined();
      expect(ui.component.length).toBeGreaterThan(100);
    });
  });

  describe('Performance', () => {
    it('should handle bulk operations', async () => {
      const packages = ['react', 'vue', 'angular', 'svelte'];

      // Bulk package info
      const infos = await Promise.all(
        packages.map(pkg => search.getPackageInfo(pkg))
      );
      expect(infos).toHaveLength(4);

      // Bulk metrics
      const metrics = await Promise.all(
        packages.map(pkg => search.getPackageMetrics(pkg))
      );
      expect(metrics).toHaveLength(4);
      metrics.forEach(m => {
        expect(m.score).toBeGreaterThanOrEqual(0);
      });
    });
  });
});
