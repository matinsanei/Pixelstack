// services/plugin-loader/registration.ts
import { PluginManifest } from "../../types/plugin.types.js";
import { logger } from "../../config/logger.js";
import { pluginRegistry } from "../plugin-registry.service.js";
import { sidecarManager } from "../../features/backend-sidecar/sidecar-manager.js";
import { hotWatcherService } from "../hot-watcher/index.js";
import { getBundledBackendCode } from "./bundler.js";

export async function safeInvalidateCache(pluginId: string): Promise<void> {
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

export async function registerAndMount(
  manifest: PluginManifest,
  sourceType: "npm" | "github" | "strapi" | "local",
  sourceUrl: string,
  pluginDir: string,
): Promise<PluginManifest> {
  await pluginRegistry.registerPlugin(manifest, sourceType, sourceUrl);
  await safeInvalidateCache(manifest.id);

  const bundledBackendCode = await getBundledBackendCode(pluginDir, manifest);
  if (bundledBackendCode) {
    const mounted = sidecarManager.mountBackend(manifest.id, bundledBackendCode);
    if (!mounted) {
      logger.warn(
        { pluginId: manifest.id },
        "Backend mount failed - plugin will work without sidecar",
      );
    }
  }

  return manifest;
}