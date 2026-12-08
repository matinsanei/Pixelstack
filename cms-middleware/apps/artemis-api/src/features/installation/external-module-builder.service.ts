import * as path from 'path';
import * as os from 'os';
import fs from 'fs-extra';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';
import * as esbuild from 'esbuild';
import { logger } from '../../config/logger';

const require = createRequire(import.meta.url);

export class ExternalModuleBuilderService {
  private static instance: ExternalModuleBuilderService;
  private readonly modulesDir: string;
  private readonly vaultBase: string;
  private readonly tempInstallDir: string;
  private readonly registryUrl: string;

  private constructor() {
    this.vaultBase = path.resolve(process.cwd(), '.artemis');
    this.modulesDir = path.join(this.vaultBase, 'modules');
    this.tempInstallDir = path.join(os.tmpdir(), 'artemis-builds');
    
    // Configurable Nexus Registry
    this.registryUrl = process.env.NPM_CONFIG_REGISTRY || 
                       process.env.ARTEMIS_NPM_REGISTRY || 
                       'http://172.17.0.1:4873/repository/npm-proxy/';

    fs.ensureDirSync(this.modulesDir);
    fs.ensureDirSync(this.tempInstallDir);
    this.ensureReactBridge();
    
    logger.info({ registry: this.registryUrl }, '[Module Builder] Initialized with registry');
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
    // Validate package name format (npm naming rules)
    if (!/^[a-zA-Z0-9@][a-zA-Z0-9._/-]*$/.test(packageName)) {
      throw new Error(`Invalid package name: ${packageName}`);
    }
    if (!/^\d+\.\d+\.\d+/.test(version) && !/^[a-z]/.test(version)) {
      throw new Error(`Invalid version: ${version}`);
    }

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

      // 0. Fetch the exact version from Nexus into a temporary location
      // This ensures we don't rely on existing local node_modules and use our registry
      const installPath = path.join(this.tempInstallDir, safePkgName, version);
      fs.ensureDirSync(installPath);
      
      if (!fs.existsSync(path.join(installPath, 'node_modules', packageName))) {
        logger.info({ packageName, version, registry: this.registryUrl }, '[Module Builder] Installing package from Nexus');
        execFileSync('npm', ['install', `${packageName}@${version}`, `--registry=${this.registryUrl}`, '--no-save', '--no-package-lock', '--workspaces=false'], {
          cwd: installPath,
          stdio: 'pipe',
          env: { ...process.env, NPM_CONFIG_REGISTRY: this.registryUrl }
        });
      }

      const packageEntry = require.resolve(packageName, { paths: [installPath] });

      // 1. Bundle the JS module
      const reactBridgePath = path.join(this.modulesDir, 'core', 'react-bridge.mjs');
      const reactDomBridgePath = path.join(this.modulesDir, 'core', 'react-dom-bridge.mjs');

      await esbuild.build({
        entryPoints: [packageEntry],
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
        nodePaths: [path.join(installPath, 'node_modules')],
      });

      // 2. 🚀 NEW: Asset Scanning (e.g., Swiper CSS)
      try {
        // Extract base package name for require.resolve (e.g., swiper/css -> swiper)
        const isScoped = packageName.startsWith('@');
        const parts = packageName.split('/');
        const basePkg = isScoped ? `${parts[0]}/${parts[1]}` : parts[0];
        
        const pkgJsonPath = require.resolve(`${basePkg}/package.json`, { paths: [installPath] });
        const packageRoot = path.dirname(pkgJsonPath);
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
