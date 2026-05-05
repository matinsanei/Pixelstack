/**
 * @fileoverview Plugin Loader Service
 * @module services/plugin-loader
 *
 * REMOTE-LOADABLE LOGIC PACKS: Black-Box Plugin Loading
 *
 * This service loads plugins from:
 * - NPM packages
 * - GitHub repositories
 * - Strapi CMS records
 * - Local file system
 *
 * Plugins are treated as BLACK BOXES - we only know their contract.
 *
 * @version 0.9.0 (Phase 3: Sidecar Backend Integration)
 */

import { transformComponent } from "../features/installation/transformation-pipeline.js";
import { componentVaultService } from "../features/installation/component-vault.service.js";
import { sidecarManager } from "../features/backend-sidecar/sidecar-manager.js";
import { PluginManifest } from "../types/plugin.types.js";
import { logger } from "../config/logger.js";
import { pluginRegistry } from "./plugin-registry.service.js";
import { hotWatcherService } from "./hot-watcher/index.js";
import fs from "fs/promises";
import path from "path";
import { exec } from "child_process";
import { promisify } from "util";
import esbuild from "esbuild";

const execAsync = promisify(exec);

export class PluginLoaderService {
  private static instance: PluginLoaderService;
  private pluginsDir: string;

  private constructor() {
    this.pluginsDir = path.join(process.cwd(), ".artemis", "plugins");
    this.init();
  }

  public static getInstance(): PluginLoaderService {
    if (!PluginLoaderService.instance) {
      PluginLoaderService.instance = new PluginLoaderService();
    }
    return PluginLoaderService.instance;
  }

  private async init() {
    await fs.mkdir(this.pluginsDir, { recursive: true });
    logger.info({ pluginsDir: this.pluginsDir }, "Plugin loader initialized");
  }

  /**
   * Safely invalidate plugin cache in hot-watcher
   */
  private async safeInvalidateCache(pluginId: string): Promise<void> {
    try {
      if (
        hotWatcherService &&
        typeof hotWatcherService.invalidate === "function"
      ) {
        await hotWatcherService.invalidate(pluginId);
        logger.debug({ pluginId }, "Plugin cache invalidated successfully");
      } else {
        logger.warn(
          { pluginId },
          "hotWatcherService.invalidate not available, skipping cache invalidation",
        );
      }
    } catch (err) {
      logger.warn(
        { pluginId, err },
        "Failed to invalidate plugin cache (non-critical)",
      );
    }
  }

  /**
   * Get the main component file path from a plugin directory
   */
  private async findMainComponentFile(
    pluginDir: string,
  ): Promise<string | null> {
    const possibleFiles = [
      "index.tsx",
      "index.ts",
      "index.jsx",
      "index.js",
      "Component.tsx",
      "Component.ts",
      "Component.jsx",
      "Component.js",
      "main.tsx",
      "main.ts",
      "main.jsx",
      "main.js",
      "plugin.tsx",
      "plugin.ts",
      "plugin.jsx",
      "plugin.js",
    ];

    for (const file of possibleFiles) {
      const fullPath = path.join(pluginDir, file);
      try {
        await fs.access(fullPath);
        return fullPath;
      } catch {
        // File doesn't exist, continue
      }
    }
    return null;
  }

  /**
   * Read and return the raw source code of a plugin's main component
   */
  private async readComponentSource(
    pluginDir: string,
    manifest: PluginManifest,
  ): Promise<string> {
    let mainFilePath: string | null = null;

    if ((manifest as any).mainFile) {
      const customPath = path.join(pluginDir, (manifest as any).mainFile);
      try {
        await fs.access(customPath);
        mainFilePath = customPath;
      } catch {
        logger.warn(
          { customPath },
          "Custom mainFile not found, falling back to automatic detection",
        );
      }
    }

    if (!mainFilePath) {
      mainFilePath = await this.findMainComponentFile(pluginDir);
    }

    if (!mainFilePath) {
      throw new Error(
        `No main component file found in ${pluginDir}. Supported files: index.tsx, Component.tsx, etc.`,
      );
    }

    const sourceCode = await fs.readFile(mainFilePath, "utf-8");
    logger.debug(
      { mainFilePath, size: sourceCode.length },
      "Component source code read",
    );

    return sourceCode;
  }

  /**
   * Get bundled code for a plugin (transpile and bundle for frontend delivery)
   */
  async getBundledCode(
    pluginId: string,
    sourceType: string,
    sourceUrl: string,
  ): Promise<string> {
    logger.info(
      { pluginId, sourceType, sourceUrl },
      "Getting bundled code for plugin",
    );

    const existingCode = await componentVaultService.retrieve(pluginId);
    if (existingCode) {
      logger.debug({ pluginId }, "Using cached bundled code from vault");
      return existingCode;
    }

    let rawCode: string;
    let pluginDir: string;

    try {
      switch (sourceType) {
        case "local": {
          pluginDir = path.dirname(sourceUrl);
          const manifestData = await fs.readFile(sourceUrl, "utf-8");
          const manifest: PluginManifest = JSON.parse(manifestData);
          rawCode = await this.readComponentSource(pluginDir, manifest);
          break;
        }

        case "npm": {
          const packageName = sourceUrl;
          const packageDir = path.join(
            this.pluginsDir,
            "npm",
            packageName.replace("/", "-"),
          );
          const nodeModulesDir = path.join(
            packageDir,
            "node_modules",
            packageName,
          );
          const manifestPath = path.join(nodeModulesDir, "artemis-plugin.json");
          const manifestData = await fs.readFile(manifestPath, "utf-8");
          const manifest: PluginManifest = JSON.parse(manifestData);
          rawCode = await this.readComponentSource(nodeModulesDir, manifest);
          break;
        }

        case "github": {
          const repoName = sourceUrl
            .replace("https://github.com/", "")
            .replace(".git", "");
          const repoDir = path.join(
            this.pluginsDir,
            "github",
            repoName.replace("/", "-"),
          );
          const manifestPath = path.join(repoDir, "artemis-plugin.json");
          const manifestData = await fs.readFile(manifestPath, "utf-8");
          const manifest: PluginManifest = JSON.parse(manifestData);
          rawCode = await this.readComponentSource(repoDir, manifest);
          break;
        }

        case "strapi": {
          const strapiPluginDir = path.join(
            this.pluginsDir,
            "strapi",
            pluginId,
          );
          const bundlePath = path.join(strapiPluginDir, "bundle.js");
          try {
            const bundleExists = await fs
              .access(bundlePath)
              .then(() => true)
              .catch(() => false);
            if (bundleExists) {
              const bundleCode = await fs.readFile(bundlePath, "utf-8");
              await componentVaultService.store(pluginId, bundleCode);
              return bundleCode;
            }
          } catch {
            // No bundle yet
          }
          throw new Error("Strapi plugin requires pre-bundled code");
        }

        default:
          throw new Error(`Unsupported source type: ${sourceType}`);
      }

      const mainFilePath = await this.findMainComponentFile(pluginDir);
      const entryFileName = mainFilePath ? path.basename(mainFilePath) : 'Component.tsx';

      const bundledCode = await transformComponent({
        componentId: pluginId,
        code: rawCode,
        pluginDir,
        componentCode: rawCode,
        entryFile: entryFileName,
        externalPackages: [],
      });

      await componentVaultService.store(pluginId, bundledCode);
      logger.info(
        { pluginId, codeLength: bundledCode.length },
        "Component bundled and stored in vault",
      );

      return bundledCode;
    } catch (error: any) {
      logger.error(
        { error, pluginId, sourceType },
        "Failed to get bundled code for plugin",
      );
      throw new Error(`Failed to bundle plugin ${pluginId}: ${error.message}`);
    }
  }

/**
 * Get bundled backend code for sidecar (transpile and bundle, including Hono)
 */
async getBundledBackendCode(
  pluginDir: string,
  manifest: PluginManifest,
): Promise<string | null> {
  if (!manifest.backend?.enabled) {
    return null;
  }

  const entrypoint = manifest.backend.entrypoint || "server/index.ts";
  const backendPath = path.join(pluginDir, entrypoint);

  try {
    const rawCode = await fs.readFile(backendPath, "utf-8");

    // Bundle with esbuild در فرمت CommonJS
    const result = await esbuild.build({
      stdin: {
        contents: rawCode,
        resolveDir: pluginDir,
        sourcefile: "backend.ts",
      },
      bundle: true,
      format: "cjs",        // CommonJS format
      platform: "node",
      target: "node18",
      write: false,
      minify: false,
    });

    let bundledCode = result.outputFiles?.[0]?.text || "";
    if (!bundledCode) throw new Error("esbuild produced no output");

    // کد نهایی: یک تابع که module.exports را اجرا کرده و مقدار را برمی‌گرداند
    const wrappedCode = `
      const module = { exports: {} };
      const exports = module.exports;
      ${bundledCode}
      return module.exports.default || module.exports;
    `;

    logger.debug(
      { pluginId: manifest.id, codeLength: wrappedCode.length },
      "Backend bundled (CJS)",
    );
    return wrappedCode;
  } catch (error: any) {
    logger.error(
      { error, pluginId: manifest.id, backendPath },
      "Failed to bundle backend code",
    );
    return null;
  }
}

  /**
   * Register plugin and mount its backend if enabled
   */
  private async registerAndMount(
    manifest: PluginManifest,
    sourceType: "npm" | "github" | "strapi" | "local",
    sourceUrl: string,
    pluginDir: string,
  ): Promise<PluginManifest> {
    // Register in registry
    await pluginRegistry.registerPlugin(manifest, sourceType, sourceUrl);

    // Invalidate cache
    await this.safeInvalidateCache(manifest.id);

    // Mount backend sidecar if enabled (using BUNDLED code, not raw)
    const bundledBackendCode = await this.getBundledBackendCode(
      pluginDir,
      manifest,
    );
    if (bundledBackendCode) {
      const mounted = sidecarManager.mountBackend(
        manifest.id,
        bundledBackendCode,
      );
      if (!mounted) {
        logger.warn(
          { pluginId: manifest.id },
          "Backend mount failed - plugin will work without sidecar",
        );
      }
    }

    return manifest;
  }

  /**
   * Load plugin from NPM package
   */
  async loadFromNPM(
    packageName: string,
    version?: string,
  ): Promise<PluginManifest> {
    logger.info({ packageName, version }, "Loading plugin from NPM");

    const packageSpec = version ? `${packageName}@${version}` : packageName;
    const packageDir = path.join(
      this.pluginsDir,
      "npm",
      packageName.replace("/", "-"),
    );
    const nodeModulesDir = path.join(packageDir, "node_modules", packageName);

    try {
      await fs.mkdir(packageDir, { recursive: true });
      await execAsync(
        `npm install ${packageSpec} --prefix ${packageDir} --no-save --silent`,
      );

      const manifestPath = path.join(nodeModulesDir, "artemis-plugin.json");
      const manifestData = await fs.readFile(manifestPath, "utf-8");
      const manifest: PluginManifest = JSON.parse(manifestData);

      try {
        await this.getBundledCode(manifest.id, "npm", packageName);
      } catch (bundleError) {
        logger.warn(
          { bundleError, pluginId: manifest.id },
          "Failed to pre-bundle plugin code",
        );
      }

      await this.registerAndMount(manifest, "npm", packageName, nodeModulesDir);

      logger.info({ pluginId: manifest.id }, "Plugin loaded from NPM");
      return manifest;
    } catch (error: any) {
      logger.error({ error, packageName }, "Failed to load plugin from NPM");
      throw new Error(`Failed to load plugin from NPM: ${error.message}`);
    }
  }

  /**
   * Load plugin from GitHub repository
   */
  async loadFromGitHub(
    repo: string,
    ref: string = "main",
  ): Promise<PluginManifest> {
    logger.info({ repo, ref }, "Loading plugin from GitHub");

    const repoDir = path.join(
      this.pluginsDir,
      "github",
      repo.replace("/", "-"),
    );
    const repoUrl = `https://github.com/${repo}.git`;

    try {
      const repoExists = await fs
        .access(repoDir)
        .then(() => true)
        .catch(() => false);

      if (repoExists) {
        await execAsync(`cd ${repoDir} && git pull origin ${ref}`);
      } else {
        await execAsync(
          `git clone --depth 1 --branch ${ref} ${repoUrl} ${repoDir}`,
        );
      }

      const manifestPath = path.join(repoDir, "artemis-plugin.json");
      const manifestData = await fs.readFile(manifestPath, "utf-8");
      const manifest: PluginManifest = JSON.parse(manifestData);

      const packageJsonExists = await fs
        .access(path.join(repoDir, "package.json"))
        .then(() => true)
        .catch(() => false);
      if (packageJsonExists) {
        await execAsync(`cd ${repoDir} && npm install --silent`);
      }

      try {
        await this.getBundledCode(manifest.id, "github", repoUrl);
      } catch (bundleError) {
        logger.warn(
          { bundleError, pluginId: manifest.id },
          "Failed to pre-bundle plugin code",
        );
      }

      await this.registerAndMount(manifest, "github", repoUrl, repoDir);

      logger.info({ pluginId: manifest.id }, "Plugin loaded from GitHub");
      return manifest;
    } catch (error: any) {
      logger.error({ error, repo }, "Failed to load plugin from GitHub");
      throw new Error(`Failed to load plugin from GitHub: ${error.message}`);
    }
  }

  /**
   * Load plugin from Strapi CMS
   */
  async loadFromStrapi(pluginId: string): Promise<PluginManifest> {
    logger.info({ pluginId }, "Loading plugin from Strapi");

    const strapiUrl = process.env.STRAPI_URL || "http://cms.pixelstack.cloud";

    try {
      const response = await fetch(
        `${strapiUrl}/api/artemis-plugins/${pluginId}?populate=*`,
      );

      if (!response.ok) {
        throw new Error(`Strapi API returned ${response.status}`);
      }

      const data = await response.json();
      const manifest: PluginManifest = data.data.attributes.manifest;
      const pluginDir = path.join(this.pluginsDir, "strapi", pluginId);

      await fs.mkdir(pluginDir, { recursive: true });

      if (data.data.attributes.bundle?.url) {
        const bundleUrl = data.data.attributes.bundle.url;
        const bundleResponse = await fetch(bundleUrl);
        const bundleBuffer = await bundleResponse.arrayBuffer();
        const bundleCode = Buffer.from(bundleBuffer).toString("utf-8");

        await fs.writeFile(
          path.join(pluginDir, "bundle.js"),
          Buffer.from(bundleBuffer),
        );
        await componentVaultService.store(manifest.id, bundleCode);
        logger.info(
          { pluginId: manifest.id },
          "Strapi plugin bundle stored in vault",
        );
      } else {
        logger.warn({ pluginId }, "No bundle found in Strapi plugin");
      }

      await this.registerAndMount(
        manifest,
        "strapi",
        `${strapiUrl}/api/artemis-plugins/${pluginId}`,
        pluginDir,
      );

      logger.info({ pluginId: manifest.id }, "Plugin loaded from Strapi");
      return manifest;
    } catch (error: any) {
      logger.error({ error, pluginId }, "Failed to load plugin from Strapi");
      throw new Error(`Failed to load plugin from Strapi: ${error.message}`);
    }
  }

  /**
   * Load plugin from local file system
   */
  async loadFromLocal(manifestPath: string): Promise<PluginManifest> {
    logger.info({ manifestPath }, "Loading plugin from local filesystem");

    try {
      const manifestData = await fs.readFile(manifestPath, "utf-8");
      const manifest: PluginManifest = JSON.parse(manifestData);

      const sourceDir = path.dirname(manifestPath);
      const pluginDir = path.join(this.pluginsDir, "local", manifest.id);

      await fs.mkdir(pluginDir, { recursive: true });
      await execAsync(`cp -r "${sourceDir}"/* "${pluginDir}/"`);

      try {
        await this.getBundledCode(manifest.id, "local", manifestPath);
      } catch (bundleError) {
        logger.warn(
          { bundleError, pluginId: manifest.id },
          "Failed to pre-bundle plugin code during local load",
        );
      }

      await this.registerAndMount(manifest, "local", manifestPath, pluginDir);

      logger.info(
        { pluginId: manifest.id },
        "Plugin loaded from local filesystem",
      );
      return manifest;
    } catch (error: any) {
      logger.error(
        { error, manifestPath },
        "Failed to load plugin from local filesystem",
      );
      throw new Error(
        `Failed to load plugin from local filesystem: ${error.message}`,
      );
    }
  }

  /**
   * Reload plugin (update to latest version)
   */
  async reloadPlugin(pluginId: string): Promise<PluginManifest> {
    logger.info({ pluginId }, "Reloading plugin");

    const entry = await pluginRegistry.getPlugin(pluginId);
    if (!entry) {
      throw new Error(`Plugin ${pluginId} not found in registry`);
    }

    if (sidecarManager.hasHandler(pluginId)) {
      sidecarManager.unmountBackend(pluginId);
    }

    await componentVaultService.delete(pluginId);
    await this.safeInvalidateCache(pluginId);

    let manifest: PluginManifest;
    switch (entry.sourceType) {
      case "npm":
        manifest = await this.loadFromNPM(entry.sourceUrl);
        break;

      case "github": {
        const match = entry.sourceUrl.match(/github\.com\/(.+?)(\.git)?$/);
        if (match) {
          manifest = await this.loadFromGitHub(match[1]);
        } else {
          throw new Error("Invalid GitHub URL");
        }
        break;
      }

      case "strapi": {
        const match = entry.sourceUrl.match(/artemis-plugins\/(.+)/);
        if (match) {
          manifest = await this.loadFromStrapi(match[1]);
        } else {
          throw new Error("Invalid Strapi URL");
        }
        break;
      }

      case "local":
        manifest = await this.loadFromLocal(entry.sourceUrl);
        break;

      default:
        throw new Error(`Unknown source type: ${entry.sourceType}`);
    }

    logger.info({ pluginId }, "Plugin reloaded successfully");
    return manifest;
  }

  /**
   * Get plugin file path
   */
  getPluginPath(pluginId: string, sourceType: string): string {
    return path.join(this.pluginsDir, sourceType, pluginId.replace("/", "-"));
  }





  
  /**
   * Validate plugin structure
   */
  async validatePlugin(
    pluginPath: string,
  ): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];

    try {
      const manifestPath = path.join(pluginPath, "artemis-plugin.json");
      await fs.access(manifestPath);

      const packageJsonPath = path.join(pluginPath, "package.json");
      const packageJsonExists = await fs
        .access(packageJsonPath)
        .then(() => true)
        .catch(() => false);

      if (!packageJsonExists) {
        errors.push("package.json not found (recommended)");
      }

      const mainFile = await this.findMainComponentFile(pluginPath);
      if (!mainFile) {
        errors.push(
          "No main component file found (index.tsx, Component.tsx, etc.)",
        );
      }
    } catch (error: any) {
      errors.push(`Validation failed: ${error.message}`);
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Clear plugin cache (including vault)
   */
  async clearCache(): Promise<void> {
    logger.info("Clearing plugin cache");

    try {
      await execAsync(`rm -rf ${this.pluginsDir}/*`);
      const vaultDir = path.join(process.cwd(), ".artemis", "components");
      await execAsync(`rm -rf ${vaultDir}/*`).catch(() => {});
      logger.info("Plugin cache cleared");
    } catch (error) {
      logger.error({ error }, "Failed to clear plugin cache");
      throw new Error("Failed to clear plugin cache");
    }
  }

  /**
   * Get plugin status including vault and sidecar info
   */
  async getPluginStatus(pluginId: string): Promise<{
    exists: boolean;
    inVault: boolean;
    hasSidecar: boolean;
    sourceType?: string;
    sourceUrl?: string;
  }> {
    const entry = await pluginRegistry.getPlugin(pluginId);
    if (!entry) {
      return { exists: false, inVault: false, hasSidecar: false };
    }

    const inVault = await componentVaultService.exists(pluginId);
    const hasSidecar = sidecarManager.hasHandler(pluginId);

    return {
      exists: true,
      inVault,
      hasSidecar,
      sourceType: entry.sourceType,
      sourceUrl: entry.sourceUrl,
    };
  }
}

export const pluginLoader = PluginLoaderService.getInstance();
