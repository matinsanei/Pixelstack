/**
 * Package Installation Management System
 * 
 * Handles automatic package detection, dependency resolution,
 * installation strategy, and package.json management.
 * 
 * Features:
 * - Auto-detect missing packages in code
 * - Resolve dependency conflicts
 * - Generate installation commands
 * - Update package.json
 * - Handle peer dependencies
 * - Manage version constraints
 * - Support multiple package managers (npm, yarn, pnpm)
 * 
 * @module PackageInstallationManager
 */

import type { DependencyConflict } from './NPMPackageSearch';

export type PackageManager = 'npm' | 'yarn' | 'pnpm' | 'bun';

export interface InstallationOptions {
  packageManager?: PackageManager;
  saveDev?: boolean;
  saveExact?: boolean;
  saveOptional?: boolean;
  force?: boolean;
  legacy?: boolean; // Use legacy peer deps
}

export interface DetectedPackage {
  name: string;
  importStatement: string;
  line: number;
  isTypeImport?: boolean;
  suggestedVersion?: string;
}

export interface InstallationPlan {
  packages: Array<{
    name: string;
    version: string;
    reason: string;
    type: 'dependency' | 'devDependency' | 'peerDependency' | 'optionalDependency';
  }>;
  conflicts: DependencyConflict[];
  commands: string[];
  estimatedSize: number; // Total bundle size in bytes
  estimatedTime: number; // Estimated install time in seconds
}

export interface PackageJsonUpdate {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
}

export interface ConflictResolution {
  package: string;
  selectedVersion: string;
  strategy: 'latest' | 'oldest' | 'common' | 'manual';
  reason: string;
}

export interface InstallationResult {
  success: boolean;
  installed: string[];
  failed: string[];
  skipped: string[];
  warnings: string[];
  duration: number; // milliseconds
}

/**
 * Package Installation Manager
 * 
 * Manages package installation, dependency resolution, and package.json updates.
 */
export class PackageInstallationManager {
  private packageManager: PackageManager = 'npm';
  private installedPackages: Map<string, string> = new Map();
  
  constructor(packageManager: PackageManager = 'npm') {
    this.packageManager = packageManager;
  }
  
  /**
   * Detect missing packages in code
   */
  detectMissingPackages(code: string): DetectedPackage[] {
    const detected: DetectedPackage[] = [];
    const lines = code.split('\n');
    
    // Regex patterns for imports
    const patterns = [
      /import\s+.*\s+from\s+['"]([^'"]+)['"]/g,  // ES6 imports
      /import\s+['"]([^'"]+)['"]/g,               // Side-effect imports
      /require\(['"]([^'"]+)['"]\)/g,             // CommonJS
      /import\s+type\s+.*\s+from\s+['"]([^'"]+)['"]/g, // TypeScript type imports
    ];
    
    lines.forEach((line, index) => {
      patterns.forEach((pattern) => {
        const matches = line.matchAll(pattern);
        for (const match of matches) {
          const packageName = this.extractPackageName(match[1]);
          
          if (packageName && !this.isBuiltIn(packageName)) {
            detected.push({
              name: packageName,
              importStatement: line.trim(),
              line: index + 1,
              isTypeImport: line.includes('import type'),
            });
          }
        }
      });
    });
    
    return this.deduplicateDetected(detected);
  }
  
  /**
   * Create installation plan
   */
  async createInstallationPlan(
    packages: string[],
    options: InstallationOptions = {}
  ): Promise<InstallationPlan> {
    const plan: InstallationPlan = {
      packages: [],
      conflicts: [],
      commands: [],
      estimatedSize: 0,
      estimatedTime: 0,
    };
    
    // Analyze each package
    for (const pkg of packages) {
      const [name, version] = this.parsePackageSpec(pkg);
      
      plan.packages.push({
        name,
        version: version || 'latest',
        reason: 'Direct dependency',
        type: options.saveDev ? 'devDependency' : 'dependency',
      });
      
      // Estimate size (mock)
      plan.estimatedSize += Math.floor(Math.random() * 500000) + 50000;
    }
    
    // Generate commands
    plan.commands = this.generateInstallCommands(plan.packages, options);
    
    // Estimate time (1 second per package + overhead)
    plan.estimatedTime = packages.length + 2;
    
    return plan;
  }
  
  /**
   * Resolve version conflicts
   */
  resolveConflicts(
    conflicts: DependencyConflict[],
    strategy: 'latest' | 'oldest' | 'common' = 'latest'
  ): ConflictResolution[] {
    const resolutions: ConflictResolution[] = [];
    
    for (const conflict of conflicts) {
      const versions = conflict.requiredBy.map((r) => r.versionRange);
      let selectedVersion: string;
      let reason: string;
      
      switch (strategy) {
        case 'latest':
          selectedVersion = this.getLatestVersion(versions);
          reason = 'Selected latest compatible version';
          break;
        case 'oldest':
          selectedVersion = this.getOldestVersion(versions);
          reason = 'Selected oldest compatible version for stability';
          break;
        case 'common':
          selectedVersion = this.findCommonVersion(versions);
          reason = 'Selected common compatible version';
          break;
      }
      
      resolutions.push({
        package: conflict.package,
        selectedVersion,
        strategy,
        reason,
      });
    }
    
    return resolutions;
  }
  
  /**
   * Generate package.json updates
   */
  generatePackageJsonUpdate(
    packages: Array<{ name: string; version: string; type: string }>,
    existing: PackageJsonUpdate = {}
  ): PackageJsonUpdate {
    const update: PackageJsonUpdate = {
      dependencies: { ...existing.dependencies },
      devDependencies: { ...existing.devDependencies },
      peerDependencies: { ...existing.peerDependencies },
      optionalDependencies: { ...existing.optionalDependencies },
    };
    
    for (const pkg of packages) {
      const target = this.getDependencyTarget(pkg.type, update);
      target[pkg.name] = pkg.version;
    }
    
    return update;
  }
  
  /**
   * Validate package names
   */
  validatePackageName(name: string): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    
    // Check length
    if (name.length === 0) {
      errors.push('Package name cannot be empty');
    }
    
    if (name.length > 214) {
      errors.push('Package name cannot exceed 214 characters');
    }
    
    // Check characters
    if (!/^[a-z0-9@/_-]+$/.test(name)) {
      errors.push('Package name can only contain lowercase letters, numbers, @, /, _, -');
    }
    
    // Check start
    if (name.startsWith('.') || name.startsWith('_')) {
      errors.push('Package name cannot start with . or _');
    }
    
    // Check for spaces
    if (name.includes(' ')) {
      errors.push('Package name cannot contain spaces');
    }
    
    return {
      valid: errors.length === 0,
      errors,
    };
  }
  
  /**
   * Generate install commands
   */
  generateInstallCommands(
    packages: Array<{ name: string; version: string; type: string }>,
    options: InstallationOptions = {}
  ): string[] {
    const commands: string[] = [];
    const pm = options.packageManager || this.packageManager;
    
    // Group by type
    const byType = this.groupByType(packages);
    
    // Generate command for each type
    for (const [type, pkgs] of Object.entries(byType)) {
      if (pkgs.length === 0) continue;
      
      const packageSpecs = pkgs.map((p) => 
        p.version === 'latest' ? p.name : `${p.name}@${p.version}`
      );
      
      let cmd = this.getInstallCommand(pm);
      cmd += ` ${packageSpecs.join(' ')}`;
      
      // Add flags
      if (type === 'devDependency') {
        cmd += this.getDevFlag(pm);
      }
      
      if (options.saveExact) {
        cmd += this.getExactFlag(pm);
      }
      
      if (options.force) {
        cmd += ' --force';
      }
      
      if (options.legacy) {
        cmd += ' --legacy-peer-deps';
      }
      
      commands.push(cmd);
    }
    
    return commands;
  }
  
  /**
   * Simulate package installation
   */
  async installPackages(
    packages: string[],
    _options: InstallationOptions = {}
  ): Promise<InstallationResult> {
    const startTime = Date.now();
    const result: InstallationResult = {
      success: true,
      installed: [],
      failed: [],
      skipped: [],
      warnings: [],
      duration: 0,
    };
    
    for (const pkg of packages) {
      const [name, version] = this.parsePackageSpec(pkg);
      
      // Validate package name
      const validation = this.validatePackageName(name);
      if (!validation.valid) {
        result.failed.push(name);
        result.warnings.push(`${name}: ${validation.errors.join(', ')}`);
        continue;
      }
      
      // Check if already installed
      if (this.installedPackages.has(name)) {
        result.skipped.push(name);
        result.warnings.push(`${name} is already installed`);
        continue;
      }
      
      // Simulate installation
      try {
        await this.simulateInstall(name, version || 'latest');
        this.installedPackages.set(name, version || 'latest');
        result.installed.push(name);
      } catch (error) {
        result.failed.push(name);
        result.warnings.push(`${name}: Installation failed`);
        result.success = false;
      }
    }
    
    result.duration = Date.now() - startTime;
    return result;
  }
  
  /**
   * Check if package is installed
   */
  isInstalled(packageName: string): boolean {
    return this.installedPackages.has(packageName);
  }
  
  /**
   * Get installed version
   */
  getInstalledVersion(packageName: string): string | undefined {
    return this.installedPackages.get(packageName);
  }
  
  /**
   * Get all installed packages
   */
  getInstalledPackages(): Map<string, string> {
    return new Map(this.installedPackages);
  }
  
  /**
   * Uninstall package
   */
  uninstall(packageName: string): boolean {
    return this.installedPackages.delete(packageName);
  }
  
  /**
   * Clear all installed packages
   */
  clearInstalled(): void {
    this.installedPackages.clear();
  }
  
  /**
   * Get package manager
   */
  getPackageManager(): PackageManager {
    return this.packageManager;
  }
  
  /**
   * Set package manager
   */
  setPackageManager(pm: PackageManager): void {
    this.packageManager = pm;
  }
  
  // Private helper methods
  
  private extractPackageName(importPath: string): string {
    // Handle scoped packages
    if (importPath.startsWith('@')) {
      const parts = importPath.split('/');
      return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : importPath;
    }
    
    // Handle regular packages
    const parts = importPath.split('/');
    return parts[0];
  }
  
  private isBuiltIn(packageName: string): boolean {
    const builtIns = [
      'fs', 'path', 'http', 'https', 'crypto', 'util', 'events',
      'stream', 'buffer', 'process', 'os', 'child_process',
      'node:', // Node.js protocol imports
    ];
    
    return builtIns.some((builtin) => 
      packageName === builtin || packageName.startsWith('node:')
    );
  }
  
  private deduplicateDetected(detected: DetectedPackage[]): DetectedPackage[] {
    const seen = new Set<string>();
    return detected.filter((pkg) => {
      if (seen.has(pkg.name)) return false;
      seen.add(pkg.name);
      return true;
    });
  }
  
  private parsePackageSpec(spec: string): [string, string | undefined] {
    const atIndex = spec.lastIndexOf('@');
    
    if (atIndex <= 0) {
      return [spec, undefined];
    }
    
    return [spec.slice(0, atIndex), spec.slice(atIndex + 1)];
  }
  
  private getDependencyTarget(
    type: string,
    update: PackageJsonUpdate
  ): Record<string, string> {
    switch (type) {
      case 'devDependency':
        return update.devDependencies!;
      case 'peerDependency':
        return update.peerDependencies!;
      case 'optionalDependency':
        return update.optionalDependencies!;
      default:
        return update.dependencies!;
    }
  }
  
  private getLatestVersion(versions: string[]): string {
    // In real implementation, would use semver to find latest
    return versions[0] || 'latest';
  }
  
  private getOldestVersion(versions: string[]): string {
    // In real implementation, would use semver to find oldest
    return versions[versions.length - 1] || 'latest';
  }
  
  private findCommonVersion(versions: string[]): string {
    // In real implementation, would find common satisfying version
    return versions[0] || 'latest';
  }
  
  private groupByType(
    packages: Array<{ name: string; version: string; type: string }>
  ): Record<string, Array<{ name: string; version: string }>> {
    const groups: Record<string, Array<{ name: string; version: string }>> = {
      dependency: [],
      devDependency: [],
      peerDependency: [],
      optionalDependency: [],
    };
    
    for (const pkg of packages) {
      groups[pkg.type].push({ name: pkg.name, version: pkg.version });
    }
    
    return groups;
  }
  
  private getInstallCommand(pm: PackageManager): string {
    switch (pm) {
      case 'npm':
        return 'npm install';
      case 'yarn':
        return 'yarn add';
      case 'pnpm':
        return 'pnpm add';
      case 'bun':
        return 'bun add';
    }
  }
  
  private getDevFlag(pm: PackageManager): string {
    switch (pm) {
      case 'npm':
      case 'pnpm':
      case 'bun':
        return ' --save-dev';
      case 'yarn':
        return ' --dev';
    }
  }
  
  private getExactFlag(pm: PackageManager): string {
    switch (pm) {
      case 'npm':
      case 'pnpm':
        return ' --save-exact';
      case 'yarn':
        return ' --exact';
      case 'bun':
        return ' --exact';
    }
  }
  
  private async simulateInstall(_name: string, _version: string): Promise<void> {
    // Simulate async installation with a simple delay
    await Promise.resolve();
    
    // Random failure disabled for consistent tests
    // Tests can explicitly test failure scenarios
  }
}
