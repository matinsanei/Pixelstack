// services/plugin-loader/validation.ts
import fs from "fs/promises";
import path from "path";
import { findMainComponentFile } from "./helpers.js";

export async function validatePlugin(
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

    const mainFile = await findMainComponentFile(pluginPath);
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