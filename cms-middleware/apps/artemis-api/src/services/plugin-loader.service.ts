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
 * @version 0.7.0
 */

import { PluginManifest } from '../types/plugin.types.js';
import { logger } from '../config/logger.js';
import { pluginRegistry } from './plugin-registry.service.js';
import fs from 'fs/promises';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export class PluginLoaderService {
  private static instance: PluginLoaderService;
  private pluginsDir: string;

  private constructor() {
    this.pluginsDir = path.join(process.cwd(), '.artemis', 'plugins');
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
    logger.info({ pluginsDir: this.pluginsDir }, 'Plugin loader initialized');
  }

  /**
   * Load plugin from NPM package
   */
  async loadFromNPM(packageName: string, version?: string): Promise<PluginManifest> {
    logger.info({ packageName, version }, 'Loading plugin from NPM');

    const packageSpec = version ? `${packageName}@${version}` : packageName;
    const packageDir = path.join(this.pluginsDir, 'npm', packageName.replace('/', '-'));

    try {
      // Install package
      await execAsync(`npm install ${packageSpec} --prefix ${packageDir} --no-save`);

      // Load manifest
      const manifestPath = path.join(packageDir, 'node_modules', packageName, 'artemis-plugin.json');
      const manifestData = await fs.readFile(manifestPath, 'utf-8');
      const manifest: PluginManifest = JSON.parse(manifestData);

      // Register in registry
      await pluginRegistry.registerPlugin(manifest, 'npm', packageName);

      logger.info({ pluginId: manifest.id }, 'Plugin loaded from NPM');
      return manifest;
    } catch (error: any) {
      logger.error({ error, packageName }, 'Failed to load plugin from NPM');
      throw new Error(`Failed to load plugin from NPM: ${error.message}`);
    }
  }

  /**
   * Load plugin from GitHub repository
   */
  async loadFromGitHub(repo: string, ref: string = 'main'): Promise<PluginManifest> {
    logger.info({ repo, ref }, 'Loading plugin from GitHub');

    const repoDir = path.join(this.pluginsDir, 'github', repo.replace('/', '-'));

    try {
      // Clone or pull repository
      const repoExists = await fs.access(repoDir).then(() => true).catch(() => false);
      
      if (repoExists) {
        await execAsync(`cd ${repoDir} && git pull origin ${ref}`);
      } else {
        await execAsync(`git clone https://github.com/${repo}.git ${repoDir} --branch ${ref} --depth 1`);
      }

      // Load manifest
      const manifestPath = path.join(repoDir, 'artemis-plugin.json');
      const manifestData = await fs.readFile(manifestPath, 'utf-8');
      const manifest: PluginManifest = JSON.parse(manifestData);

      // Install dependencies
      const packageJsonExists = await fs.access(path.join(repoDir, 'package.json')).then(() => true).catch(() => false);
      if (packageJsonExists) {
        await execAsync(`cd ${repoDir} && npm install`);
      }

      // Register in registry
      await pluginRegistry.registerPlugin(manifest, 'github', `https://github.com/${repo}`);

      logger.info({ pluginId: manifest.id }, 'Plugin loaded from GitHub');
      return manifest;
    } catch (error: any) {
      logger.error({ error, repo }, 'Failed to load plugin from GitHub');
      throw new Error(`Failed to load plugin from GitHub: ${error.message}`);
    }
  }

  /**
   * Load plugin from Strapi CMS
   */
  async loadFromStrapi(pluginId: string): Promise<PluginManifest> {
    logger.info({ pluginId }, 'Loading plugin from Strapi');

    const strapiUrl = process.env.STRAPI_URL || 'http://cms.pixelstack.cloud';

    try {
      // Fetch plugin manifest from Strapi
      const response = await fetch(`${strapiUrl}/api/artemis-plugins/${pluginId}?populate=*`);
      
      if (!response.ok) {
        throw new Error(`Strapi API returned ${response.status}`);
      }

      const data = await response.json();
      const manifest: PluginManifest = data.data.attributes.manifest;

      // Download plugin bundle if available
      if (data.data.attributes.bundle?.url) {
        const bundleUrl = data.data.attributes.bundle.url;
        const pluginDir = path.join(this.pluginsDir, 'strapi', pluginId);
        
        await fs.mkdir(pluginDir, { recursive: true });
        
        const bundleResponse = await fetch(bundleUrl);
        const bundleBuffer = await bundleResponse.arrayBuffer();
        
        await fs.writeFile(
          path.join(pluginDir, 'bundle.js'),
          Buffer.from(bundleBuffer)
        );
      }

      // Register in registry
      await pluginRegistry.registerPlugin(manifest, 'strapi', `${strapiUrl}/api/artemis-plugins/${pluginId}`);

      logger.info({ pluginId: manifest.id }, 'Plugin loaded from Strapi');
      return manifest;
    } catch (error: any) {
      logger.error({ error, pluginId }, 'Failed to load plugin from Strapi');
      throw new Error(`Failed to load plugin from Strapi: ${error.message}`);
    }
  }

  /**
   * Load plugin from local file system
   */
  async loadFromLocal(manifestPath: string): Promise<PluginManifest> {
    logger.info({ manifestPath }, 'Loading plugin from local filesystem');

    try {
      const manifestData = await fs.readFile(manifestPath, 'utf-8');
      const manifest: PluginManifest = JSON.parse(manifestData);

      // Copy plugin to plugins directory
      const pluginDir = path.join(this.pluginsDir, 'local', manifest.id);
      await fs.mkdir(pluginDir, { recursive: true });
      
      const sourceDir = path.dirname(manifestPath);
      await execAsync(`cp -r ${sourceDir}/* ${pluginDir}/`);

      // Register in registry
      await pluginRegistry.registerPlugin(manifest, 'local', manifestPath);

      logger.info({ pluginId: manifest.id }, 'Plugin loaded from local filesystem');
      return manifest;
    } catch (error: any) {
      logger.error({ error, manifestPath }, 'Failed to load plugin from local filesystem');
      throw new Error(`Failed to load plugin from local filesystem: ${error.message}`);
    }
  }

  /**
   * Reload plugin (update to latest version)
   */
  async reloadPlugin(pluginId: string): Promise<PluginManifest> {
    logger.info({ pluginId }, 'Reloading plugin');

    const entry = await pluginRegistry.getPlugin(pluginId);
    if (!entry) {
      throw new Error(`Plugin ${pluginId} not found in registry`);
    }

    switch (entry.sourceType) {
      case 'npm':
        return this.loadFromNPM(entry.sourceUrl);
      
      case 'github': {
        const match = entry.sourceUrl.match(/github\.com\/(.+)/);
        if (match) {
          return this.loadFromGitHub(match[1]);
        }
        throw new Error('Invalid GitHub URL');
      }
      
      case 'strapi': {
        const match = entry.sourceUrl.match(/artemis-plugins\/(.+)/);
        if (match) {
          return this.loadFromStrapi(match[1]);
        }
        throw new Error('Invalid Strapi URL');
      }
      
      case 'local':
        return this.loadFromLocal(entry.sourceUrl);
      
      default:
        throw new Error(`Unknown source type: ${entry.sourceType}`);
    }
  }

  /**
   * Get plugin file path
   */
  getPluginPath(pluginId: string, sourceType: string): string {
    return path.join(this.pluginsDir, sourceType, pluginId.replace('/', '-'));
  }

  /**
   * Validate plugin structure
   */
  async validatePlugin(pluginPath: string): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];

    try {
      // Check manifest exists
      const manifestPath = path.join(pluginPath, 'artemis-plugin.json');
      await fs.access(manifestPath);

      // Check package.json exists
      const packageJsonPath = path.join(pluginPath, 'package.json');
      const packageJsonExists = await fs.access(packageJsonPath).then(() => true).catch(() => false);
      
      if (!packageJsonExists) {
        errors.push('package.json not found');
      }

      // Check main export exists
      const mainPath = path.join(pluginPath, 'index.js');
      const mainExists = await fs.access(mainPath).then(() => true).catch(() => false);
      
      if (!mainExists) {
        errors.push('index.js not found');
      }

    } catch (error: any) {
      errors.push(`Validation failed: ${error.message}`);
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Clear plugin cache
   */
  async clearCache(): Promise<void> {
    logger.info('Clearing plugin cache');
    
    try {
      await execAsync(`rm -rf ${this.pluginsDir}/*`);
      logger.info('Plugin cache cleared');
    } catch (error) {
      logger.error({ error }, 'Failed to clear plugin cache');
      throw new Error('Failed to clear plugin cache');
    }
  }
}

export const pluginLoader = PluginLoaderService.getInstance();
