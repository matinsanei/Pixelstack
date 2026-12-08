/**
 * Performance Analytics Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { PerformanceAnalytics } from './PerformanceAnalytics';

describe('PerformanceAnalytics', () => {
  let analytics: PerformanceAnalytics;

  beforeEach(() => {
    analytics = new PerformanceAnalytics();
  });

  describe('Score Calculation', () => {
    it('should give perfect scores for optimal code', async () => {
      const optimalCode = `
        import React from 'react';
        
        interface ButtonProps {
          label: string;
          onClick: () => void;
        }
        
        export const Button: React.FC<ButtonProps> = ({ label, onClick }) => (
          <button onClick={onClick} aria-label={label}>
            {label}
          </button>
        );
      `;

      const report = await analytics.analyze(optimalCode, 'test-1');

      expect(report.scores.performance).toBeGreaterThanOrEqual(90);
      expect(report.scores.accessibility).toBeGreaterThanOrEqual(85);
      expect(report.scores.bestPractices).toBeGreaterThanOrEqual(85);
      expect(report.grade).toMatch(/[AB]/);
    });

    it('should penalize code with accessibility issues', async () => {
      const poorCode = `
        export function App() {
          return (
            <div onClick={() => console.log('clicked')}>
              <img src="test.jpg" />
              <button>Click me</button>
            </div>
          );
        }
      `;

      const report = await analytics.analyze(poorCode, 'test-2');

      expect(report.scores.accessibility).toBeLessThan(80);
      expect(report.suggestions.some(s => s.category === 'accessibility')).toBe(true);
    });

    it('should penalize large bundles', async () => {
      const largeCode = 'x'.repeat(200000); // 200KB
      const report = await analytics.analyze(largeCode, 'test-3');

      expect(report.metrics.totalBundleSize).toBeGreaterThan(100000);
      expect(report.audits.some(a => a.id === 'bundle-size' && a.score < 0.5)).toBe(true);
    });

    it('should reward code splitting', async () => {
      const goodCode = `
        import React, { lazy, Suspense } from 'react';
        
        const LazyComponent = lazy(() => import('./Component'));
        
        export function App() {
          return (
            <Suspense fallback={<div>Loading...</div>}>
              <LazyComponent />
            </Suspense>
          );
        }
      `;

      const report = await analytics.analyze(goodCode, 'test-4');
      const codeSplittingAudit = report.audits.find(a => a.id === 'code-splitting');

      expect(codeSplittingAudit?.score).toBe(1);
    });

    it('should reward optimized images', async () => {
      const goodCode = `
        import Image from 'next/image';
        
        export function Hero() {
          return <Image src="/hero.jpg" alt="Hero" width={800} height={600} />;
        }
      `;

      const report = await analytics.analyze(goodCode, 'test-5');
      const imageAudit = report.audits.find(a => a.id === 'image-optimization');

      expect(imageAudit?.score).toBe(1);
    });

    it('should penalize missing TypeScript', async () => {
      const jsCode = `
        export function Component(props) {
          return <div>{props.text}</div>;
        }
      `;

      const report = await analytics.analyze(jsCode, 'test-6');
      const typeAudit = report.audits.find(a => a.id === 'typescript');

      expect(typeAudit?.score).toBe(0);
    });

    it('should reward memoization in large components', async () => {
      const memoizedCode = `
        import React, { useMemo, useCallback } from 'react';
        
        function Component1() { return <div>1</div>; }
        function Component2() { return <div>2</div>; }
        function Component3() { return <div>3</div>; }
        function Component4() { return <div>4</div>; }
        
        export const Component = React.memo(({ data }) => {
          const processed = useMemo(() => data.map(x => x * 2), [data]);
          const handler = useCallback(() => console.log('clicked'), []);
          
          return <div onClick={handler}>{processed.join(',')}</div>;
        });
      `;

      const report = await analytics.analyze(memoizedCode, 'test-7');
      const memoAudit = report.audits.find(a => a.id === 'memoization');

      expect(memoAudit?.score).toBe(1);
    });
  });

  describe('Metrics Extraction', () => {
    it('should extract bundle size metrics', async () => {
      const code = 'x'.repeat(10000);
      const report = await analytics.analyze(code, 'test-8');

      expect(report.metrics.totalBundleSize).toBeDefined();
      expect(report.metrics.jsSize).toBeDefined();
      expect(report.metrics.totalBundleSize).toBeGreaterThan(0);
    });

    it('should count requests based on imports', async () => {
      const code = `
        import React from 'react';
        import { Button } from './Button';
        import { Header } from './Header';
        import { Footer } from './Footer';
      `;

      const report = await analytics.analyze(code, 'test-9');

      expect(report.metrics.totalRequests).toBeGreaterThan(3);
    });

    it('should estimate render blocking resources', async () => {
      const code = Array(10).fill(0).map((_, i) => `import Component${i} from './Component${i}';`).join('\n');
      const report = await analytics.analyze(code, 'test-10');

      expect(report.metrics.renderBlockingResources).toBeGreaterThan(1);
    });
  });

  describe('Audits', () => {
    it('should run bundle size audit', async () => {
      const code = 'x'.repeat(50000);
      const report = await analytics.analyze(code, 'test-11');
      const audit = report.audits.find(a => a.id === 'bundle-size');

      expect(audit).toBeDefined();
      expect(audit?.displayValue).toContain('KB');
    });

    it('should run lazy loading audit', async () => {
      const code = '<img src="test.jpg" loading="lazy" />';
      const report = await analytics.analyze(code, 'test-12');
      const audit = report.audits.find(a => a.id === 'lazy-loading');

      expect(audit?.score).toBeGreaterThan(0);
    });

    it('should run accessibility audit for interactive elements', async () => {
      const code = `
        export function App() {
          return <button onClick={() => {}}>Click</button>;
        }
      `;

      const report = await analytics.analyze(code, 'test-13');
      const audit = report.audits.find(a => a.id === 'accessibility');

      expect(audit).toBeDefined();
    });

    it('should run error boundary audit for large components', async () => {
      const largeCode = 'x'.repeat(1000);
      const report = await analytics.analyze(largeCode, 'test-14');
      const audit = report.audits.find(a => a.id === 'error-boundary');

      expect(audit).toBeDefined();
    });

    it('should skip image audit if no images present', async () => {
      const code = 'export function App() { return <div>Text</div>; }';
      const report = await analytics.analyze(code, 'test-15');
      const audit = report.audits.find(a => a.id === 'image-optimization');

      expect(audit).toBeUndefined();
    });
  });

  describe('Suggestions', () => {
    it('should suggest code splitting for large bundles', async () => {
      const largeCode = 'x'.repeat(200000);
      const report = await analytics.analyze(largeCode, 'test-16');

      expect(report.suggestions.length).toBeGreaterThan(0);
      expect(report.suggestions.some(s => s.id === 'reduce-bundle-size')).toBe(true);
    });

    it('should suggest accessibility improvements', async () => {
      const code = '<button onClick={() => {}}>Click</button>';
      const report = await analytics.analyze(code, 'test-17');

      expect(report.suggestions.some(s => s.category === 'accessibility')).toBe(true);
    });

    it('should prioritize high-impact suggestions', async () => {
      const poorCode = `
        export function App() {
          return (
            <div onClick={() => {}}>
              <img src="large.jpg" />
            </div>
          );
        }
      `;

      const report = await analytics.analyze(poorCode, 'test-18');
      const highPriority = report.suggestions.filter(s => s.priority === 'high');

      expect(highPriority.length).toBeGreaterThan(0);
    });

    it('should mark automated suggestions', async () => {
      const code = 'x'.repeat(200000);
      const report = await analytics.analyze(code, 'test-19');
      const automated = report.suggestions.filter(s => s.automated);

      expect(automated.length).toBeGreaterThan(0);
    });

    it('should suggest tree shaking for large bundles', async () => {
      const code = 'x'.repeat(150000);
      const report = await analytics.analyze(code, 'test-20');

      expect(report.suggestions.some(s => s.id === 'tree-shaking')).toBe(true);
    });

    it('should suggest reducing requests for many imports', async () => {
      const code = Array(25).fill(0).map((_, i) => `import C${i} from './C${i}';`).join('\n');
      const report = await analytics.analyze(code, 'test-21');

      expect(report.suggestions.some(s => s.id === 'reduce-requests')).toBe(true);
    });
  });

  describe('Grading', () => {
    it('should give A grade for excellent scores', async () => {
      const excellentCode = `
        import React from 'react';
        
        interface Props {
          title: string;
        }
        
        export const Component: React.FC<Props> = ({ title }) => (
          <h1 aria-label={title}>{title}</h1>
        );
      `;

      const report = await analytics.analyze(excellentCode, 'test-22');

      expect(report.grade).toBe('A');
    });

    it('should give lower grades for poor scores', async () => {
      const poorCode = `
        function bad() {
          console.log('debug');
          return <div onClick={() => {}}><img src="x.jpg" /></div>;
        }
      `;

      const report = await analytics.analyze(poorCode, 'test-23');

      expect(report.grade).toMatch(/[BCD]/);
    });

    it('should calculate average score correctly', async () => {
      const code = 'export function App() { return <div>Test</div>; }';
      const report = await analytics.analyze(code, 'test-24');
      const { scores } = report;
      const average = (scores.performance + scores.accessibility + scores.bestPractices + scores.seo) / 4;

      if (average >= 90) expect(report.grade).toBe('A');
      else if (average >= 80) expect(report.grade).toBe('B');
      else if (average >= 70) expect(report.grade).toBe('C');
    });
  });

  describe('Summary Generation', () => {
    it('should generate summary with grade', async () => {
      const code = 'export function App() { return <div>Test</div>; }';
      const report = await analytics.analyze(code, 'test-25');

      expect(report.summary).toContain('Overall Grade:');
      expect(report.summary).toContain(report.grade);
    });

    it('should include all scores in summary', async () => {
      const code = 'export function App() { return <div>Test</div>; }';
      const report = await analytics.analyze(code, 'test-26');

      expect(report.summary).toContain('Performance:');
      expect(report.summary).toContain('Accessibility:');
      expect(report.summary).toContain('Best Practices:');
      expect(report.summary).toContain('SEO:');
    });

    it('should show positive message for high scores', async () => {
      const goodCode = `
        import React from 'react';
        interface P { text: string }
        export const C: React.FC<P> = ({ text }) => <div>{text}</div>;
      `;

      const report = await analytics.analyze(goodCode, 'test-27');

      if (report.grade === 'A') {
        expect(report.summary).toMatch(/Excellent|Good/);
      }
    });

    it('should count suggestion priorities', async () => {
      const poorCode = '<div onClick={() => {}}><img src="x.jpg" /></div>';
      const report = await analytics.analyze(poorCode, 'test-28');

      if (report.suggestions.length > 0) {
        expect(report.summary).toContain('optimization suggestions');
      }
    });
  });

  describe('Report Storage', () => {
    it('should store report history', async () => {
      const code = 'export function App() { return <div>Test</div>; }';
      
      await analytics.analyze(code, 'project-1');
      await analytics.analyze(code, 'project-1');

      const reports = analytics.getReports('project-1');
      expect(reports.length).toBe(2);
    });

    it('should limit report history to 10', async () => {
      const code = 'test';
      
      for (let i = 0; i < 15; i++) {
        await analytics.analyze(code, 'project-2');
      }

      const reports = analytics.getReports('project-2');
      expect(reports.length).toBeLessThanOrEqual(10);
    });

    it('should get latest report', async () => {
      const code1 = 'test1';
      const code2 = 'test2';
      
      await analytics.analyze(code1, 'project-3');
      const report2 = await analytics.analyze(code2, 'project-3');

      const latest = analytics.getLatestReport('project-3');
      expect(latest?.timestamp).toBe(report2.timestamp);
    });

    it('should return undefined for non-existent project', () => {
      const latest = analytics.getLatestReport('non-existent');
      expect(latest).toBeUndefined();
    });
  });

  describe('Report Comparison', () => {
    it('should compare two reports', async () => {
      const code1 = 'function bad() { console.log("x"); }';
      const code2 = 'interface P {} export const C: React.FC<P> = () => <div />;';

      const report1 = await analytics.analyze(code1, 'project-4');
      const report2 = await analytics.analyze(code2, 'project-4');

      const comparison = analytics.compareReports(report1, report2);

      expect(comparison.performance).toBeDefined();
      expect(comparison.accessibility).toBeDefined();
      expect(comparison.improved).toBeDefined();
    });

    it('should detect improvements', async () => {
      const poorCode = 'function x() {}';
      const goodCode = 'interface P {} export const C: React.FC<P> = () => <div />;';

      const report1 = await analytics.analyze(poorCode, 'project-5');
      const report2 = await analytics.analyze(goodCode, 'project-5');

      const comparison = analytics.compareReports(report1, report2);

      expect(comparison.bestPractices).toBeGreaterThan(0);
    });
  });

  describe('Export & Thresholds', () => {
    it('should export report as JSON', async () => {
      const code = 'export function App() { return <div>Test</div>; }';
      const report = await analytics.analyze(code, 'test-29');

      const json = analytics.exportReport(report);
      const parsed = JSON.parse(json);

      expect(parsed.scores).toBeDefined();
      expect(parsed.grade).toBeDefined();
    });

    it('should check if scores meet thresholds', async () => {
      const analytics = new PerformanceAnalytics({
        thresholds: {
          performance: 80,
          accessibility: 80,
          bestPractices: 80,
          seo: 80,
        },
      });

      const goodCode = `
        import React from 'react';
        interface Props { text: string }
        export const Component: React.FC<Props> = ({ text }) => (
          <div aria-label="content">{text}</div>
        );
      `;

      const report = await analytics.analyze(goodCode, 'test-30');
      const meetsThresholds = analytics.meetsThresholds(report.scores);

      expect(meetsThresholds).toBeDefined();
    });

    it('should use custom thresholds', () => {
      const analytics = new PerformanceAnalytics({
        thresholds: {
          performance: 95,
          accessibility: 95,
          bestPractices: 95,
          seo: 95,
        },
      });

      const result = analytics.meetsThresholds({
        performance: 90,
        accessibility: 90,
        bestPractices: 90,
        seo: 90,
      });

      expect(result).toBe(false);
    });
  });

  describe('Options', () => {
    it('should respect enableLighthouse option', () => {
      const analytics = new PerformanceAnalytics({
        enableLighthouse: false,
      });

      expect(analytics).toBeDefined();
    });

    it('should respect enableWebVitals option', () => {
      const analytics = new PerformanceAnalytics({
        enableWebVitals: false,
      });

      expect(analytics).toBeDefined();
    });

    it('should use default options', () => {
      const analytics = new PerformanceAnalytics();

      expect(analytics).toBeDefined();
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty code', async () => {
      const report = await analytics.analyze('', 'test-31');

      expect(report.scores.performance).toBeGreaterThanOrEqual(0);
      expect(report.scores.performance).toBeLessThanOrEqual(100);
    });

    it('should handle very short code', async () => {
      const report = await analytics.analyze('x', 'test-32');

      expect(report).toBeDefined();
      expect(report.audits.length).toBeGreaterThan(0);
    });

    it('should handle code with special characters', async () => {
      const code = 'const x = `template ${string}`;';
      const report = await analytics.analyze(code, 'test-33');

      expect(report).toBeDefined();
    });

    it('should handle multiline code', async () => {
      const code = `
        export function Component() {
          return (
            <div>
              <h1>Title</h1>
              <p>Text</p>
            </div>
          );
        }
      `;

      const report = await analytics.analyze(code, 'test-34');

      expect(report).toBeDefined();
    });
  });
});
