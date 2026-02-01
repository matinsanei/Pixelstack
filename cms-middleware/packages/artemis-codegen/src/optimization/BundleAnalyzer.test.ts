import { describe, it, expect, beforeEach } from 'vitest';
import { BundleAnalyzer } from './BundleAnalyzer';

describe('BundleAnalyzer', () => {
  let analyzer: BundleAnalyzer;

  beforeEach(() => {
    analyzer = new BundleAnalyzer({
      sizeThreshold: 250,
      analyzeDependencies: true,
      generateReport: true,
    });
  });

  describe('Webpack Bundle Analysis', () => {
    it('should analyze webpack stats correctly', () => {
      const mockWebpackStats = {
        modules: [
          {
            id: 1,
            name: './src/index.js',
            identifier: './src/index.js',
            size: 1024,
            reasons: [],
            chunks: [0],
            depth: 0,
          },
          {
            id: 2,
            name: './node_modules/react/index.js',
            identifier: './node_modules/react/index.js',
            size: 102400, // 100 KB
            reasons: [],
            chunks: [0],
            depth: 1,
          },
        ],
        chunks: [
          {
            id: 0,
            names: ['main'],
            size: 103424,
            modules: [],
            parents: [],
            children: [],
            entry: true,
            initial: true,
          },
        ],
        assets: [
          {
            name: 'main.js',
            size: 103424,
          },
        ],
      };

      const stats = analyzer.analyzeWebpackBundle(mockWebpackStats);

      expect(stats).toBeDefined();
      expect(stats.totalSize).toBe(103424);
      expect(stats.modules).toHaveLength(2);
      expect(stats.chunks).toHaveLength(1);
      expect(stats.assets).toHaveLength(1);
    });

    it('should extract modules correctly', () => {
      const mockStats = {
        modules: [
          {
            id: 1,
            name: './src/App.tsx',
            size: 5000,
            reasons: [{ moduleName: './src/index.tsx' }],
            chunks: [0],
            issuerName: './src/index.tsx',
            depth: 1,
          },
        ],
        chunks: [],
        assets: [],
      };

      const stats = analyzer.analyzeWebpackBundle(mockStats);

      expect(stats.modules[0].name).toBe('App.tsx');
      expect(stats.modules[0].size).toBe(5000);
      expect(stats.modules[0].reasons).toContain('./src/index.tsx');
    });

    it('should extract chunks correctly', () => {
      const mockStats = {
        modules: [],
        chunks: [
          {
            id: 0,
            names: ['main'],
            size: 50000,
            modules: [],
            parents: [],
            children: [1],
            entry: true,
            initial: true,
          },
          {
            id: 1,
            names: ['vendor'],
            size: 200000,
            modules: [],
            parents: [0],
            children: [],
            entry: false,
            initial: false,
          },
        ],
        assets: [],
      };

      const stats = analyzer.analyzeWebpackBundle(mockStats);

      expect(stats.chunks).toHaveLength(2);
      expect(stats.chunks[0].name).toBe('vendor'); // Sorted by size
      expect(stats.chunks[0].size).toBe(200000);
      expect(stats.chunks[1].entry).toBe(true);
    });

    it('should extract assets correctly', () => {
      const mockStats = {
        modules: [],
        chunks: [],
        assets: [
          { name: 'main.js', size: 100000 },
          { name: 'styles.css', size: 50000 },
          { name: 'logo.png', size: 25000 },
          { name: 'font.woff2', size: 15000 },
        ],
      };

      const stats = analyzer.analyzeWebpackBundle(mockStats);

      expect(stats.assets).toHaveLength(4);
      expect(stats.assets[0].type).toBe('js');
      expect(stats.assets[1].type).toBe('css');
      expect(stats.assets[2].type).toBe('image');
      expect(stats.assets[3].type).toBe('font');
    });
  });

  describe('Vite Bundle Analysis', () => {
    it('should analyze vite/rollup stats correctly', () => {
      const mockRollupStats = {
        output: [
          {
            type: 'chunk',
            fileName: 'index-abc123.js',
            name: 'index',
            code: 'x'.repeat(50000),
            isEntry: true,
            modules: {
              './src/index.ts': { code: 'x'.repeat(1000) },
              './src/App.tsx': { code: 'x'.repeat(5000) },
            },
          },
          {
            type: 'chunk',
            fileName: 'vendor-def456.js',
            name: 'vendor',
            code: 'x'.repeat(200000),
            isEntry: false,
            modules: {
              'node_modules/react/index.js': { code: 'x'.repeat(100000) },
              'node_modules/react-dom/index.js': { code: 'x'.repeat(100000) },
            },
          },
        ],
      };

      const stats = analyzer.analyzeViteBundle(mockRollupStats);

      expect(stats).toBeDefined();
      expect(stats.chunks).toHaveLength(2);
      expect(stats.modules.length).toBeGreaterThan(0);
      expect(stats.assets).toHaveLength(2);
    });

    it('should handle entry chunks correctly', () => {
      const mockStats = {
        output: [
          {
            type: 'chunk',
            fileName: 'index.js',
            name: 'index',
            code: 'x'.repeat(10000),
            isEntry: true,
            modules: {},
          },
        ],
      };

      const stats = analyzer.analyzeViteBundle(mockStats);

      expect(stats.chunks[0].entry).toBe(true);
      expect(stats.chunks[0].initial).toBe(true);
    });
  });

  describe('Optimization Suggestions', () => {
    it('should suggest code splitting for large modules', () => {
      const mockStats = {
        modules: [
          {
            id: 1,
            name: './node_modules/huge-library/index.js',
            size: 500 * 1024, // 500 KB (above threshold)
            reasons: [],
            chunks: [0],
            depth: 1,
          },
        ],
        chunks: [],
        assets: [],
      };

      const stats = analyzer.analyzeWebpackBundle(mockStats);

      const codeSplitSuggestions = stats.suggestions.filter(
        s => s.type === 'code-split'
      );
      expect(codeSplitSuggestions.length).toBeGreaterThan(0);
      expect(codeSplitSuggestions[0].severity).toBe('high');
    });

    it('should suggest compression for uncompressed assets', () => {
      const mockStats = {
        modules: [],
        chunks: [],
        assets: [
          {
            name: 'main.js',
            size: 100 * 1024, // 100 KB
          },
        ],
      };

      const stats = analyzer.analyzeWebpackBundle(mockStats);

      const compressionSuggestions = stats.suggestions.filter(
        s => s.type === 'compress'
      );
      expect(compressionSuggestions.length).toBeGreaterThan(0);
    });

    it('should detect duplicate modules', () => {
      const mockStats = {
        modules: [
          {
            id: 1,
            name: './node_modules/react/index.js',
            size: 50000,
            reasons: [],
            chunks: [0],
            depth: 1,
          },
          {
            id: 2,
            name: './node_modules/react/cjs/react.production.min.js',
            size: 5000,
            reasons: [],
            chunks: [1],
            depth: 1,
          },
        ],
        chunks: [],
        assets: [],
      };

      const stats = analyzer.analyzeWebpackBundle(mockStats);

      const treeShakeSuggestions = stats.suggestions.filter(
        s => s.type === 'tree-shake'
      );
      expect(treeShakeSuggestions.length).toBeGreaterThan(0);
    });

    it('should suggest image optimization for large images', () => {
      const mockStats = {
        modules: [],
        chunks: [],
        assets: [
          {
            name: 'hero-image.jpg',
            size: 500 * 1024, // 500 KB
          },
        ],
      };

      const stats = analyzer.analyzeWebpackBundle(mockStats);

      const imageSuggestions = stats.suggestions.filter(
        s => s.type === 'compress' && s.message.includes('image')
      );
      expect(imageSuggestions.length).toBeGreaterThan(0);
    });

    it('should suggest CDN for popular packages', () => {
      const mockStats = {
        modules: [
          {
            id: 1,
            name: './node_modules/react/index.js',
            size: 100 * 1024,
            reasons: [],
            chunks: [0],
            depth: 1,
          },
        ],
        chunks: [],
        assets: [],
      };

      const stats = analyzer.analyzeWebpackBundle(mockStats);

      const cdnSuggestions = stats.suggestions.filter(s => s.type === 'cdn');
      expect(cdnSuggestions.length).toBeGreaterThan(0);
      expect(cdnSuggestions[0].module).toContain('react');
    });

    it('should prioritize suggestions by severity', () => {
      const mockStats = {
        modules: [
          {
            id: 1,
            name: './node_modules/huge/index.js',
            size: 600 * 1024,
            reasons: [],
            chunks: [0],
            depth: 1,
          },
        ],
        chunks: [],
        assets: [
          {
            name: 'main.js',
            size: 50 * 1024,
          },
        ],
      };

      const stats = analyzer.analyzeWebpackBundle(mockStats);

      // Should have high severity first
      expect(stats.suggestions[0].severity).toBe('high');
      expect(stats.suggestions[0].impact).toBeGreaterThan(0);
    });
  });

  describe('Compression Estimation', () => {
    it('should estimate gzip compression correctly', () => {
      const mockStats = {
        modules: [],
        chunks: [],
        assets: [{ name: 'test.js', size: 100000 }],
      };

      const stats = analyzer.analyzeWebpackBundle(mockStats);

      expect(stats.gzipSize).toBeLessThan(stats.totalSize);
      expect(stats.gzipSize).toBeGreaterThan(0);
      // Gzip typically achieves ~70% compression for JS
      expect(stats.gzipSize).toBeCloseTo(stats.totalSize * 0.3, -2);
    });

    it('should estimate brotli compression correctly', () => {
      const mockStats = {
        modules: [],
        chunks: [],
        assets: [{ name: 'test.js', size: 100000 }],
      };

      const stats = analyzer.analyzeWebpackBundle(mockStats);

      expect(stats.brotliSize).toBeLessThan(stats.gzipSize);
      expect(stats.brotliSize).toBeGreaterThan(0);
      // Brotli typically achieves ~75% compression
      expect(stats.brotliSize).toBeCloseTo(stats.totalSize * 0.25, -2);
    });
  });

  describe('Asset Type Detection', () => {
    it('should detect JavaScript files', () => {
      const mockStats = {
        modules: [],
        chunks: [],
        assets: [
          { name: 'main.js', size: 100 },
          { name: 'vendor.mjs', size: 100 },
          { name: 'app.ts', size: 100 },
        ],
      };

      const stats = analyzer.analyzeWebpackBundle(mockStats);

      stats.assets.forEach(asset => {
        expect(asset.type).toBe('js');
      });
    });

    it('should detect CSS files', () => {
      const mockStats = {
        modules: [],
        chunks: [],
        assets: [
          { name: 'styles.css', size: 100 },
          { name: 'theme.scss', size: 100 },
          { name: 'main.less', size: 100 },
        ],
      };

      const stats = analyzer.analyzeWebpackBundle(mockStats);

      stats.assets.forEach(asset => {
        expect(asset.type).toBe('css');
      });
    });

    it('should detect image files', () => {
      const mockStats = {
        modules: [],
        chunks: [],
        assets: [
          { name: 'logo.png', size: 100 },
          { name: 'hero.jpg', size: 100 },
          { name: 'icon.svg', size: 100 },
          { name: 'photo.webp', size: 100 },
        ],
      };

      const stats = analyzer.analyzeWebpackBundle(mockStats);

      stats.assets.forEach(asset => {
        expect(asset.type).toBe('image');
      });
    });

    it('should detect font files', () => {
      const mockStats = {
        modules: [],
        chunks: [],
        assets: [
          { name: 'font.woff', size: 100 },
          { name: 'font.woff2', size: 100 },
          { name: 'font.ttf', size: 100 },
        ],
      };

      const stats = analyzer.analyzeWebpackBundle(mockStats);

      stats.assets.forEach(asset => {
        expect(asset.type).toBe('font');
      });
    });
  });

  describe('Report Generation', () => {
    it('should generate HTML report', () => {
      const mockStats = {
        modules: [],
        chunks: [{ id: 0, names: ['main'], size: 100000, modules: [], parents: [], children: [], entry: true, initial: true }],
        assets: [{ name: 'main.js', size: 100000 }],
      };

      analyzer.analyzeWebpackBundle(mockStats);
      const report = analyzer.generateHTMLReport();

      expect(report).toContain('<!DOCTYPE html>');
      expect(report).toContain('Bundle Analysis Report');
      expect(report).toContain('Total Size');
      expect(report).toContain('Gzip Size');
    });

    it('should generate summary report', () => {
      const mockStats = {
        modules: [],
        chunks: [],
        assets: [{ name: 'main.js', size: 100000 }],
      };

      analyzer.analyzeWebpackBundle(mockStats);
      const summary = analyzer.getSummary();

      expect(summary).toContain('Bundle Analysis Summary');
      expect(summary).toContain('Total Size');
      expect(summary).toContain('Suggestions');
    });

    it('should throw error when generating report without analysis', () => {
      expect(() => analyzer.generateHTMLReport()).toThrow(
        'No stats available'
      );
    });
  });

  describe('Module Name Extraction', () => {
    it('should extract package names from node_modules', () => {
      const mockStats = {
        modules: [
          {
            id: 1,
            name: './node_modules/react/index.js',
            size: 1000,
            reasons: [],
            chunks: [0],
            depth: 1,
          },
          {
            id: 2,
            name: './node_modules/@babel/core/lib/index.js',
            size: 1000,
            reasons: [],
            chunks: [0],
            depth: 1,
          },
        ],
        chunks: [],
        assets: [],
      };

      const stats = analyzer.analyzeWebpackBundle(mockStats);

      expect(stats.modules[0].name).toBe('react');
      expect(stats.modules[1].name).toBe('@babel');
    });

    it('should handle source files', () => {
      const mockStats = {
        modules: [
          {
            id: 1,
            name: './src/components/Button.tsx',
            size: 1000,
            reasons: [],
            chunks: [0],
            depth: 0,
          },
        ],
        chunks: [],
        assets: [],
      };

      const stats = analyzer.analyzeWebpackBundle(mockStats);

      expect(stats.modules[0].name).toBe('Button.tsx');
    });
  });

  describe('Configuration', () => {
    it('should use custom configuration', () => {
      const customAnalyzer = new BundleAnalyzer({
        sizeThreshold: 100,
        analyzeDependencies: false,
        generateReport: false,
        outputDir: './custom-dir',
      });

      expect(customAnalyzer).toBeDefined();
    });

    it('should use default configuration', () => {
      const defaultAnalyzer = new BundleAnalyzer();
      expect(defaultAnalyzer).toBeDefined();
    });
  });

  describe('Stats Retrieval', () => {
    it('should return null when no analysis has been run', () => {
      const stats = analyzer.getStats();
      expect(stats).toBeNull();
    });

    it('should return stats after analysis', () => {
      const mockStats = {
        modules: [],
        chunks: [],
        assets: [{ name: 'main.js', size: 100 }],
      };

      analyzer.analyzeWebpackBundle(mockStats);
      const stats = analyzer.getStats();

      expect(stats).not.toBeNull();
      expect(stats?.totalSize).toBe(100);
    });
  });
});
