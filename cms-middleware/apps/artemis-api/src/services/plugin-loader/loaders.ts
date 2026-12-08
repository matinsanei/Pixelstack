// services/plugin-loader/loaders.ts
import { PluginManifest } from "../../types/plugin.types.js";
import { logger } from "../../config/logger.js";
import { componentVaultService } from "../../features/installation/component-vault.service.js";
import { sidecarManager } from "../../features/backend-sidecar/sidecar-manager.js";
import { pluginRegistry } from "../plugin-registry.service.js";
import { getBundledCode } from "./bundler.js";
import { registerAndMount, safeInvalidateCache } from "./registration.js";
import fs from "fs/promises";
import path from "path";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

export async function loadFromNPM(
  packageName: string,
  version: string | undefined,
  pluginsDir: string,
): Promise<PluginManifest> {
  logger.info({ packageName, version }, "Loading plugin from NPM");

  const packageSpec = version ? `${packageName}@${version}` : packageName;
  const packageDir = path.join(pluginsDir, "npm", packageName.replace("/", "-"));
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
      await getBundledCode(manifest.id, "npm", packageName, pluginsDir);
    } catch (bundleError) {
      logger.warn(
        { bundleError, pluginId: manifest.id },
        "Failed to pre-bundle plugin code",
      );
    }

    await registerAndMount(manifest, "npm", packageName, nodeModulesDir);

    logger.info({ pluginId: manifest.id }, "Plugin loaded from NPM");
    return manifest;
  } catch (error: any) {
    logger.error({ error, packageName }, "Failed to load plugin from NPM");
    throw new Error(`Failed to load plugin from NPM: ${error.message}`);
  }
}

export async function loadFromGitHub(
  repo: string,
  ref: string = "main",
  pluginsDir: string,
): Promise<PluginManifest> {
  logger.info({ repo, ref }, "Loading plugin from GitHub");

  const repoDir = path.join(pluginsDir, "github", repo.replace("/", "-"));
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
      await getBundledCode(manifest.id, "github", repoUrl, pluginsDir);
    } catch (bundleError) {
      logger.warn(
        { bundleError, pluginId: manifest.id },
        "Failed to pre-bundle plugin code",
      );
    }

    await registerAndMount(manifest, "github", repoUrl, repoDir);

    logger.info({ pluginId: manifest.id }, "Plugin loaded from GitHub");
    return manifest;
  } catch (error: any) {
    logger.error({ error, repo }, "Failed to load plugin from GitHub");
    throw new Error(`Failed to load plugin from GitHub: ${error.message}`);
  }
}

export async function loadFromStrapi(
  pluginId: string,
  pluginsDir: string,
): Promise<PluginManifest> {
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
    const pluginDir = path.join(pluginsDir, "strapi", pluginId);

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

    await registerAndMount(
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

export async function loadFromLocal(
  manifestPath: string,
  pluginsDir: string,
): Promise<PluginManifest> {
  logger.info({ manifestPath }, "Loading plugin from local filesystem");

  try {
    const manifestData = await fs.readFile(manifestPath, "utf-8");
    const manifest: PluginManifest = JSON.parse(manifestData);

    const sourceDir = path.dirname(manifestPath);
    const pluginDir = path.join(pluginsDir, "local", manifest.id);

    await fs.mkdir(pluginDir, { recursive: true });
    await execAsync(`cp -r "${sourceDir}"/* "${pluginDir}/"`);

    try {
      await getBundledCode(manifest.id, "local", manifestPath, pluginsDir);
    } catch (bundleError) {
      logger.warn(
        { bundleError, pluginId: manifest.id },
        "Failed to pre-bundle plugin code during local load",
      );
    }

    await registerAndMount(manifest, "local", manifestPath, pluginDir);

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

export async function reloadPlugin(
  pluginId: string,
  pluginsDir: string,
): Promise<PluginManifest> {
  logger.info({ pluginId }, "Reloading plugin");

  const entry = await pluginRegistry.getPlugin(pluginId);
  if (!entry) {
    throw new Error(`Plugin ${pluginId} not found in registry`);
  }

  if (sidecarManager.hasHandler(pluginId)) {
    sidecarManager.unmountBackend(pluginId);
  }

  await componentVaultService.delete(pluginId);
  await safeInvalidateCache(pluginId);

  let manifest: PluginManifest;
  switch (entry.sourceType) {
    case "npm":
      manifest = await loadFromNPM(entry.sourceUrl, undefined, pluginsDir);
      break;

    case "github": {
      const match = entry.sourceUrl.match(/github\.com\/(.+?)(\.git)?$/);
      if (match) {
        manifest = await loadFromGitHub(match[1], "main", pluginsDir);
      } else {
        throw new Error("Invalid GitHub URL");
      }
      break;
    }

    case "strapi": {
      const match = entry.sourceUrl.match(/artemis-plugins\/(.+)/);
      if (match) {
        manifest = await loadFromStrapi(match[1], pluginsDir);
      } else {
        throw new Error("Invalid Strapi URL");
      }
      break;
    }

    case "local":
      manifest = await loadFromLocal(entry.sourceUrl, pluginsDir);
      break;

    default:
      throw new Error(`Unknown source type: ${entry.sourceType}`);
  }

  logger.info({ pluginId }, "Plugin reloaded successfully");
  return manifest;
}