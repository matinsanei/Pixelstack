// services/plugin-loader/helpers.ts
import fs from "fs/promises";
import path from "path";
import { PluginManifest } from "../../types/plugin.types.js";
import { logger } from "../../config/logger.js";

export async function findMainComponentFile(
  pluginDir: string,
): Promise<string | null> {
  const possibleFiles = [
    "index.tsx", "index.ts", "index.jsx", "index.js",
    "Component.tsx", "Component.ts", "Component.jsx", "Component.js",
    "main.tsx", "main.ts", "main.jsx", "main.js",
    "plugin.tsx", "plugin.ts", "plugin.jsx", "plugin.js",
  ];

  for (const file of possibleFiles) {
    const fullPath = path.join(pluginDir, file);
    try {
      await fs.access(fullPath);
      return fullPath;
    } catch {
      // فایل وجود ندارد
    }
  }
  return null;
}

export async function readComponentSource(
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
    mainFilePath = await findMainComponentFile(pluginDir);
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