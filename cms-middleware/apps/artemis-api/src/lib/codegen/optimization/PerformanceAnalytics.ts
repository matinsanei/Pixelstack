/**
 * Performance Analytics
 * Lighthouse integration and performance scoring for generated code
 */

export interface LighthouseScore {
  performance: number; // 0-100
  accessibility: number; // 0-100
  bestPractices: number; // 0-100
  seo: number; // 0-100
  pwa?: number; // 0-100 (optional)
}

export interface PerformanceMetrics {
  // Core Web Vitals
  fcp?: number; // First Contentful Paint (ms)
  lcp?: number; // Largest Contentful Paint (ms)
  cls?: number; // Cumulative Layout Shift (score)
  fid?: number; // First Input Delay (ms)
  ttfb?: number; // Time to First Byte (ms)
  tti?: number; // Time to Interactive (ms)
  
  // Resource metrics
  totalBundleSize?: number; // bytes
  jsSize?: number; // bytes
  cssSize?: number; // bytes
  imageSize?: number; // bytes
  fontSize?: number; // bytes
  
  // Request metrics
  totalRequests?: number;
  renderBlockingResources?: number;
  unusedCode?: number; // percentage
}

export interface PerformanceAudit {
  id: string;
  title: string;
  description: string;
  score: number; // 0-1
  displayValue?: string;
  details?: any;
  warnings?: string[];
  numericValue?: number;
}

export interface OptimizationSuggestion {
  id: string;
  priority: 'high' | 'medium' | 'low';
  category: 'performance' | 'accessibility' | 'seo' | 'best-practices';
  title: string;
  description: string;
  impact: string; // e.g., "Could save 500ms"
  implementation: string; // How to fix
  automated?: boolean; // Can we auto-fix?
}

export interface PerformanceReport {
  timestamp: number;
  url?: string;
  scores: LighthouseScore;
  metrics: PerformanceMetrics;
  audits: PerformanceAudit[];
  suggestions: OptimizationSuggestion[];
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  summary: string;
}

export interface AnalyticsOptions {
  enableLighthouse?: boolean;
  enableWebVitals?: boolean;
  enableBundleAnalysis?: boolean;
  thresholds?: {
    performance?: number;
    accessibility?: number;
    bestPractices?: number;
    seo?: number;
  };
}

export class PerformanceAnalytics {
  private options: Required<AnalyticsOptions>;
  private reports: Map<string, PerformanceReport[]>;

  constructor(options: AnalyticsOptions = {}) {
    this.options = {
      enableLighthouse: options.enableLighthouse ?? true,
      enableWebVitals: options.enableWebVitals ?? true,
      enableBundleAnalysis: options.enableBundleAnalysis ?? true,
      thresholds: {
        performance: 90,
        accessibility: 90,
        bestPractices: 90,
        seo: 90,
        ...options.thresholds,
      },
    };
    this.reports = new Map();
  }

  /**
   * Analyze generated code performance
   */
  async analyze(code: string, projectId: string): Promise<PerformanceReport> {
    const report: PerformanceReport = {
      timestamp: Date.now(),
      scores: this.calculateScores(code),
      metrics: this.extractMetrics(code),
      audits: this.runAudits(code),
      suggestions: [],
      grade: 'A',
      summary: '',
    };

    // Generate suggestions based on audits
    report.suggestions = this.generateSuggestions(report.audits, report.metrics);

    // Calculate overall grade
    report.grade = this.calculateGrade(report.scores);

    // Generate summary
    report.summary = this.generateSummary(report);

    // Store report
    this.storeReport(projectId, report);

    return report;
  }

  /**
   * Calculate Lighthouse-style scores
   */
  private calculateScores(code: string): LighthouseScore {
    let performance = 100;
    let accessibility = 100;
    let bestPractices = 100;
    let seo = 100;

    // Performance checks
    if (code.includes('import') && code.split('import').length > 10) {
      performance -= 5; // Too many imports
    }
    if (code.includes('useState') && code.split('useState').length > 5) {
      performance -= 3; // Too much state
    }
    if (!code.includes('React.memo') && code.length > 1000) {
      performance -= 5; // Large component without memoization
    }
    if (code.includes('useEffect') && !code.includes('[]')) {
      performance -= 2; // Missing dependency arrays
    }

    // Accessibility checks
    if (!code.includes('aria-') && code.includes('onClick')) {
      accessibility -= 10; // Interactive elements without ARIA
    }
    if (code.includes('<img') && !code.includes('alt=')) {
      accessibility -= 15; // Images without alt text
    }
    if (code.includes('<button') && !code.includes('aria-label')) {
      accessibility -= 5; // Buttons without labels
    }
    if (!code.includes('role=') && code.includes('onClick')) {
      accessibility -= 5; // Interactive elements without roles
    }

    // Best practices checks
    if (code.includes('console.log') || code.includes('console.error')) {
      bestPractices -= 10; // Console statements in production
    }
    if (!code.includes('export') && code.length > 100) {
      bestPractices -= 5; // No exports
    }
    if (code.includes('any') && code.includes('TypeScript')) {
      bestPractices -= 5; // Using 'any' type
    }
    if (!code.includes('PropTypes') && !code.includes('interface')) {
      bestPractices -= 10; // No type checking
    }

    // SEO checks
    if (code.includes('<title>') && code.includes('</title>')) {
      // Has title - good
    } else if (code.length > 500) {
      seo -= 10; // Missing title in large component
    }
    if (code.includes('<meta') && code.includes('description')) {
      // Has meta description - good
    } else if (code.includes('export default')) {
      seo -= 5; // Missing meta description
    }
    if (code.includes('<h1>')) {
      // Has H1 - good
    } else if (code.length > 300) {
      seo -= 5; // Missing H1
    }

    return {
      performance: Math.max(0, Math.min(100, performance)),
      accessibility: Math.max(0, Math.min(100, accessibility)),
      bestPractices: Math.max(0, Math.min(100, bestPractices)),
      seo: Math.max(0, Math.min(100, seo)),
    };
  }

  /**
   * Extract performance metrics from code
   */
  private extractMetrics(code: string): PerformanceMetrics {
    const imports = (code.match(/import/g) || []).length;

    // Estimate bundle size (very rough)
    const estimatedSize = code.length * 1.5; // Account for dependencies

    return {
      totalBundleSize: Math.round(estimatedSize),
      jsSize: Math.round(estimatedSize * 0.8),
      cssSize: Math.round(estimatedSize * 0.15),
      imageSize: 0,
      fontSize: Math.round(estimatedSize * 0.05),
      totalRequests: imports + 3, // imports + base HTML/CSS/JS
      renderBlockingResources: imports > 5 ? Math.floor(imports / 2) : 1,
      unusedCode: 0,
    };
  }

  /**
   * Run performance audits
   */
  private runAudits(code: string): PerformanceAudit[] {
    const audits: PerformanceAudit[] = [];

    // Audit: Bundle size
    const bundleSize = code.length;
    audits.push({
      id: 'bundle-size',
      title: 'JavaScript Bundle Size',
      description: 'Keep bundle size small for faster load times',
      score: bundleSize < 50000 ? 1 : bundleSize < 100000 ? 0.7 : bundleSize < 200000 ? 0.4 : 0,
      displayValue: `${(bundleSize / 1024).toFixed(2)} KB`,
      numericValue: bundleSize,
    });

    // Audit: Code splitting
    const hasCodeSplitting = code.includes('lazy') || code.includes('Suspense');
    audits.push({
      id: 'code-splitting',
      title: 'Code Splitting',
      description: 'Split code into smaller chunks for better performance',
      score: hasCodeSplitting ? 1 : 0,
      displayValue: hasCodeSplitting ? 'Implemented' : 'Not implemented',
    });

    // Audit: Lazy loading
    const hasLazyLoading = code.includes('loading="lazy"') || code.includes('React.lazy');
    audits.push({
      id: 'lazy-loading',
      title: 'Lazy Loading',
      description: 'Defer loading of non-critical resources',
      score: hasLazyLoading ? 1 : 0.5,
      displayValue: hasLazyLoading ? 'Implemented' : 'Partial',
    });

    // Audit: Image optimization
    const hasImages = code.includes('<img') || code.includes('Image');
    const hasOptimizedImages = code.includes('next/image') || code.includes('srcset');
    if (hasImages) {
      audits.push({
        id: 'image-optimization',
        title: 'Image Optimization',
        description: 'Use optimized images and modern formats',
        score: hasOptimizedImages ? 1 : 0,
        displayValue: hasOptimizedImages ? 'Optimized' : 'Not optimized',
      });
    }

    // Audit: Component memoization
    const hasMemoization = code.includes('React.memo') || code.includes('useMemo') || code.includes('useCallback');
    const componentCount = (code.match(/function \w+/g) || []).length;
    if (componentCount > 3) {
      audits.push({
        id: 'memoization',
        title: 'Component Memoization',
        description: 'Use React.memo to prevent unnecessary re-renders',
        score: hasMemoization ? 1 : 0,
        displayValue: hasMemoization ? 'Used' : 'Not used',
      });
    }

    // Audit: Accessibility
    const hasAriaLabels = code.includes('aria-') || code.includes('role=');
    const hasInteractivity = code.includes('onClick') || code.includes('button');
    if (hasInteractivity) {
      audits.push({
        id: 'accessibility',
        title: 'Accessibility Labels',
        description: 'Add ARIA labels for screen readers',
        score: hasAriaLabels ? 1 : 0,
        displayValue: hasAriaLabels ? 'Present' : 'Missing',
        warnings: hasAriaLabels ? undefined : ['Add aria-label or aria-labelledby to interactive elements'],
      });
    }

    // Audit: TypeScript usage
    const hasTypeScript = code.includes('interface') || code.includes('type ');
    audits.push({
      id: 'typescript',
      title: 'Type Safety',
      description: 'Use TypeScript for better code quality',
      score: hasTypeScript ? 1 : 0,
      displayValue: hasTypeScript ? 'Enabled' : 'Disabled',
    });

    // Audit: Error boundaries
    const hasErrorBoundary = code.includes('ErrorBoundary') || code.includes('componentDidCatch');
    if (code.length > 500) {
      audits.push({
        id: 'error-boundary',
        title: 'Error Handling',
        description: 'Use Error Boundaries to catch runtime errors',
        score: hasErrorBoundary ? 1 : 0,
        displayValue: hasErrorBoundary ? 'Implemented' : 'Missing',
      });
    }

    return audits;
  }

  /**
   * Generate optimization suggestions
   */
  private generateSuggestions(
    audits: PerformanceAudit[],
    metrics: PerformanceMetrics
  ): OptimizationSuggestion[] {
    const suggestions: OptimizationSuggestion[] = [];

    // Check each audit for failures
    audits.forEach((audit) => {
      if (audit.score < 0.5) {
        let suggestion: OptimizationSuggestion | null = null;

        switch (audit.id) {
          case 'bundle-size':
            suggestion = {
              id: 'reduce-bundle-size',
              priority: 'high',
              category: 'performance',
              title: 'Reduce JavaScript Bundle Size',
              description: 'Your bundle is larger than recommended. Consider code splitting and tree shaking.',
              impact: 'Could improve load time by 30-50%',
              implementation: 'Use dynamic imports: import("./Component").then(...)',
              automated: true,
            };
            break;

          case 'code-splitting':
            suggestion = {
              id: 'add-code-splitting',
              priority: 'high',
              category: 'performance',
              title: 'Implement Code Splitting',
              description: 'Split your code into smaller chunks that load on demand.',
              impact: 'Could reduce initial load by 40-60%',
              implementation: 'Use React.lazy() and Suspense for route-based code splitting',
              automated: true,
            };
            break;

          case 'lazy-loading':
            suggestion = {
              id: 'add-lazy-loading',
              priority: 'medium',
              category: 'performance',
              title: 'Add Lazy Loading',
              description: 'Defer loading of images and components below the fold.',
              impact: 'Could save 200-500ms on initial load',
              implementation: 'Add loading="lazy" to images and use React.lazy() for components',
              automated: true,
            };
            break;

          case 'image-optimization':
            suggestion = {
              id: 'optimize-images',
              priority: 'high',
              category: 'performance',
              title: 'Optimize Images',
              description: 'Use modern image formats (WebP, AVIF) and responsive images.',
              impact: 'Could reduce image size by 60-80%',
              implementation: 'Use next/image or add srcset with multiple sizes',
              automated: true,
            };
            break;

          case 'memoization':
            suggestion = {
              id: 'add-memoization',
              priority: 'medium',
              category: 'performance',
              title: 'Memoize Components',
              description: 'Prevent unnecessary re-renders with React.memo.',
              impact: 'Could improve render performance by 20-40%',
              implementation: 'Wrap components with React.memo(YourComponent)',
              automated: true,
            };
            break;

          case 'accessibility':
            suggestion = {
              id: 'add-aria-labels',
              priority: 'high',
              category: 'accessibility',
              title: 'Add Accessibility Labels',
              description: 'Interactive elements need ARIA labels for screen readers.',
              impact: 'Improves accessibility score by 15-20 points',
              implementation: 'Add aria-label="Description" to buttons and interactive elements',
              automated: true,
            };
            break;

          case 'error-boundary':
            suggestion = {
              id: 'add-error-boundary',
              priority: 'medium',
              category: 'best-practices',
              title: 'Add Error Boundaries',
              description: 'Catch and handle runtime errors gracefully.',
              impact: 'Prevents app crashes, improves user experience',
              implementation: 'Wrap components with <ErrorBoundary>',
              automated: true,
            };
            break;
        }

        if (suggestion) {
          suggestions.push(suggestion);
        }
      }
    });

    // Bundle size suggestions
    if (metrics.totalBundleSize && metrics.totalBundleSize > 100000) {
      suggestions.push({
        id: 'tree-shaking',
        priority: 'medium',
        category: 'performance',
        title: 'Enable Tree Shaking',
        description: 'Remove unused code from your bundles.',
        impact: 'Could reduce bundle size by 20-30%',
        implementation: 'Use ES6 modules and avoid default exports',
        automated: false,
      });
    }

    // Request optimization
    if (metrics.totalRequests && metrics.totalRequests > 20) {
      suggestions.push({
        id: 'reduce-requests',
        priority: 'medium',
        category: 'performance',
        title: 'Reduce HTTP Requests',
        description: 'Combine and bundle resources to reduce requests.',
        impact: 'Could save 100-300ms on load time',
        implementation: 'Bundle CSS/JS files, use SVG sprites for icons',
        automated: true,
      });
    }

    return suggestions.sort((a, b) => {
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });
  }

  /**
   * Calculate overall grade
   */
  private calculateGrade(scores: LighthouseScore): 'A' | 'B' | 'C' | 'D' | 'F' {
    const average = (scores.performance + scores.accessibility + scores.bestPractices + scores.seo) / 4;

    if (average >= 90) return 'A';
    if (average >= 80) return 'B';
    if (average >= 70) return 'C';
    if (average >= 60) return 'D';
    return 'F';
  }

  /**
   * Generate summary text
   */
  private generateSummary(report: PerformanceReport): string {
    const { scores, suggestions } = report;
    const avgScore = (scores.performance + scores.accessibility + scores.bestPractices + scores.seo) / 4;

    let summary = `Overall Grade: ${report.grade} (${avgScore.toFixed(1)}/100)\n\n`;

    if (avgScore >= 90) {
      summary += '🎉 Excellent! Your code meets all performance standards.\n';
    } else if (avgScore >= 80) {
      summary += '✅ Good! Minor improvements could make your code even better.\n';
    } else if (avgScore >= 70) {
      summary += '⚠️ Fair. Several optimizations recommended.\n';
    } else {
      summary += '❌ Needs improvement. Multiple issues detected.\n';
    }

    summary += `\nScores:\n`;
    summary += `- Performance: ${scores.performance}/100\n`;
    summary += `- Accessibility: ${scores.accessibility}/100\n`;
    summary += `- Best Practices: ${scores.bestPractices}/100\n`;
    summary += `- SEO: ${scores.seo}/100\n`;

    if (suggestions.length > 0) {
      const highPriority = suggestions.filter((s) => s.priority === 'high').length;
      summary += `\n${suggestions.length} optimization suggestions (${highPriority} high priority)\n`;
    }

    return summary;
  }

  /**
   * Store report history
   */
  private storeReport(projectId: string, report: PerformanceReport): void {
    const existing = this.reports.get(projectId) || [];
    existing.push(report);

    // Keep only last 10 reports
    if (existing.length > 10) {
      existing.shift();
    }

    this.reports.set(projectId, existing);
  }

  /**
   * Get report history
   */
  getReports(projectId: string): PerformanceReport[] {
    return this.reports.get(projectId) || [];
  }

  /**
   * Get latest report
   */
  getLatestReport(projectId: string): PerformanceReport | undefined {
    const reports = this.reports.get(projectId);
    return reports?.[reports.length - 1];
  }

  /**
   * Compare two reports
   */
  compareReports(report1: PerformanceReport, report2: PerformanceReport): {
    performance: number;
    accessibility: number;
    bestPractices: number;
    seo: number;
    improved: boolean;
  } {
    return {
      performance: report2.scores.performance - report1.scores.performance,
      accessibility: report2.scores.accessibility - report1.scores.accessibility,
      bestPractices: report2.scores.bestPractices - report1.scores.bestPractices,
      seo: report2.scores.seo - report1.scores.seo,
      improved:
        report2.scores.performance >= report1.scores.performance &&
        report2.scores.accessibility >= report1.scores.accessibility &&
        report2.scores.bestPractices >= report1.scores.bestPractices &&
        report2.scores.seo >= report1.scores.seo,
    };
  }

  /**
   * Export report as JSON
   */
  exportReport(report: PerformanceReport): string {
    return JSON.stringify(report, null, 2);
  }

  /**
   * Check if scores meet thresholds
   */
  meetsThresholds(scores: LighthouseScore): boolean {
    return (
      scores.performance >= (this.options.thresholds.performance ?? 90) &&
      scores.accessibility >= (this.options.thresholds.accessibility ?? 90) &&
      scores.bestPractices >= (this.options.thresholds.bestPractices ?? 90) &&
      scores.seo >= (this.options.thresholds.seo ?? 90)
    );
  }
}
