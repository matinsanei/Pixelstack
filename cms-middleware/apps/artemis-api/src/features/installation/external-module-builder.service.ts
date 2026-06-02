import * as path from 'path';
import * as fs from 'fs-extra';
import * as esbuild from 'esbuild';
import { logger } from '../../config/logger';

export class ExternalModuleBuilderService {
  private static instance: ExternalModuleBuilderService;
  private readonly modulesDir: string;
  private readonly vaultBase: string;

  private constructor() {
    this.vaultBase = path.resolve(process.cwd(), '.artemis');
    this.modulesDir = path.join(this.vaultBase, 'modules');
    fs.ensureDirSync(this.modulesDir);
    this.ensureReactBridge();
  }

  public static getInstance(): ExternalModuleBuilderService {
    if (!ExternalModuleBuilderService.instance) {
      ExternalModuleBuilderService.instance = new ExternalModuleBuilderService();
    }
    return ExternalModuleBuilderService.instance;
  }

  /**
   * Ensures the React bridge module exists.
   * This module re-exports the host's React instance.
   */
  private ensureReactBridge() {
    const bridgePath = path.join(this.modulesDir, 'core', 'react-bridge.mjs');
    const domBridgePath = path.join(this.modulesDir, 'core', 'react-dom-bridge.mjs');
    fs.ensureDirSync(path.dirname(bridgePath));

    if (!fs.existsSync(bridgePath)) {
      const content = `// Artemis React Bridge
// This module links third-party packages to the host's React instance.
const React = window.__ARTEMIS_REACT__;
if (!React) {
  console.warn('[Artemis] React Bridge: window.__ARTEMIS_REACT__ not found. Ensure host is configured correctly.');
}
export default React;
export const {
  useCallback,
  useContext,
  useDebugValue,
  useDeferredValue,
  useEffect,
  useId,
  useImperativeHandle,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  version,
  Children,
  Component,
  Fragment,
  Profiler,
  PureComponent,
  StrictMode,
  Suspense,
  cloneElement,
  createContext,
  createElement,
  createFactory,
  createRef,
  forwardRef,
  isValidElement,
  lazy,
  memo,
  startTransition,
  unstable_act,
} = React || {};
`;
      fs.writeFileSync(bridgePath, content);
      
      // Also bridge react-dom to the same or a specific one
      const domContent = `
const React = window.__ARTEMIS_REACT__;
export const render = (...args) => console.warn('React DOM render called inside plugin - ignored in Artemis');
export default { render };
`;
      fs.writeFileSync(domBridgePath, domContent);
      
      logger.info({ bridgePath }, '[Module Builder] React bridges created');
    }
  }

  /**
   * Bundles an NPM package into an ESM module.
   * Redirects 'react' and 'react-dom' to our internal bridges.
   */
  public async getOrBuildModule(packageName: string, version: string): Promise<string> {
    // Escape slashes for folder names (e.g., @scope/pkg -> @scope__pkg)
    const safePkgName = packageName.replace(/\//g, '__');
    const moduleNameWithVersion = `${safePkgName}@${version}`;
    const outputDir = path.join(this.modulesDir, moduleNameWithVersion);
    const outputFile = path.join(outputDir, 'index.mjs');
    const relativeUrl = `/api/modules/${moduleNameWithVersion}/index.mjs`;

    if (fs.existsSync(outputFile)) {
      logger.debug({ packageName, version }, '[Module Builder] Module already exists in cache');
      return relativeUrl;
    }

    logger.info({ packageName, version }, '[Module Builder] Building external module');

    try {
      fs.ensureDirSync(outputDir);

      // 1. Bundle the JS module
      const reactBridgePath = path.join(this.modulesDir, 'core', 'react-bridge.mjs');
      const reactDomBridgePath = path.join(this.modulesDir, 'core', 'react-dom-bridge.mjs');

      await esbuild.build({
        entryPoints: [packageName],
        bundle: true,
        format: 'esm',
        minify: true,
        outfile: outputFile,
        platform: 'browser',
        target: 'es2022',
        alias: {
          'react': reactBridgePath,
          'react-dom': reactDomBridgePath,
        },
        external: ['/api/modules/core/*'],
      });

      // 2. 🚀 NEW: Asset Scanning (e.g., Swiper CSS)
      try {
        // Extract base package name for require.resolve (e.g., swiper/css -> swiper)
        const isScoped = packageName.startsWith('@');
        const parts = packageName.split('/');
        const basePkg = isScoped ? `${parts[0]}/${parts[1]}` : parts[0];
        
        const packageRoot = path.dirname(require.resolve(`${basePkg}/package.json`));
        const assetsToCopy = ['css', 'scss', 'less', 'png', 'jpg', 'svg', 'woff', 'woff2'];
        
        for (const ext of assetsToCopy) {
          const pattern = path.join(packageRoot, `**/*.${ext}`);
          // Simplified: just check common locations or use a glob if available
          // For now, we'll try to resolve the specific paths requested in manifest later 
          // or copy the whole lib/dist folders if they exist
          const commonDirs = ['dist', 'lib', 'css', 'style'];
          for (const dir of commonDirs) {
            const fullDir = path.join(packageRoot, dir);
            if (fs.existsSync(fullDir)) {
               fs.copySync(fullDir, path.join(outputDir, dir), { overwrite: false });
            }
          }
          // Special case for root-level CSS (like swiper/swiper-bundle.css)
          const rootFiles = fs.readdirSync(packageRoot);
          for (const file of rootFiles) {
            if (file.endsWith('.css')) {
               fs.copyFileSync(path.join(packageRoot, file), path.join(outputDir, file));
            }
          }
        }
      } catch (assetErr) {
        logger.debug({ assetErr, packageName }, '[Module Builder] Asset scanning skipped or failed');
      }

      logger.info({ packageName, version, path: outputFile }, '[Module Builder] Module bundled successfully');
      return relativeUrl;
    } catch (err: any) {
      logger.error({ err, packageName, version }, '[Module Builder] Failed to bundle module');
      throw new Error(`Failed to bundle module ${packageName}@${version}: ${err.message}`);
    }
  }
}

export const externalModuleBuilderService = ExternalModuleBuilderService.getInstance();
