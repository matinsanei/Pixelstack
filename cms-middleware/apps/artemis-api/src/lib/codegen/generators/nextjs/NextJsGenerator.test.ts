import { describe, it, expect } from 'vitest';
import { NextJsGenerator } from './NextJsGenerator';
import type { ContainerElement, ElementId } from 'artemis-core';
import { ElementType } from 'artemis-core';

function createTestElement(): ContainerElement {
  return {
    id: 'test-element' as ElementId,
    type: ElementType.CONTAINER,
    transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 },
    styles: { layout: { width: '100%', height: 'auto', position: 'relative' } },
    metadata: { createdAt: Date.now(), updatedAt: Date.now(), locked: false, visible: true, collapsed: false },
    children: [],
    centered: false,
  } as ContainerElement;
}

describe('NextJsGenerator', () => {
  describe('App Router Generation', () => {
    it('should generate App Router structure', () => {
      const generator = new NextJsGenerator({ router: 'app' });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      expect(result.files).toBeDefined();
      expect(result.files.some(f => f.path.includes('layout'))).toBe(true);
      expect(result.files.some(f => f.path.includes('page'))).toBe(true);
    });

    it('should use src directory when enabled', () => {
      const generator = new NextJsGenerator({ router: 'app', srcDir: true });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      expect(result.files.some(f => f.path.startsWith('src/app'))).toBe(true);
    });

    it('should not use src directory when disabled', () => {
      const generator = new NextJsGenerator({ router: 'app', srcDir: false });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      expect(result.files.some(f => f.path.startsWith('app/'))).toBe(true);
      expect(result.files.some(f => f.path.startsWith('src/'))).toBe(false);
    });

    it('should generate root layout with metadata', () => {
      const generator = new NextJsGenerator({
        router: 'app',
        metadata: {
          title: 'Test App',
          description: 'Test Description',
          keywords: ['test', 'app'],
        },
      });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      const layout = result.files.find(f => f.type === 'layout');
      expect(layout).toBeDefined();
      expect(layout?.content).toContain('Test App');
      expect(layout?.content).toContain('Test Description');
    });

    it('should generate client component when serverComponents is false', () => {
      const generator = new NextJsGenerator({ router: 'app', serverComponents: false });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      const page = result.files.find(f => f.path.includes('page'));
      expect(page?.content).toContain("'use client'");
    });

    it('should generate server component by default', () => {
      const generator = new NextJsGenerator({ router: 'app', serverComponents: true });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      const page = result.files.find(f => f.path.includes('page'));
      expect(page?.content).not.toContain("'use client'");
    });
  });

  describe('Pages Router Generation', () => {
    it('should generate Pages Router structure', () => {
      const generator = new NextJsGenerator({ router: 'pages' });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      expect(result.files.some(f => f.path.includes('_app'))).toBe(true);
      expect(result.files.some(f => f.path.includes('_document'))).toBe(true);
    });

    it('should generate page with NextPage type', () => {
      const generator = new NextJsGenerator({ router: 'pages', typescript: true });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      const page = result.files.find(f => f.path.includes('home.tsx'));
      expect(page).toBeDefined();
      expect(page?.content).toContain('NextPage');
    });

    it('should generate _app with AppProps', () => {
      const generator = new NextJsGenerator({ router: 'pages', typescript: true });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      const app = result.files.find(f => f.path.includes('_app'));
      expect(app?.content).toContain('AppProps');
    });

    it('should generate _document with proper structure', () => {
      const generator = new NextJsGenerator({ router: 'pages' });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      const doc = result.files.find(f => f.path.includes('_document'));
      expect(doc?.content).toContain('Html');
      expect(doc?.content).toContain('Head');
      expect(doc?.content).toContain('Main');
      expect(doc?.content).toContain('NextScript');
    });
  });

  describe('TypeScript Support', () => {
    it('should generate TypeScript files when enabled', () => {
      const generator = new NextJsGenerator({ typescript: true });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      expect(result.files.some(f => f.path.endsWith('.tsx'))).toBe(true);
      expect(result.files.some(f => f.path === 'tsconfig.json')).toBe(true);
    });

    it('should generate JavaScript files when disabled', () => {
      const generator = new NextJsGenerator({ typescript: false });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      expect(result.files.some(f => f.path.endsWith('.jsx'))).toBe(true);
    });

    it('should include type imports in TypeScript', () => {
      const generator = new NextJsGenerator({ router: 'app', typescript: true });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      const layout = result.files.find(f => f.type === 'layout');
      expect(layout?.content).toContain('import type');
    });

    it('should generate tsconfig.json with correct settings', () => {
      const generator = new NextJsGenerator({ typescript: true, srcDir: true });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      const tsconfig = result.files.find(f => f.path === 'tsconfig.json');
      expect(tsconfig).toBeDefined();
      expect(tsconfig?.content).toContain('@/*');
      expect(tsconfig?.content).toContain('./src/*');
    });
  });

  describe('Tailwind CSS Integration', () => {
    it('should generate Tailwind config when enabled', () => {
      const generator = new NextJsGenerator({ tailwind: true });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      expect(result.files.some(f => f.path.includes('tailwind.config'))).toBe(true);
      expect(result.files.some(f => f.path.includes('globals.css'))).toBe(true);
    });

    it('should not generate Tailwind config when disabled', () => {
      const generator = new NextJsGenerator({ tailwind: false });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      expect(result.files.some(f => f.path.includes('tailwind.config'))).toBe(false);
    });

    it('should include Tailwind directives in globals.css', () => {
      const generator = new NextJsGenerator({ tailwind: true });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      const styles = result.files.find(f => f.type === 'style');
      expect(styles?.content).toContain('@tailwind base');
      expect(styles?.content).toContain('@tailwind components');
      expect(styles?.content).toContain('@tailwind utilities');
    });

    it('should configure content paths based on router', () => {
      const appGen = new NextJsGenerator({ tailwind: true, router: 'app' });
      const pagesGen = new NextJsGenerator({ tailwind: true, router: 'pages' });

      const appResult = appGen.generate(createTestElement(), 'home');
      const pagesResult = pagesGen.generate(createTestElement(), 'home');

      const appTailwind = appResult.files.find(f => f.path.includes('tailwind.config'));
      const pagesTailwind = pagesResult.files.find(f => f.path.includes('tailwind.config'));

      expect(appTailwind?.content).toContain('app/**');
      expect(pagesTailwind?.content).toContain('pages/**');
    });
  });

  describe('Next.js Configuration', () => {
    it('should generate next.config file', () => {
      const generator = new NextJsGenerator();
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      expect(result.files.some(f => f.path.includes('next.config'))).toBe(true);
      expect(result.nextConfig).toBeDefined();
    });

    it('should include image optimization config', () => {
      const generator = new NextJsGenerator({
        imageOptimization: {
          domains: ['example.com', 'cdn.example.com'],
          formats: ['image/avif', 'image/webp'],
        },
      });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      expect(result.nextConfig).toContain('images');
      expect(result.nextConfig).toContain('example.com');
    });

    it('should use TypeScript for config when enabled', () => {
      const generator = new NextJsGenerator({ typescript: true });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      const config = result.files.find(f => f.path.includes('next.config'));
      expect(config?.path).toContain('.ts');
      expect(config?.content).toContain('NextConfig');
    });
  });

  describe('Dependencies and Scripts', () => {
    it('should include Next.js dependencies', () => {
      const generator = new NextJsGenerator();
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      expect(result.dependencies.some(d => d.name === 'next')).toBe(true);
      expect(result.dependencies.some(d => d.name === 'react')).toBe(true);
      expect(result.dependencies.some(d => d.name === 'react-dom')).toBe(true);
    });

    it('should include TypeScript dependencies when enabled', () => {
      const generator = new NextJsGenerator({ typescript: true });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      expect(result.dependencies.some(d => d.name === 'typescript')).toBe(true);
      expect(result.dependencies.some(d => d.name === '@types/react')).toBe(true);
    });

    it('should include Tailwind dependencies when enabled', () => {
      const generator = new NextJsGenerator({ tailwind: true });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      expect(result.dependencies.some(d => d.name === 'tailwindcss')).toBe(true);
      expect(result.dependencies.some(d => d.name === 'postcss')).toBe(true);
      expect(result.dependencies.some(d => d.name === 'autoprefixer')).toBe(true);
    });

    it('should include standard npm scripts', () => {
      const generator = new NextJsGenerator();
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      expect(result.scripts).toHaveProperty('dev');
      expect(result.scripts).toHaveProperty('build');
      expect(result.scripts).toHaveProperty('start');
      expect(result.scripts).toHaveProperty('lint');
    });
  });

  describe('Component Helpers', () => {
    it('should generate Next Image component', () => {
      const generator = new NextJsGenerator();
      const imageCode = generator.generateImageComponent('/test.jpg', 'Test image', 800, 600);

      expect(imageCode).toContain('import Image from');
      expect(imageCode).toContain('src="/test.jpg"');
      expect(imageCode).toContain('alt="Test image"');
      expect(imageCode).toContain('width={800}');
      expect(imageCode).toContain('height={600}');
    });

    it('should generate Next Link component', () => {
      const generator = new NextJsGenerator();
      const linkCode = generator.generateLinkComponent('/about', 'About Us');

      expect(linkCode).toContain('import Link from');
      expect(linkCode).toContain('href="/about"');
      expect(linkCode).toContain('About Us');
    });
  });

  describe('File Structure', () => {
    it('should generate all required files for App Router', () => {
      const generator = new NextJsGenerator({ router: 'app' });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      const fileTypes = result.files.map(f => f.type);
      expect(fileTypes).toContain('layout');
      expect(fileTypes).toContain('page');
      expect(fileTypes).toContain('config');
    });

    it('should generate all required files for Pages Router', () => {
      const generator = new NextJsGenerator({ router: 'pages' });
      const element = createTestElement();
      const result = generator.generate(element, 'home');

      expect(result.files.length).toBeGreaterThan(3);
      expect(result.files.some(f => f.path.includes('_app'))).toBe(true);
      expect(result.files.some(f => f.path.includes('_document'))).toBe(true);
    });

    it('should capitalize page names', () => {
      const generator = new NextJsGenerator({ router: 'app' });
      const element = createTestElement();
      const result = generator.generate(element, 'about');

      const page = result.files.find(f => f.path.includes('page'));
      expect(page?.content).toContain('About');
    });
  });
});
