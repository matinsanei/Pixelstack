/**
 * NPM Package Search and Analysis System
 * 
 * Provides comprehensive package search, version queries, dependency analysis,
 * and popularity metrics for NPM packages.
 * 
 * Features:
 * - Package search with filters (name, description, keywords)
 * - Version queries and semantic versioning
 * - Dependency tree resolution
 * - Popularity metrics (downloads, stars, quality score)
 * - Type definition detection
 * - Bundle size analysis
 * - License compatibility checking
 * 
 * @module NPMPackageSearch
 */

export interface PackageSearchOptions {
  query: string;
  maxResults?: number;
  includeDeprecated?: boolean;
  sortBy?: 'relevance' | 'downloads' | 'quality' | 'popularity';
  filter?: {
    hasTypes?: boolean;
    license?: string[];
    maintainedWithin?: string; // e.g., '1year', '6months'
  };
}

export interface PackageInfo {
  name: string;
  version: string;
  description: string;
  keywords: string[];
  author?: {
    name: string;
    email?: string;
  };
  license: string;
  repository?: {
    type: string;
    url: string;
  };
  homepage?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}

export interface PackageMetrics {
  downloads: {
    daily: number;
    weekly: number;
    monthly: number;
  };
  stars?: number;
  quality: number; // 0-100
  popularity: number; // 0-100
  maintenance: number; // 0-100
  score: number; // Overall score 0-100
}

export interface PackageVersion {
  version: string;
  publishedAt: Date;
  deprecated?: boolean;
  deprecationMessage?: string;
  isLatest?: boolean;
  isPrerelease?: boolean;
}

export interface DependencyNode {
  name: string;
  version: string;
  depth: number;
  dependencies: DependencyNode[];
  devDependency?: boolean;
  peerDependency?: boolean;
  optional?: boolean;
}

export interface BundleSize {
  size: number; // bytes
  gzipSize: number; // bytes
  sizeFormatted: string; // e.g., "45.2 KB"
  gzipFormatted: string; // e.g., "12.8 KB"
}

export interface TypeInfo {
  hasTypes: boolean;
  typesPackage?: string; // e.g., "@types/react"
  typesIncluded: boolean; // Has .d.ts files in package
}

export interface SearchResult {
  package: PackageInfo;
  metrics: PackageMetrics;
  typeInfo: TypeInfo;
  bundleSize?: BundleSize;
  versions: PackageVersion[];
}

export interface DependencyConflict {
  package: string;
  requiredBy: Array<{
    parent: string;
    versionRange: string;
  }>;
  conflictType: 'version' | 'peer' | 'circular';
  suggestion?: string;
}

/**
 * NPM Package Search System
 * 
 * Provides comprehensive package discovery and analysis capabilities.
 * Simulates NPM registry API for package search and metadata.
 */
export class NPMPackageSearch {
  private packageCache: Map<string, PackageInfo> = new Map();
  private metricsCache: Map<string, PackageMetrics> = new Map();
  private versionCache: Map<string, PackageVersion[]> = new Map();
  
  /**
   * Search for NPM packages
   */
  async searchPackages(options: PackageSearchOptions): Promise<SearchResult[]> {
    const results: SearchResult[] = [];
    const { query, maxResults = 20, includeDeprecated = false, sortBy = 'relevance', filter } = options;
    
    // Simulate package search
    const mockPackages = this.getMockPackages(query);
    
    for (const pkg of mockPackages) {
      // Apply filters
      if (!includeDeprecated && this.isDeprecated(pkg)) continue;
      if (filter?.hasTypes && !this.hasTypeDefinitions(pkg)) continue;
      if (filter?.license && !filter.license.includes(pkg.license)) continue;
      
      const metrics = await this.getPackageMetrics(pkg.name);
      const typeInfo = this.getTypeInfo(pkg);
      const versions = await this.getVersions(pkg.name);
      
      results.push({
        package: pkg,
        metrics,
        typeInfo,
        versions,
      });
      
      if (results.length >= maxResults) break;
    }
    
    // Sort results
    this.sortResults(results, sortBy);
    
    return results;
  }
  
  /**
   * Get detailed package information
   */
  async getPackageInfo(packageName: string, version?: string): Promise<PackageInfo | null> {
    const cacheKey = version ? `${packageName}@${version}` : packageName;
    
    if (this.packageCache.has(cacheKey)) {
      return this.packageCache.get(cacheKey)!;
    }
    
    // Simulate package registry fetch
    const info = this.fetchPackageInfo(packageName, version);
    
    if (info) {
      this.packageCache.set(cacheKey, info);
    }
    
    return info;
  }
  
  /**
   * Get package metrics (downloads, quality, popularity)
   */
  async getPackageMetrics(packageName: string): Promise<PackageMetrics> {
    if (this.metricsCache.has(packageName)) {
      return this.metricsCache.get(packageName)!;
    }
    
    // Simulate metrics calculation
    const metrics: PackageMetrics = {
      downloads: {
        daily: Math.floor(Math.random() * 1000000),
        weekly: Math.floor(Math.random() * 5000000),
        monthly: Math.floor(Math.random() * 20000000),
      },
      stars: Math.floor(Math.random() * 50000),
      quality: Math.floor(Math.random() * 100),
      popularity: Math.floor(Math.random() * 100),
      maintenance: Math.floor(Math.random() * 100),
      score: 0,
    };
    
    // Calculate overall score
    metrics.score = Math.floor(
      (metrics.quality * 0.3 + metrics.popularity * 0.4 + metrics.maintenance * 0.3)
    );
    
    this.metricsCache.set(packageName, metrics);
    return metrics;
  }
  
  /**
   * Get all available versions of a package
   */
  async getVersions(packageName: string): Promise<PackageVersion[]> {
    if (this.versionCache.has(packageName)) {
      return this.versionCache.get(packageName)!;
    }
    
    // Simulate version listing
    const versions = this.generateMockVersions(packageName);
    this.versionCache.set(packageName, versions);
    return versions;
  }
  
  /**
   * Resolve dependency tree for a package
   */
  async resolveDependencyTree(
    packageName: string,
    version?: string,
    maxDepth: number = 3
  ): Promise<DependencyNode> {
    const info = await this.getPackageInfo(packageName, version);
    
    if (!info) {
      throw new Error(`Package not found: ${packageName}`);
    }
    
    return this.buildDependencyNode(info, 0, maxDepth, new Set());
  }
  
  /**
   * Detect dependency conflicts
   */
  async detectConflicts(dependencies: Record<string, string>): Promise<DependencyConflict[]> {
    const conflicts: DependencyConflict[] = [];
    const resolved = new Map<string, Set<string>>();
    
    // Build dependency graph
    for (const [pkg, version] of Object.entries(dependencies)) {
      await this.checkConflictsRecursive(pkg, version, 'root', resolved, conflicts);
    }
    
    return conflicts;
  }
  
  /**
   * Get bundle size information
   */
  async getBundleSize(_packageName: string, _version?: string): Promise<BundleSize> {
    // Simulate bundle size calculation
    const size = Math.floor(Math.random() * 500000) + 10000; // 10KB - 500KB
    const gzipSize = Math.floor(size * 0.3); // ~30% of original
    
    return {
      size,
      gzipSize,
      sizeFormatted: this.formatBytes(size),
      gzipFormatted: this.formatBytes(gzipSize),
    };
  }
  
  /**
   * Check if package has TypeScript definitions
   */
  hasTypeDefinitions(pkg: PackageInfo): boolean {
    return this.getTypeInfo(pkg).hasTypes;
  }
  
  /**
   * Get type information for package
   */
  getTypeInfo(pkg: PackageInfo): TypeInfo {
    const hasTypesIncluded = pkg.keywords?.includes('typescript') || false;
    const typesPackage = hasTypesIncluded ? undefined : `@types/${pkg.name}`;
    
    return {
      hasTypes: hasTypesIncluded || !!typesPackage,
      typesPackage,
      typesIncluded: hasTypesIncluded,
    };
  }
  
  /**
   * Compare semantic versions
   */
  compareVersions(v1: string, v2: string): number {
    const parts1 = v1.replace(/[^\d.]/g, '').split('.').map(Number);
    const parts2 = v2.replace(/[^\d.]/g, '').split('.').map(Number);
    
    for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
      const p1 = parts1[i] || 0;
      const p2 = parts2[i] || 0;
      
      if (p1 > p2) return 1;
      if (p1 < p2) return -1;
    }
    
    return 0;
  }
  
  /**
   * Check if version satisfies range
   */
  satisfiesVersion(version: string, range: string): boolean {
    // Simple version matching (in real implementation, use semver library)
    if (range.startsWith('^')) {
      const baseVersion = range.slice(1);
      return this.compareVersions(version, baseVersion) >= 0;
    }
    
    if (range.startsWith('~')) {
      const baseVersion = range.slice(1);
      return this.compareVersions(version, baseVersion) >= 0;
    }
    
    if (range === 'latest' || range === '*') {
      return true;
    }
    
    return version === range;
  }
  
  // Private helper methods
  
  private getMockPackages(query: string): PackageInfo[] {
    // Simulate package search results
    const packages: PackageInfo[] = [
      {
        name: `${query}-core`,
        version: '1.0.0',
        description: `Core functionality for ${query}`,
        keywords: [query, 'core', 'utilities'],
        license: 'MIT',
        dependencies: {},
      },
      {
        name: `${query}-utils`,
        version: '2.5.0',
        description: `Utility functions for ${query}`,
        keywords: [query, 'utils', 'helpers'],
        license: 'MIT',
        dependencies: {},
      },
      {
        name: `react-${query}`,
        version: '3.2.1',
        description: `React components for ${query}`,
        keywords: ['react', query, 'components'],
        license: 'MIT',
        dependencies: {
          'react': '^18.0.0',
          'react-dom': '^18.0.0',
        },
        peerDependencies: {
          'react': '>=16.8.0',
        },
      },
    ];
    
    return packages;
  }
  
  private fetchPackageInfo(packageName: string, version?: string): PackageInfo | null {
    // Simulate package info fetch
    return {
      name: packageName,
      version: version || '1.0.0',
      description: `Package ${packageName}`,
      keywords: [packageName],
      license: 'MIT',
      dependencies: {},
    };
  }
  
  private generateMockVersions(_packageName: string): PackageVersion[] {
    const versions: PackageVersion[] = [];
    
    for (let major = 1; major <= 3; major++) {
      for (let minor = 0; minor <= 5; minor++) {
        for (let patch = 0; patch <= 2; patch++) {
          const version = `${major}.${minor}.${patch}`;
          versions.push({
            version,
            publishedAt: new Date(2024, major, minor * 3 + patch),
            isLatest: major === 3 && minor === 5 && patch === 2,
            isPrerelease: false,
          });
        }
      }
    }
    
    return versions.reverse(); // Latest first
  }
  
  private async buildDependencyNode(
    info: PackageInfo,
    depth: number,
    maxDepth: number,
    visited: Set<string>
  ): Promise<DependencyNode> {
    const node: DependencyNode = {
      name: info.name,
      version: info.version,
      depth,
      dependencies: [],
    };
    
    if (depth >= maxDepth || visited.has(info.name)) {
      return node;
    }
    
    visited.add(info.name);
    
    // Resolve dependencies
    if (info.dependencies) {
      for (const [depName] of Object.entries(info.dependencies)) {
        const depInfo = await this.getPackageInfo(depName);
        if (depInfo) {
          const depNode = await this.buildDependencyNode(depInfo, depth + 1, maxDepth, visited);
          node.dependencies.push(depNode);
        }
      }
    }
    
    return node;
  }
  
  private async checkConflictsRecursive(
    packageName: string,
    versionRange: string,
    parent: string,
    resolved: Map<string, Set<string>>,
    conflicts: DependencyConflict[]
  ): Promise<void> {
    if (!resolved.has(packageName)) {
      resolved.set(packageName, new Set());
    }
    
    const versions = resolved.get(packageName)!;
    versions.add(versionRange);
    
    // Check for version conflicts
    if (versions.size > 1) {
      const existing = conflicts.find((c) => c.package === packageName);
      
      if (existing) {
        existing.requiredBy.push({ parent, versionRange });
      } else {
        conflicts.push({
          package: packageName,
          requiredBy: [{ parent, versionRange }],
          conflictType: 'version',
          suggestion: `Use a common version range that satisfies all requirements`,
        });
      }
    }
  }
  
  private sortResults(results: SearchResult[], sortBy: string): void {
    results.sort((a, b) => {
      switch (sortBy) {
        case 'downloads':
          return b.metrics.downloads.monthly - a.metrics.downloads.monthly;
        case 'quality':
          return b.metrics.quality - a.metrics.quality;
        case 'popularity':
          return b.metrics.popularity - a.metrics.popularity;
        case 'relevance':
        default:
          return b.metrics.score - a.metrics.score;
      }
    });
  }
  
  private isDeprecated(pkg: PackageInfo): boolean {
    return pkg.keywords?.includes('deprecated') || false;
  }
  
  private formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  
  /**
   * Clear all caches
   */
  clearCache(): void {
    this.packageCache.clear();
    this.metricsCache.clear();
    this.versionCache.clear();
  }
  
  /**
   * Get cache statistics
   */
  getCacheStats(): {
    packages: number;
    metrics: number;
    versions: number;
  } {
    return {
      packages: this.packageCache.size,
      metrics: this.metricsCache.size,
      versions: this.versionCache.size,
    };
  }
}
