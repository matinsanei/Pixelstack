// services/plugin-loader/bundler.ts
import { transformComponent } from "../../features/installation/transformation-pipeline.js";
import { componentVaultService } from "../../features/installation/component-vault.service.js";
import { PluginManifest } from "../../types/plugin.types.js";
import { logger } from "../../config/logger.js";
import fs from "fs/promises";

import path from "path";
import esbuild from "esbuild";
import { findMainComponentFile, readComponentSource } from "./helpers.js";

export async function getBundledCode(
  pluginId: string,
  sourceType: string,
  sourceUrl: string,
  pluginsDir: string,
): Promise<string> {
  logger.info(
    { pluginId, sourceType, sourceUrl },
    "Getting bundled code for plugin",
  );

  const existingCode = await componentVaultService.retrieve(pluginId);
  if (existingCode) {
    logger.debug({ pluginId }, "Using cached bundled code from vault");
    return existingCode.code;
  }

  let rawCode: string;
  let pluginDir: string = "";

  try {
    switch (sourceType) {
      case "local": {
        pluginDir = path.dirname(sourceUrl);
        const manifestData = await fs.readFile(sourceUrl, "utf-8");
        const manifest: PluginManifest = JSON.parse(manifestData);
        rawCode = await readComponentSource(pluginDir, manifest);
        break;
      }

      case "npm": {
        const packageName = sourceUrl;
        const packageDir = path.join(
          pluginsDir,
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
        rawCode = await readComponentSource(nodeModulesDir, manifest);
        break;
      }

      case "github": {
        const repoName = sourceUrl
          .replace("https://github.com/", "")
          .replace(".git", "");
        const repoDir = path.join(
          pluginsDir,
          "github",
          repoName.replace("/", "-"),
        );
        const manifestPath = path.join(repoDir, "artemis-plugin.json");
        const manifestData = await fs.readFile(manifestPath, "utf-8");
        const manifest: PluginManifest = JSON.parse(manifestData);
        rawCode = await readComponentSource(repoDir, manifest);
        break;
      }

      case "strapi": {
        const strapiPluginDir = path.join(
          pluginsDir,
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
          // باندلی وجود ندارد
        }
        throw new Error("Strapi plugin requires pre-bundled code");
      }

      default:
        throw new Error(`Unsupported source type: ${sourceType}`);
    }

    const mainFilePath = await findMainComponentFile(pluginDir);
    const entryFileName = mainFilePath ? path.basename(mainFilePath) : 'Component.tsx';

    const transformResult = await transformComponent({
      componentId: pluginId,
      code: rawCode,
      pluginDir,
      entryFile: entryFileName,
      externalPackages: [],
    });

    const bundledCode = typeof transformResult === 'string'
      ? transformResult
      : (transformResult as any).code;
    const css = typeof transformResult === 'object'
      ? (transformResult as any).css
      : undefined;
    const manifest = typeof transformResult === 'object'
      ? (transformResult as any).manifest
      : undefined;

    await componentVaultService.store(pluginId, bundledCode, css, manifest);
    logger.info(
      { pluginId, codeLength: bundledCode.length, hasCSS: !!css, hasManifest: !!manifest },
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

export async function getBundledBackendCode(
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

    const result = await esbuild.build({
      stdin: {
        contents: rawCode,
        resolveDir: pluginDir,
        sourcefile: "backend.ts",
      },
      bundle: true,
      format: "cjs",
      platform: "node",
      target: "node18",
      write: false,
      minify: false,
    });

    let bundledCode = result.outputFiles?.[0]?.text || "";
    if (!bundledCode) throw new Error("esbuild produced no output");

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
