// services/plugin-loader/cache.ts
import { logger } from "../../config/logger.js";
import { pluginRegistry } from "../plugin-registry.service.js";
import { componentVaultService } from "../../features/installation/component-vault.service.js";
import { sidecarManager } from "../../features/backend-sidecar/sidecar-manager.js";
import { exec } from "child_process";
import { promisify } from "util";
import path from "path";

const execAsync = promisify(exec);

export async function clearCache(pluginsDir: string): Promise<void> {
  logger.info("Clearing plugin cache");

  try {
    await execAsync(`rm -rf ${pluginsDir}/*`);
    const vaultDir = path.join(process.cwd(), ".artemis", "components");
    await execAsync(`rm -rf ${vaultDir}/*`).catch(() => {});
    logger.info("Plugin cache cleared");
  } catch (error) {
    logger.error({ error }, "Failed to clear plugin cache");
    throw new Error("Failed to clear plugin cache");
  }
}

export async function getPluginStatus(pluginId: string): Promise<{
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