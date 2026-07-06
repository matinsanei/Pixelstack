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

import { PluginManifest } from "../types/plugin.types.js";
import { logger } from "../config/logger.js";
import path from "path";
import fs from "fs/promises";

// ماژول‌های استخراج‌شده
import {
  findMainComponentFile,
  readComponentSource,
} from "./plugin-loader/helpers.js";
import { getBundledCode, getBundledBackendCode } from "./plugin-loader/bundler.js";
import {
  safeInvalidateCache,
  registerAndMount,
} from "./plugin-loader/registration.js";
import {
  loadFromNPM,
  loadFromGitHub,
  loadFromStrapi,
  loadFromLocal,
  reloadPlugin,
} from "./plugin-loader/loaders.js";
import { clearCache, getPluginStatus } from "./plugin-loader/cache.js";
import { validatePlugin } from "./plugin-loader/validation.js";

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

  // تمام متدها به توابع ماژول‌ها ارجاع می‌دهند
  async safeInvalidateCache(pluginId: string): Promise<void> {
    return safeInvalidateCache(pluginId);
  }

  async findMainComponentFile(pluginDir: string): Promise<string | null> {
    return findMainComponentFile(pluginDir);
  }

  async readComponentSource(
    pluginDir: string,
    manifest: PluginManifest,
  ): Promise<string> {
    return readComponentSource(pluginDir, manifest);
  }

  async getBundledCode(
    pluginId: string,
    sourceType: string,
    sourceUrl: string,
  ): Promise<string> {
    return getBundledCode(pluginId, sourceType, sourceUrl, this.pluginsDir);
  }

  async getBundledBackendCode(
    pluginDir: string,
    manifest: PluginManifest,
  ): Promise<string | null> {
    return getBundledBackendCode(pluginDir, manifest);
  }

  async registerAndMount(
    manifest: PluginManifest,
    sourceType: "npm" | "github" | "strapi" | "local",
    sourceUrl: string,
    pluginDir: string,
  ): Promise<PluginManifest> {
    return registerAndMount(manifest, sourceType, sourceUrl, pluginDir);
  }

  async loadFromNPM(
    packageName: string,
    version?: string,
  ): Promise<PluginManifest> {
    return loadFromNPM(packageName, version, this.pluginsDir);
  }

  async loadFromGitHub(
    repo: string,
    ref: string = "main",
  ): Promise<PluginManifest> {
    return loadFromGitHub(repo, ref, this.pluginsDir);
  }

  async loadFromStrapi(pluginId: string): Promise<PluginManifest> {
    return loadFromStrapi(pluginId, this.pluginsDir);
  }

  async loadFromLocal(manifestPath: string): Promise<PluginManifest> {
    return loadFromLocal(manifestPath, this.pluginsDir);
  }

  async reloadPlugin(pluginId: string): Promise<PluginManifest> {
    return reloadPlugin(pluginId, this.pluginsDir);
  }

  getPluginPath(pluginId: string, sourceType: string): string {
    return path.join(this.pluginsDir, sourceType, pluginId.replace("/", "-"));
  }

  async validatePlugin(
    pluginPath: string,
  ): Promise<{ valid: boolean; errors: string[] }> {
    return validatePlugin(pluginPath);
  }

  async clearCache(): Promise<void> {
    return clearCache(this.pluginsDir);
  }

  async getPluginStatus(pluginId: string): Promise<{
    exists: boolean;
    inVault: boolean;
    hasSidecar: boolean;
    sourceType?: string;
    sourceUrl?: string;
  }> {
    return getPluginStatus(pluginId);
  }
}

export const pluginLoader = PluginLoaderService.getInstance();