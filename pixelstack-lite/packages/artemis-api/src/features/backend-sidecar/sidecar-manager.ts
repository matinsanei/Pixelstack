import { Hono } from "hono";
import { logger } from "../../config/logger.js";
import path from "path";

export class SidecarManager {
  private handlers = new Map<string, Hono>();

  /**
   * Mount a plugin's backend handler
   * @param pluginId - Unique plugin identifier
   * @param handlerCode - JavaScript code that evaluates to a function: () => HonoApp
   * @returns boolean indicating success
   */
  mountBackend(pluginId: string, handlerCode: string): boolean {
    try {
      const factory = new Function(handlerCode);
      const app = factory();

      if (!app || typeof app.fetch !== "function") {
        throw new Error("Invalid handler: expected Hono app with fetch method");
      }

      this.handlers.set(pluginId, app);
      logger.info({ pluginId }, "✅ Sidecar mounted successfully");
      return true;
    } catch (error: any) {
      logger.error(
        {
          pluginId,
          errorMessage: error?.message || String(error),
          errorStack: error?.stack,
          codeSnippet: handlerCode?.substring(0, 300),
        },
        "❌ Failed to mount sidecar",
      );
      return false;
    }
  }

  /**
   * Unmount a plugin's backend handler
   */
  unmountBackend(pluginId: string): void {
    if (this.handlers.delete(pluginId)) {
      logger.info({ pluginId }, "🗑️ Sidecar unmounted");
    }
  }

  /**
   * Get handler for a plugin
   */
  getHandler(pluginId: string): Hono | undefined {
    const handler = this.handlers.get(pluginId);
    logger.debug({ pluginId, exists: !!handler }, "getHandler called");
    return handler;
  }

  /**
   * Check if plugin has active sidecar
   */
  hasHandler(pluginId: string): boolean {
    return this.handlers.has(pluginId);
  }

  /**
   * Get all mounted plugin IDs
   */
  listMounted(): string[] {
    return Array.from(this.handlers.keys());
  }

  /**
   * Restore all sidecars from registry on server startup
   * این متد باید پس از آماده شدن رجیستری (و hot-watcher) صدا زده شود
   */
  async restoreAllSidecars(
    pluginRegistry: any,
    pluginLoader: any
  ): Promise<number> {
    let restoredCount = 0;

    try {
      const plugins = await pluginRegistry.listPlugins();
      
      for (const plugin of plugins) {
        if (!plugin.manifest.backend?.enabled) continue;

        // مسیر دایرکتوری پلاگین را از sourceUrl حدس بزنید
        let pluginDir: string;
        if (plugin.sourceType === "local") {
          // sourceUrl مانند "plugins/hello-backend/plugin.json"
          pluginDir = path.dirname(plugin.sourceUrl);
        } else if (plugin.sourceType === "npm") {
          pluginDir = path.join(
            process.cwd(),
            ".artemis",
            "plugins",
            "npm",
            plugin.manifest.name
          );
        } else if (plugin.sourceType === "github") {
          pluginDir = path.join(
            process.cwd(),
            ".artemis",
            "plugins",
            "github",
            plugin.manifest.name
          );
        } else {
          continue;
        }

        const bundledCode = await pluginLoader.getBundledBackendCode?.(
          pluginDir,
          plugin.manifest
        );
        
        if (bundledCode) {
          const mounted = this.mountBackend(plugin.manifest.id, bundledCode);
          if (mounted) restoredCount++;
        }
      }

      logger.info(
        { restoredCount, totalPlugins: plugins.length },
        "🔄 Sidecars restored on startup"
      );
      return restoredCount;
    } catch (error: any) {
      logger.error({ error }, "❌ Failed to restore sidecars on startup");
      return restoredCount;
    }
  }
}

export const sidecarManager = new SidecarManager();