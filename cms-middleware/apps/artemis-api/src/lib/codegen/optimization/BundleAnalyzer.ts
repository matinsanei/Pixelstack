/**
 * Bundle Analyzer - Advanced build analysis and optimization
 * Month 3 Week 1: Performance & Polish
 */

export interface BundleStats {
  totalSize: number;
  gzipSize: number;
  brotliSize: number;
  modules: ModuleStats[];
  chunks: ChunkStats[];
  assets: AssetStats[];
  suggestions: OptimizationSuggestion[];
}

export interface ModuleStats {
  id: string;
  name: string;
  path: string; // Original path for duplicate detection
  size: number;
  gzipSize: number;
  reasons: string[];
  chunks: string[];
  issuer: string | null;
  depth: number;
}

export interface ChunkStats {
  id: string;
  name: string;
  size: number;
  modules: string[];
  parents: string[];
  children: string[];
  entry: boolean;
  initial: boolean;
}

export interface AssetStats {
  name: string;
  size: number;
  type: 'js' | 'css' | 'image' | 'font' | 'other';
  compressed: boolean;
  cacheable: boolean;
}

export interface OptimizationSuggestion {
  type: 'code-split' | 'tree-shake' | 'compress' | 'lazy-load' | 'cdn' | 'cache';
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  module?: string;
  impact: number; // KB saved
  difficulty: 'easy' | 'medium' | 'hard';
  autofix?: string;
}

export interface AnalyzerConfig {
  /**
   * Size threshold for warnings (KB)
   */
  sizeThreshold: number;

  /**
   * Analyze dependencies
   */
  analyzeDependencies: boolean;

  /**
   * Generate HTML report
   */
  generateReport: boolean;

  /**
   * Output directory for reports
   */
  outputDir: string;

  /**
   * Include source maps in analysis
   */
  includeSourceMaps: boolean;

  /**
   * Compression algorithms to analyze
   */
  compressionAlgorithms: ('gzip' | 'brotli' | 'deflate')[];
}

export class BundleAnalyzer {
  private config: AnalyzerConfig;
  private stats: BundleStats | null = null;

  constructor(config: Partial<AnalyzerConfig> = {}) {
    this.config = {
      sizeThreshold: 250, // 250 KB
      analyzeDependencies: true,
      generateReport: true,
      outputDir: './bundle-analysis',
      includeSourceMaps: false,
      compressionAlgorithms: ['gzip', 'brotli'],
      ...config,
    };
  }

  /**
   * Analyze webpack bundle
   */
  analyzeWebpackBundle(statsJson: any): BundleStats {
    const modules = this.extractModules(statsJson);
    const chunks = this.extractChunks(statsJson);
    const assets = this.extractAssets(statsJson);

    const totalSize = assets.reduce((sum, asset) => sum + asset.size, 0);
    const gzipSize = this.estimateCompressedSize(totalSize, 'gzip');
    const brotliSize = this.estimateCompressedSize(totalSize, 'brotli');

    const suggestions = this.generateSuggestions(modules, chunks, assets);

    this.stats = {
      totalSize,
      gzipSize,
      brotliSize,
      modules,
      chunks,
      assets,
      suggestions,
    };

    return this.stats;
  }

  /**
   * Analyze Vite bundle
   */
  analyzeViteBundle(rollupStats: any): BundleStats {
    const modules: ModuleStats[] = [];
    const chunks: ChunkStats[] = [];
    const assets: AssetStats[] = [];

    // Process Rollup output
    if (rollupStats.output) {
      for (const chunk of rollupStats.output) {
        if (chunk.type === 'chunk') {
          chunks.push({
            id: chunk.fileName,
            name: chunk.name || chunk.fileName,
            size: chunk.code?.length || 0,
            modules: Object.keys(chunk.modules || {}),
            parents: [],
            children: [],
            entry: chunk.isEntry || false,
            initial: chunk.isEntry || false,
          });

          // Extract modules
          if (chunk.modules) {
            for (const [modulePath, moduleInfo] of Object.entries(chunk.modules as any)) {
              modules.push({
                id: modulePath,
                name: this.getModuleName(modulePath),
                path: modulePath, // Store original path for duplicate detection
                size: (moduleInfo as any).code?.length || 0,
                gzipSize: this.estimateCompressedSize((moduleInfo as any).code?.length || 0, 'gzip'),
                reasons: [],
                chunks: [chunk.fileName],
                issuer: null,
                depth: 0,
              });
            }
          }
        }

        // Assets
        assets.push({
          name: chunk.fileName,
          size: chunk.code?.length || 0,
          type: this.detectAssetType(chunk.fileName),
          compressed: false,
          cacheable: true,
        });
      }
    }

    const totalSize = assets.reduce((sum, asset) => sum + asset.size, 0);
    const gzipSize = this.estimateCompressedSize(totalSize, 'gzip');
    const brotliSize = this.estimateCompressedSize(totalSize, 'brotli');

    const suggestions = this.generateSuggestions(modules, chunks, assets);

    this.stats = {
      totalSize,
      gzipSize,
      brotliSize,
      modules,
      chunks,
      assets,
      suggestions,
    };

    return this.stats;
  }

  /**
   * Extract modules from webpack stats
   */
  private extractModules(statsJson: any): ModuleStats[] {
    const modules: ModuleStats[] = [];

    if (statsJson.modules) {
      for (const module of statsJson.modules) {
        const originalPath = module.name || module.identifier;
        modules.push({
          id: module.id?.toString() || module.identifier,
          name: this.getModuleName(originalPath),
          path: originalPath, // Store original path for duplicate detection
          size: module.size || 0,
          gzipSize: this.estimateCompressedSize(module.size || 0, 'gzip'),
          reasons: (module.reasons || []).map((r: any) => r.moduleName),
          chunks: (module.chunks || []).map((c: any) => c.toString()),
          issuer: module.issuerName || null,
          depth: module.depth || 0,
        });
      }
    }

    return modules.sort((a, b) => b.size - a.size);
  }

  /**
   * Extract chunks from webpack stats
   */
  private extractChunks(statsJson: any): ChunkStats[] {
    const chunks: ChunkStats[] = [];

    if (statsJson.chunks) {
      for (const chunk of statsJson.chunks) {
        chunks.push({
          id: chunk.id?.toString() || chunk.names?.[0] || 'unknown',
          name: chunk.names?.[0] || chunk.id?.toString() || 'unnamed',
          size: chunk.size || 0,
          modules: (chunk.modules || []).map((m: any) => m.name || m.identifier),
          parents: (chunk.parents || []).map((p: any) => p.toString()),
          children: (chunk.children || []).map((c: any) => c.toString()),
          entry: chunk.entry || false,
          initial: chunk.initial || false,
        });
      }
    }

    return chunks.sort((a, b) => b.size - a.size);
  }

  /**
   * Extract assets from webpack stats
   */
  private extractAssets(statsJson: any): AssetStats[] {
    const assets: AssetStats[] = [];

    if (statsJson.assets) {
      for (const asset of statsJson.assets) {
        assets.push({
          name: asset.name,
          size: asset.size || 0,
          type: this.detectAssetType(asset.name),
          compressed: asset.name.endsWith('.gz') || asset.name.endsWith('.br'),
          cacheable: !asset.name.includes('hot-update'),
        });
      }
    }

    return assets.sort((a, b) => b.size - a.size);
  }

  /**
   * Generate optimization suggestions
   */
  private generateSuggestions(
    modules: ModuleStats[],
    chunks: ChunkStats[],
    assets: AssetStats[]
  ): OptimizationSuggestion[] {
    const suggestions: OptimizationSuggestion[] = [];

    // Large modules
    for (const module of modules) {
      if (module.size > this.config.sizeThreshold * 1024) {
        suggestions.push({
          type: 'code-split',
          severity: 'high',
          message: `Large module detected: ${module.name} (${this.formatSize(module.size)})`,
          module: module.name,
          impact: Math.floor(module.size * 0.7 / 1024), // Estimated 70% reduction
          difficulty: 'medium',
          autofix: `Split ${module.name} into smaller chunks using dynamic imports`,
        });
      }
    }

    // Large chunks
    for (const chunk of chunks) {
      if (chunk.size > 500 * 1024 && !chunk.entry) {
        suggestions.push({
          type: 'code-split',
          severity: 'high',
          message: `Large chunk detected: ${chunk.name} (${this.formatSize(chunk.size)})`,
          impact: Math.floor(chunk.size * 0.5 / 1024),
          difficulty: 'easy',
          autofix: `Split ${chunk.name} using route-based or component-based code splitting`,
        });
      }
    }

    // Uncompressed assets
    const uncompressedAssets = assets.filter(a => 
      !a.compressed && 
      (a.type === 'js' || a.type === 'css') && 
      a.size > 50 * 1024
    );

    for (const asset of uncompressedAssets) {
      suggestions.push({
        type: 'compress',
        severity: 'medium',
        message: `Uncompressed asset: ${asset.name} (${this.formatSize(asset.size)})`,
        impact: Math.floor(asset.size * 0.7 / 1024), // ~70% compression
        difficulty: 'easy',
        autofix: `Enable gzip/brotli compression for ${asset.name}`,
      });
    }

    // Duplicate modules
    const moduleNames = new Map<string, number>();
    for (const module of modules) {
      const name = this.getPackageName(module.path); // Use original path
      moduleNames.set(name, (moduleNames.get(name) || 0) + 1);
    }

    for (const [name, count] of moduleNames) {
      if (count > 1 && name !== 'unknown') {
        const duplicateModules = modules.filter(m => this.getPackageName(m.path) === name);
        const totalSize = duplicateModules.reduce((sum, m) => sum + m.size, 0);
        
        suggestions.push({
          type: 'tree-shake',
          severity: 'high',
          message: `Duplicate package detected: ${name} (${count} instances, ${this.formatSize(totalSize)})`,
          module: name,
          impact: Math.floor(totalSize * 0.8 / 1024),
          difficulty: 'medium',
          autofix: `Configure module resolution to deduplicate ${name}`,
        });
      }
    }

    // Large images
    const largeImages = assets.filter(a => a.type === 'image' && a.size > 200 * 1024);
    for (const image of largeImages) {
      suggestions.push({
        type: 'compress',
        severity: 'medium',
        message: `Large image: ${image.name} (${this.formatSize(image.size)})`,
        impact: Math.floor(image.size * 0.6 / 1024),
        difficulty: 'easy',
        autofix: `Optimize ${image.name} using image compression or WebP format`,
      });
    }

    // CDN opportunities
    const cdnCandidates = modules.filter(m => 
      this.isPopularPackage(m.name) && m.size > 50 * 1024
    );

    for (const module of cdnCandidates.slice(0, 5)) {
      suggestions.push({
        type: 'cdn',
        severity: 'low',
        message: `CDN opportunity: ${this.getPackageName(module.name)}`,
        module: module.name,
        impact: Math.floor(module.size / 1024),
        difficulty: 'medium',
        autofix: `Load ${this.getPackageName(module.name)} from CDN (unpkg or cdnjs)`,
      });
    }

    return suggestions.sort((a, b) => {
      const severityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
      return severityOrder[b.severity] - severityOrder[a.severity] || b.impact - a.impact;
    });
  }

  /**
   * Estimate compressed size
   */
  private estimateCompressedSize(size: number, algorithm: 'gzip' | 'brotli' | 'deflate'): number {
    const ratios = {
      gzip: 0.3,    // ~70% compression
      brotli: 0.25, // ~75% compression
      deflate: 0.35, // ~65% compression
    };

    return Math.floor(size * ratios[algorithm]);
  }

  /**
   * Detect asset type from filename
   */
  private detectAssetType(filename: string): AssetStats['type'] {
    if (/\.(js|jsx|ts|tsx|mjs)$/.test(filename)) return 'js';
    if (/\.(css|scss|sass|less)$/.test(filename)) return 'css';
    if (/\.(png|jpg|jpeg|gif|svg|webp|ico)$/.test(filename)) return 'image';
    if (/\.(woff|woff2|ttf|eot|otf)$/.test(filename)) return 'font';
    return 'other';
  }

  /**
   * Get module name from path
   */
  private getModuleName(path: string): string {
    const match = path.match(/node_modules\/([^/]+)/);
    if (match) return match[1];
    
    const parts = path.split('/');
    return parts[parts.length - 1] || path;
  }

  /**
   * Get package name from module path
   */
  private getPackageName(path: string): string {
    // Match @scope/package or package from node_modules
    const match = path.match(/node_modules\/(@[^/]+\/[^/]+|[^/]+)/);
    if (match) return match[1];
    return 'unknown';
  }

  /**
   * Check if package is popular (should consider CDN)
   */
  private isPopularPackage(moduleName: string): boolean {
    const popularPackages = [
      'react', 'react-dom', 'vue', 'angular',
      'lodash', 'moment', 'axios', 'jquery',
      'three', 'gsap', 'd3', 'chart.js'
    ];

    return popularPackages.some(pkg => moduleName.includes(pkg));
  }

  /**
   * Format size to human readable
   */
  private formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  /**
   * Get current stats
   */
  getStats(): BundleStats | null {
    return this.stats;
  }

  /**
   * Generate HTML report
   */
  generateHTMLReport(): string {
    if (!this.stats) {
      throw new Error('No stats available. Run analysis first.');
    }

    const { totalSize, gzipSize, brotliSize, chunks, assets, suggestions } = this.stats;

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Bundle Analysis Report</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
    .container { max-width: 1200px; margin: 0 auto; }
    .header { background: white; padding: 30px; border-radius: 8px; margin-bottom: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-bottom: 20px; }
    .stat-card { background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .stat-value { font-size: 32px; font-weight: bold; color: #333; }
    .stat-label { color: #666; margin-top: 5px; }
    .section { background: white; padding: 20px; border-radius: 8px; margin-bottom: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .section-title { font-size: 18px; font-weight: bold; margin-bottom: 15px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { text-align: left; padding: 10px; border-bottom: 1px solid #eee; }
    th { background: #f9f9f9; font-weight: 600; }
    .badge { display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: 600; }
    .badge.critical { background: #fee; color: #c00; }
    .badge.high { background: #ffe; color: #f80; }
    .badge.medium { background: #fef; color: #f0f; }
    .badge.low { background: #eff; color: #0ff; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>📦 Bundle Analysis Report</h1>
      <p>Generated on ${new Date().toLocaleString()}</p>
    </div>

    <div class="stats">
      <div class="stat-card">
        <div class="stat-value">${this.formatSize(totalSize)}</div>
        <div class="stat-label">Total Size</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${this.formatSize(gzipSize)}</div>
        <div class="stat-label">Gzip Size</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${this.formatSize(brotliSize)}</div>
        <div class="stat-label">Brotli Size</div>
      </div>
    </div>

    <div class="section">
      <div class="section-title">🚨 Optimization Suggestions (${suggestions.length})</div>
      <table>
        <thead>
          <tr>
            <th>Severity</th>
            <th>Message</th>
            <th>Impact</th>
            <th>Difficulty</th>
          </tr>
        </thead>
        <tbody>
          ${suggestions.slice(0, 10).map(s => `
            <tr>
              <td><span class="badge ${s.severity}">${s.severity}</span></td>
              <td>${s.message}</td>
              <td>${s.impact} KB</td>
              <td>${s.difficulty}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>

    <div class="section">
      <div class="section-title">📊 Largest Chunks</div>
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Size</th>
            <th>Type</th>
          </tr>
        </thead>
        <tbody>
          ${chunks.slice(0, 10).map(c => `
            <tr>
              <td>${c.name}</td>
              <td>${this.formatSize(c.size)}</td>
              <td>${c.entry ? 'Entry' : c.initial ? 'Initial' : 'Async'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>

    <div class="section">
      <div class="section-title">📄 Largest Assets</div>
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Size</th>
            <th>Type</th>
            <th>Compressed</th>
          </tr>
        </thead>
        <tbody>
          ${assets.slice(0, 10).map(a => `
            <tr>
              <td>${a.name}</td>
              <td>${this.formatSize(a.size)}</td>
              <td>${a.type}</td>
              <td>${a.compressed ? '✅' : '❌'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  </div>
</body>
</html>
    `.trim();
  }

  /**
   * Get summary
   */
  getSummary(): string {
    if (!this.stats) return 'No analysis available';

    const { totalSize, gzipSize, suggestions } = this.stats;
    const criticalSuggestions = suggestions.filter(s => s.severity === 'critical' || s.severity === 'high');
    const totalSavings = suggestions.reduce((sum, s) => sum + s.impact, 0);

    return `
Bundle Analysis Summary:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Total Size:     ${this.formatSize(totalSize)}
Gzip Size:      ${this.formatSize(gzipSize)}
Compression:    ${Math.round((1 - gzipSize / totalSize) * 100)}%

Suggestions:    ${suggestions.length}
Critical/High:  ${criticalSuggestions.length}
Potential Savings: ${totalSavings} KB

Top 3 Suggestions:
${suggestions.slice(0, 3).map((s, i) => 
  `${i + 1}. [${s.severity.toUpperCase()}] ${s.message}\n   Impact: ${s.impact} KB | ${s.autofix}`
).join('\n')}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    `.trim();
  }
}
