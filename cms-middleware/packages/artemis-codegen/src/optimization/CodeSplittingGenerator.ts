/**
 * Code Splitting Generator - Automatic code splitting strategy
 * Month 3 Week 1-2: Performance & Polish
 */

export interface RouteConfig {
  path: string;
  componentPath: string;
  name: string;
  preload?: boolean;
  prefetch?: boolean;
}

export interface ChunkConfig {
  name: string;
  test?: RegExp | string;
  priority?: number;
  reuseExistingChunk?: boolean;
  minSize?: number;
  maxSize?: number;
}

export interface SplittingStrategy {
  type: 'route-based' | 'component-based' | 'vendor-based' | 'manual';
  routes?: RouteConfig[];
  chunks?: ChunkConfig[];
  dynamicImports?: string[];
  threshold?: number; // KB
}

export interface GeneratedSplitting {
  webpack?: string;
  vite?: string;
  reactLazy?: string;
  routerConfig?: string;
  preloadLinks?: string;
}

export interface SplittingOptions {
  framework: 'react' | 'next' | 'vue' | 'vanilla';
  bundler: 'webpack' | 'vite' | 'rollup';
  minChunkSize?: number; // KB
  maxChunks?: number;
  enablePrefetch?: boolean;
  enablePreload?: boolean;
  vendorChunks?: boolean;
}

export class CodeSplittingGenerator {
  private options: Required<SplittingOptions>;

  constructor(options: SplittingOptions) {
    this.options = {
      minChunkSize: options.minChunkSize ?? 20,
      maxChunks: options.maxChunks ?? 10,
      enablePrefetch: options.enablePrefetch ?? true,
      enablePreload: options.enablePreload ?? false,
      vendorChunks: options.vendorChunks ?? true,
      ...options,
    };
  }

  /**
   * Generate complete code splitting configuration
   */
  generateSplitting(strategy: SplittingStrategy): GeneratedSplitting {
    const result: GeneratedSplitting = {};

    if (this.options.bundler === 'webpack') {
      result.webpack = this.generateWebpackConfig(strategy);
    } else if (this.options.bundler === 'vite' || this.options.bundler === 'rollup') {
      result.vite = this.generateViteConfig(strategy);
    }

    if (this.options.framework === 'react' || this.options.framework === 'next') {
      result.reactLazy = this.generateReactLazy(strategy);
      result.routerConfig = this.generateRouterConfig(strategy);
      
      if (this.options.enablePreload || this.options.enablePrefetch) {
        result.preloadLinks = this.generatePreloadLinks(strategy);
      }
    }

    return result;
  }

  /**
   * Generate Webpack optimization config
   */
  private generateWebpackConfig(strategy: SplittingStrategy): string {
    const chunks: string[] = [];

    // Vendor chunks
    if (this.options.vendorChunks) {
      chunks.push(`    // Vendor chunks
    vendors: {
      test: /[\\\\/]node_modules[\\\\/]/,
      name: 'vendors',
      priority: 10,
      reuseExistingChunk: true,
    }`);
    }

    // Framework chunks (React, Vue, etc.)
    chunks.push(`    // Framework chunk
    framework: {
      test: /[\\\\/]node_modules[\\\\/](react|react-dom|vue|@vue)[\\\\/]/,
      name: 'framework',
      priority: 20,
      reuseExistingChunk: true,
    }`);

    // Common chunks
    chunks.push(`    // Common chunks
    commons: {
      name: 'commons',
      minChunks: 2,
      priority: 5,
      reuseExistingChunk: true,
      minSize: ${this.options.minChunkSize * 1024},
    }`);

    // Custom chunks from strategy
    if (strategy.chunks) {
      for (const chunk of strategy.chunks) {
        chunks.push(`    // ${chunk.name}
    ${this.sanitizeChunkName(chunk.name)}: {
      test: ${chunk.test instanceof RegExp ? chunk.test.toString() : `'${chunk.test}'`},
      name: '${chunk.name}',
      priority: ${chunk.priority ?? 1},
      ${chunk.reuseExistingChunk ? 'reuseExistingChunk: true,' : ''}
      ${chunk.minSize ? `minSize: ${chunk.minSize},` : ''}
      ${chunk.maxSize ? `maxSize: ${chunk.maxSize},` : ''}
    }`);
      }
    }

    return `// Webpack optimization configuration
module.exports = {
  optimization: {
    splitChunks: {
      chunks: 'all',
      maxInitialRequests: ${this.options.maxChunks},
      minSize: ${this.options.minChunkSize * 1024},
      cacheGroups: {
${chunks.join(',\n\n')}
      }
    },
    runtimeChunk: {
      name: 'runtime'
    },
    moduleIds: 'deterministic',
    usedExports: true,
    sideEffects: false,
  }
};`;
  }

  /**
   * Generate Vite rollup options
   */
  private generateViteConfig(strategy: SplittingStrategy): string {
    const manualChunks: string[] = [];

    // Vendor chunks
    if (this.options.vendorChunks) {
      manualChunks.push(`      // Vendor dependencies
      if (id.includes('node_modules')) {
        // Framework chunk
        if (id.includes('react') || id.includes('react-dom')) {
          return 'framework';
        }
        // Other vendors
        return 'vendors';
      }`);
    }

    // Custom chunks from strategy
    if (strategy.chunks) {
      for (const chunk of strategy.chunks) {
        const testStr = chunk.test instanceof RegExp 
          ? `/${chunk.test.source}/` 
          : `'${chunk.test}'`;
        
        manualChunks.push(`      // ${chunk.name}
      if (id.match(${testStr})) {
        return '${chunk.name}';
      }`);
      }
    }

    return `// Vite build configuration
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
${manualChunks.join('\n\n')}
        }
      }
    },
    chunkSizeWarningLimit: ${this.options.minChunkSize * 1024},
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
      }
    }
  }
});`;
  }

  /**
   * Generate React lazy loading components
   */
  private generateReactLazy(strategy: SplittingStrategy): string {
    if (!strategy.routes || strategy.routes.length === 0) {
      return '// No routes defined for lazy loading';
    }

    const imports: string[] = [];
    const components: string[] = [];

    imports.push(`import { lazy, Suspense } from 'react';`);

    for (const route of strategy.routes) {
      const componentName = this.pascalCase(route.name);
      
      if (route.preload) {
        // Preload component
        imports.push(`\n// Preloaded component: ${componentName}`);
        imports.push(`const ${componentName}Preload = () => import('${route.componentPath}');`);
        imports.push(`const ${componentName} = lazy(${componentName}Preload);`);
        imports.push(`// Preload immediately`);
        imports.push(`${componentName}Preload();`);
      } else if (route.prefetch) {
        // Prefetch component
        imports.push(`\n// Prefetched component: ${componentName}`);
        imports.push(`const ${componentName}Loader = () => import(/* webpackPrefetch: true */ '${route.componentPath}');`);
        imports.push(`const ${componentName} = lazy(${componentName}Loader);`);
      } else {
        // Regular lazy load
        imports.push(`\n// Lazy loaded component: ${componentName}`);
        imports.push(`const ${componentName} = lazy(() => import('${route.componentPath}'));`);
      }

      components.push(`  ${componentName}`);
    }

    return `${imports.join('\n')}

// Lazy loaded components
export const LazyComponents = {
${components.join(',\n')}
};

// Suspense wrapper component
export const LazyRoute = ({ component: Component, fallback = <div>Loading...</div> }) => (
  <Suspense fallback={fallback}>
    <Component />
  </Suspense>
);`;
  }

  /**
   * Generate React Router configuration
   */
  private generateRouterConfig(strategy: SplittingStrategy): string {
    if (!strategy.routes || strategy.routes.length === 0) {
      return '// No routes defined';
    }

    const routes: string[] = [];

    for (const route of strategy.routes) {
      const componentName = this.pascalCase(route.name);
      
      routes.push(`  {
    path: '${route.path}',
    element: <LazyRoute component={LazyComponents.${componentName}} />,
    ${route.preload ? "// Preloaded on app start" : ''}
    ${route.prefetch ? "// Prefetched on hover/focus" : ''}
  }`);
    }

    return `import { createBrowserRouter } from 'react-router-dom';
import { LazyComponents, LazyRoute } from './lazyComponents';

export const router = createBrowserRouter([
${routes.join(',\n')}
]);`;
  }

  /**
   * Generate preload/prefetch link tags
   */
  private generatePreloadLinks(strategy: SplittingStrategy): string {
    if (!strategy.routes || strategy.routes.length === 0) {
      return '// No preload links';
    }

    const preloadRoutes = strategy.routes.filter(r => r.preload);
    const prefetchRoutes = strategy.routes.filter(r => r.prefetch);

    const links: string[] = [];

    if (preloadRoutes.length > 0) {
      links.push('// Preload critical routes');
      for (const route of preloadRoutes) {
        links.push(`<link rel="preload" href="/assets/${this.kebabCase(route.name)}.js" as="script" />`);
      }
    }

    if (prefetchRoutes.length > 0) {
      links.push('\n// Prefetch important routes');
      for (const route of prefetchRoutes) {
        links.push(`<link rel="prefetch" href="/assets/${this.kebabCase(route.name)}.js" as="script" />`);
      }
    }

    return links.join('\n');
  }

  /**
   * Analyze existing code and suggest splitting strategy
   */
  analyzeSplittingOpportunities(
    routes: string[],
    components: string[]
  ): SplittingStrategy {
    const strategy: SplittingStrategy = {
      type: 'route-based',
      routes: [],
      chunks: [],
      dynamicImports: [],
      threshold: this.options.minChunkSize,
    };

    // Analyze routes
    const routeConfigs: RouteConfig[] = [];
    for (const route of routes) {
      const name = this.extractRouteName(route);
      const isHomePage = route === '/' || route === '/home';
      
      routeConfigs.push({
        path: route,
        componentPath: `./pages/${this.pascalCase(name)}`,
        name,
        preload: isHomePage, // Preload homepage
        prefetch: !isHomePage, // Prefetch other routes
      });
    }
    strategy.routes = routeConfigs;

    // Suggest vendor chunks
    if (this.options.vendorChunks) {
      strategy.chunks!.push({
        name: 'ui-library',
        test: /[\\/]node_modules[\\/](@mui|antd|chakra-ui)[\\/]/,
        priority: 15,
      });

      strategy.chunks!.push({
        name: 'utilities',
        test: /[\\/]node_modules[\\/](lodash|ramda|date-fns)[\\/]/,
        priority: 12,
      });

      strategy.chunks!.push({
        name: 'icons',
        test: /[\\/]node_modules[\\/](@icons|react-icons)[\\/]/,
        priority: 8,
      });
    }

    // Suggest component-based chunks for large components
    if (components.length > 10) {
      strategy.type = 'component-based';
      
      // Group heavy components
      const heavyComponents = components.filter(c => 
        c.includes('Chart') || 
        c.includes('Editor') || 
        c.includes('Canvas') ||
        c.includes('Modal')
      );

      if (heavyComponents.length > 0) {
        strategy.chunks!.push({
          name: 'heavy-components',
          test: new RegExp(heavyComponents.join('|')),
          priority: 5,
          minSize: 30 * 1024, // 30KB
        });
      }
    }

    return strategy;
  }

  /**
   * Generate dynamic import statements
   */
  generateDynamicImport(componentPath: string, options?: {
    webpackChunkName?: string;
    webpackPrefetch?: boolean;
    webpackPreload?: boolean;
  }): string {
    const comments: string[] = [];

    if (options?.webpackChunkName) {
      comments.push(`webpackChunkName: "${options.webpackChunkName}"`);
    }
    if (options?.webpackPrefetch) {
      comments.push('webpackPrefetch: true');
    }
    if (options?.webpackPreload) {
      comments.push('webpackPreload: true');
    }

    const magicComments = comments.length > 0 ? `/* ${comments.join(', ')} */ ` : '';

    return `import(${magicComments}'${componentPath}')`;
  }

  /**
   * Estimate size reduction from code splitting
   */
  estimateSizeReduction(
    totalBundleSize: number,
    strategy: SplittingStrategy
  ): {
    initialSize: number;
    estimatedInitialSize: number;
    reduction: number;
    reductionPercentage: number;
    lazyLoadedSize: number;
  } {
    const routeCount = strategy.routes?.length ?? 0;


    // Estimate initial bundle will be 40-60% of total after splitting
    const splittingFactor = routeCount > 5 ? 0.4 : routeCount > 2 ? 0.5 : 0.6;
    const estimatedInitialSize = Math.round(totalBundleSize * splittingFactor);
    const lazyLoadedSize = totalBundleSize - estimatedInitialSize;
    const reduction = totalBundleSize - estimatedInitialSize;
    const reductionPercentage = (reduction / totalBundleSize) * 100;

    return {
      initialSize: totalBundleSize,
      estimatedInitialSize,
      reduction,
      reductionPercentage: Math.round(reductionPercentage),
      lazyLoadedSize,
    };
  }

  // Helper methods
  private sanitizeChunkName(name: string): string {
    return name.replace(/[^a-zA-Z0-9_]/g, '_');
  }

  private pascalCase(str: string): string {
    return str
      .replace(/[-_]/g, ' ')
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join('');
  }

  private kebabCase(str: string): string {
    return str
      .replace(/([a-z])([A-Z])/g, '$1-$2')
      .replace(/[\s_]+/g, '-')
      .toLowerCase();
  }

  private extractRouteName(route: string): string {
    const segments = route.split('/').filter(Boolean);
    return segments[segments.length - 1] || 'home';
  }
}
