/**
 * Code Splitting Generator Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  CodeSplittingGenerator,
  type SplittingStrategy,
  type SplittingOptions,
} from './CodeSplittingGenerator';

describe('CodeSplittingGenerator', () => {
  let generator: CodeSplittingGenerator;

  beforeEach(() => {
    const options: SplittingOptions = {
      framework: 'react',
      bundler: 'webpack',
      minChunkSize: 20,
      maxChunks: 10,
    };
    generator = new CodeSplittingGenerator(options);
  });

  describe('Webpack Configuration', () => {
    it('should generate webpack config with vendor chunks', () => {
      const strategy: SplittingStrategy = {
        type: 'vendor-based',
        chunks: [],
      };

      const result = generator.generateSplitting(strategy);

      expect(result.webpack).toBeDefined();
      expect(result.webpack).toContain('vendors');
      expect(result.webpack).toContain('framework');
      expect(result.webpack).toContain('commons');
      expect(result.webpack).toContain('node_modules');
    });

    it('should include custom chunks in webpack config', () => {
      const strategy: SplittingStrategy = {
        type: 'manual',
        chunks: [
          {
            name: 'ui-library',
            test: /[\\/]node_modules[\\/]@mui[\\/]/,
            priority: 15,
          },
        ],
      };

      const result = generator.generateSplitting(strategy);

      expect(result.webpack).toContain('ui-library');
      expect(result.webpack).toContain('priority: 15');
    });

    it('should set correct minSize from options', () => {
      const strategy: SplittingStrategy = {
        type: 'vendor-based',
      };

      const result = generator.generateSplitting(strategy);

      expect(result.webpack).toContain('minSize: 20480'); // 20 * 1024
    });

    it('should include runtime chunk configuration', () => {
      const strategy: SplittingStrategy = {
        type: 'vendor-based',
      };

      const result = generator.generateSplitting(strategy);

      expect(result.webpack).toContain('runtimeChunk');
      expect(result.webpack).toContain("name: 'runtime'");
    });
  });

  describe('Vite Configuration', () => {
    beforeEach(() => {
      const options: SplittingOptions = {
        framework: 'react',
        bundler: 'vite',
        minChunkSize: 20,
      };
      generator = new CodeSplittingGenerator(options);
    });

    it('should generate vite config with manual chunks', () => {
      const strategy: SplittingStrategy = {
        type: 'vendor-based',
      };

      const result = generator.generateSplitting(strategy);

      expect(result.vite).toBeDefined();
      expect(result.vite).toContain('manualChunks');
      expect(result.vite).toContain('framework');
      expect(result.vite).toContain('vendors');
    });

    it('should include terser options', () => {
      const strategy: SplittingStrategy = {
        type: 'vendor-based',
      };

      const result = generator.generateSplitting(strategy);

      expect(result.vite).toContain('terser');
      expect(result.vite).toContain('drop_console');
      expect(result.vite).toContain('drop_debugger');
    });

    it('should handle custom chunks with regex', () => {
      const strategy: SplittingStrategy = {
        type: 'manual',
        chunks: [
          {
            name: 'charts',
            test: /recharts|chart\.js/,
            priority: 10,
          },
        ],
      };

      const result = generator.generateSplitting(strategy);

      expect(result.vite).toContain('charts');
      expect(result.vite).toContain('recharts');
    });
  });

  describe('React Lazy Loading', () => {
    it('should generate lazy loaded components', () => {
      const strategy: SplittingStrategy = {
        type: 'route-based',
        routes: [
          {
            path: '/',
            componentPath: './pages/Home',
            name: 'home',
          },
          {
            path: '/about',
            componentPath: './pages/About',
            name: 'about',
          },
        ],
      };

      const result = generator.generateSplitting(strategy);

      expect(result.reactLazy).toBeDefined();
      expect(result.reactLazy).toContain("import { lazy, Suspense } from 'react'");
      expect(result.reactLazy).toContain('const Home = lazy');
      expect(result.reactLazy).toContain('const About = lazy');
      expect(result.reactLazy).toContain('./pages/Home');
      expect(result.reactLazy).toContain('./pages/About');
    });

    it('should handle preload components', () => {
      const strategy: SplittingStrategy = {
        type: 'route-based',
        routes: [
          {
            path: '/',
            componentPath: './pages/Home',
            name: 'home',
            preload: true,
          },
        ],
      };

      const result = generator.generateSplitting(strategy);

      expect(result.reactLazy).toContain('Preload');
      expect(result.reactLazy).toContain('HomePreload();');
    });

    it('should handle prefetch components', () => {
      const strategy: SplittingStrategy = {
        type: 'route-based',
        routes: [
          {
            path: '/dashboard',
            componentPath: './pages/Dashboard',
            name: 'dashboard',
            prefetch: true,
          },
        ],
      };

      const result = generator.generateSplitting(strategy);

      expect(result.reactLazy).toContain('webpackPrefetch: true');
    });

    it('should generate Suspense wrapper component', () => {
      const strategy: SplittingStrategy = {
        type: 'route-based',
        routes: [
          {
            path: '/',
            componentPath: './pages/Home',
            name: 'home',
          },
        ],
      };

      const result = generator.generateSplitting(strategy);

      expect(result.reactLazy).toContain('LazyRoute');
      expect(result.reactLazy).toContain('Suspense');
      expect(result.reactLazy).toContain('fallback');
    });

    it('should export LazyComponents object', () => {
      const strategy: SplittingStrategy = {
        type: 'route-based',
        routes: [
          {
            path: '/products',
            componentPath: './pages/Products',
            name: 'products',
          },
        ],
      };

      const result = generator.generateSplitting(strategy);

      expect(result.reactLazy).toContain('export const LazyComponents');
      expect(result.reactLazy).toContain('Products');
    });
  });

  describe('Router Configuration', () => {
    it('should generate React Router config', () => {
      const strategy: SplittingStrategy = {
        type: 'route-based',
        routes: [
          {
            path: '/',
            componentPath: './pages/Home',
            name: 'home',
          },
          {
            path: '/about',
            componentPath: './pages/About',
            name: 'about',
          },
        ],
      };

      const result = generator.generateSplitting(strategy);

      expect(result.routerConfig).toBeDefined();
      expect(result.routerConfig).toContain('createBrowserRouter');
      expect(result.routerConfig).toContain("path: '/'");
      expect(result.routerConfig).toContain("path: '/about'");
      expect(result.routerConfig).toContain('LazyRoute');
    });

    it('should handle empty routes', () => {
      const strategy: SplittingStrategy = {
        type: 'route-based',
        routes: [],
      };

      const result = generator.generateSplitting(strategy);

      expect(result.routerConfig).toContain('No routes defined');
    });
  });

  describe('Preload Links', () => {
    it('should generate preload links for preload routes', () => {
      const options: SplittingOptions = {
        framework: 'react',
        bundler: 'webpack',
        enablePreload: true,
      };
      generator = new CodeSplittingGenerator(options);

      const strategy: SplittingStrategy = {
        type: 'route-based',
        routes: [
          {
            path: '/',
            componentPath: './pages/Home',
            name: 'home',
            preload: true,
          },
        ],
      };

      const result = generator.generateSplitting(strategy);

      expect(result.preloadLinks).toBeDefined();
      expect(result.preloadLinks).toContain('rel="preload"');
      expect(result.preloadLinks).toContain('home.js');
    });

    it('should generate prefetch links for prefetch routes', () => {
      const options: SplittingOptions = {
        framework: 'react',
        bundler: 'webpack',
        enablePrefetch: true,
      };
      generator = new CodeSplittingGenerator(options);

      const strategy: SplittingStrategy = {
        type: 'route-based',
        routes: [
          {
            path: '/dashboard',
            componentPath: './pages/Dashboard',
            name: 'dashboard',
            prefetch: true,
          },
        ],
      };

      const result = generator.generateSplitting(strategy);

      expect(result.preloadLinks).toContain('rel="prefetch"');
      expect(result.preloadLinks).toContain('dashboard.js');
    });

    it('should not generate links when disabled', () => {
      const options: SplittingOptions = {
        framework: 'react',
        bundler: 'webpack',
        enablePreload: false,
        enablePrefetch: false,
      };
      generator = new CodeSplittingGenerator(options);

      const strategy: SplittingStrategy = {
        type: 'route-based',
        routes: [
          {
            path: '/',
            componentPath: './pages/Home',
            name: 'home',
            preload: true,
          },
        ],
      };

      const result = generator.generateSplitting(strategy);

      expect(result.preloadLinks).toBeUndefined();
    });
  });

  describe('Splitting Strategy Analysis', () => {
    it('should analyze routes and suggest splitting', () => {
      const routes = ['/', '/about', '/products', '/contact'];
      const components = ['Header', 'Footer', 'ProductCard'];

      const strategy = generator.analyzeSplittingOpportunities(routes, components);

      expect(strategy.type).toBe('route-based');
      expect(strategy.routes).toHaveLength(4);
      expect(strategy.routes![0].path).toBe('/');
      expect(strategy.routes![0].preload).toBe(true); // Homepage preloaded
    });

    it('should preload homepage and prefetch others', () => {
      const routes = ['/', '/about'];
      const components: string[] = [];

      const strategy = generator.analyzeSplittingOpportunities(routes, components);

      const homePage = strategy.routes!.find(r => r.path === '/');
      const aboutPage = strategy.routes!.find(r => r.path === '/about');

      expect(homePage?.preload).toBe(true);
      expect(aboutPage?.prefetch).toBe(true);
    });

    it('should suggest UI library chunks', () => {
      const routes = ['/'];
      const components: string[] = [];

      const strategy = generator.analyzeSplittingOpportunities(routes, components);

      const uiChunk = strategy.chunks!.find(c => c.name === 'ui-library');
      expect(uiChunk).toBeDefined();
      expect(uiChunk!.priority).toBe(15);
    });

    it('should suggest utility library chunks', () => {
      const routes = ['/'];
      const components: string[] = [];

      const strategy = generator.analyzeSplittingOpportunities(routes, components);

      const utilityChunk = strategy.chunks!.find(c => c.name === 'utilities');
      expect(utilityChunk).toBeDefined();
    });

    it('should detect heavy components and suggest chunk', () => {
      const routes = ['/'];
      const components = [
        'Header',
        'Footer',
        'ChartComponent',
        'EditorComponent',
        'CanvasComponent',
        'ModalDialog',
        'Button',
        'Input',
        'Select',
        'Checkbox',
        'Radio',
      ];

      const strategy = generator.analyzeSplittingOpportunities(routes, components);

      expect(strategy.type).toBe('component-based');
      const heavyChunk = strategy.chunks!.find(c => c.name === 'heavy-components');
      expect(heavyChunk).toBeDefined();
    });
  });

  describe('Dynamic Import Generation', () => {
    it('should generate basic dynamic import', () => {
      const result = generator.generateDynamicImport('./components/Modal');

      expect(result).toBe("import('./components/Modal')");
    });

    it('should generate dynamic import with chunk name', () => {
      const result = generator.generateDynamicImport('./components/Modal', {
        webpackChunkName: 'modal',
      });

      expect(result).toContain('webpackChunkName: "modal"');
    });

    it('should generate dynamic import with prefetch', () => {
      const result = generator.generateDynamicImport('./components/Dashboard', {
        webpackPrefetch: true,
      });

      expect(result).toContain('webpackPrefetch: true');
    });

    it('should generate dynamic import with preload', () => {
      const result = generator.generateDynamicImport('./components/Critical', {
        webpackPreload: true,
      });

      expect(result).toContain('webpackPreload: true');
    });

    it('should combine all magic comments', () => {
      const result = generator.generateDynamicImport('./components/Feature', {
        webpackChunkName: 'feature',
        webpackPrefetch: true,
        webpackPreload: true,
      });

      expect(result).toContain('webpackChunkName: "feature"');
      expect(result).toContain('webpackPrefetch: true');
      expect(result).toContain('webpackPreload: true');
    });
  });

  describe('Size Reduction Estimation', () => {
    it('should estimate size reduction with many routes', () => {
      const strategy: SplittingStrategy = {
        type: 'route-based',
        routes: [
          { path: '/', componentPath: './Home', name: 'home' },
          { path: '/about', componentPath: './About', name: 'about' },
          { path: '/products', componentPath: './Products', name: 'products' },
          { path: '/contact', componentPath: './Contact', name: 'contact' },
          { path: '/blog', componentPath: './Blog', name: 'blog' },
          { path: '/admin', componentPath: './Admin', name: 'admin' },
        ],
      };

      const estimation = generator.estimateSizeReduction(1000000, strategy);

      expect(estimation.initialSize).toBe(1000000);
      expect(estimation.estimatedInitialSize).toBe(400000); // 40% with 6+ routes
      expect(estimation.reduction).toBe(600000);
      expect(estimation.reductionPercentage).toBe(60);
      expect(estimation.lazyLoadedSize).toBe(600000);
    });

    it('should estimate size reduction with few routes', () => {
      const strategy: SplittingStrategy = {
        type: 'route-based',
        routes: [
          { path: '/', componentPath: './Home', name: 'home' },
          { path: '/about', componentPath: './About', name: 'about' },
        ],
      };

      const estimation = generator.estimateSizeReduction(1000000, strategy);

      expect(estimation.estimatedInitialSize).toBe(600000); // 60% with 2 routes
      expect(estimation.reductionPercentage).toBe(40);
    });

    it('should estimate size reduction with medium routes', () => {
      const strategy: SplittingStrategy = {
        type: 'route-based',
        routes: [
          { path: '/', componentPath: './Home', name: 'home' },
          { path: '/about', componentPath: './About', name: 'about' },
          { path: '/products', componentPath: './Products', name: 'products' },
        ],
      };

      const estimation = generator.estimateSizeReduction(1000000, strategy);

      expect(estimation.estimatedInitialSize).toBe(500000); // 50% with 3 routes
      expect(estimation.reductionPercentage).toBe(50);
    });
  });

  describe('Helper Methods', () => {
    it('should convert to PascalCase', () => {
      const strategy: SplittingStrategy = {
        type: 'route-based',
        routes: [
          { path: '/user-profile', componentPath: './pages/UserProfile', name: 'user-profile' },
        ],
      };

      const result = generator.generateSplitting(strategy);

      expect(result.reactLazy).toContain('UserProfile');
    });

    it('should convert to kebab-case', () => {
      const options: SplittingOptions = {
        framework: 'react',
        bundler: 'webpack',
        enablePreload: true,
      };
      generator = new CodeSplittingGenerator(options);

      const strategy: SplittingStrategy = {
        type: 'route-based',
        routes: [
          { path: '/', componentPath: './pages/UserProfile', name: 'UserProfile', preload: true },
        ],
      };

      const result = generator.generateSplitting(strategy);

      expect(result.preloadLinks).toContain('user-profile.js');
    });

    it('should sanitize chunk names', () => {
      const strategy: SplittingStrategy = {
        type: 'manual',
        chunks: [
          {
            name: 'ui-library@2.0',
            test: '@mui',
            priority: 10,
          },
        ],
      };

      const result = generator.generateSplitting(strategy);

      expect(result.webpack).toContain('ui_library_2_0:'); // Sanitized
    });
  });

  describe('Configuration Options', () => {
    it('should respect custom minChunkSize', () => {
      const options: SplittingOptions = {
        framework: 'react',
        bundler: 'webpack',
        minChunkSize: 50,
      };
      generator = new CodeSplittingGenerator(options);

      const strategy: SplittingStrategy = { type: 'vendor-based' };
      const result = generator.generateSplitting(strategy);

      expect(result.webpack).toContain('minSize: 51200'); // 50 * 1024
    });

    it('should respect custom maxChunks', () => {
      const options: SplittingOptions = {
        framework: 'react',
        bundler: 'webpack',
        maxChunks: 20,
      };
      generator = new CodeSplittingGenerator(options);

      const strategy: SplittingStrategy = { type: 'vendor-based' };
      const result = generator.generateSplitting(strategy);

      expect(result.webpack).toContain('maxInitialRequests: 20');
    });

    it('should disable vendor chunks when option is false', () => {
      const options: SplittingOptions = {
        framework: 'react',
        bundler: 'webpack',
        vendorChunks: false,
      };
      generator = new CodeSplittingGenerator(options);

      const strategy: SplittingStrategy = { type: 'vendor-based' };
      const result = generator.generateSplitting(strategy);

      expect(result.webpack).not.toContain('vendors:');
    });
  });
});
