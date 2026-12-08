// src/features/installation/transformation-pipeline.ts
import * as path from 'path';
import { bundlePluginComponent } from './challenger.service';
import { logger } from '../../config/logger';
import { DependencyManifest } from './manifest.types';

export interface TransformOptions {
  componentId: string;
  code: string;
  entryFile?: string;
  pluginDir: string;
  externalPackages?: string[];
}

export async function transformComponent(
  options: TransformOptions
): Promise<{ code: string; css?: string; manifest?: DependencyManifest }> {
  const { componentId, entryFile = 'Component.tsx', pluginDir } = options;
  const fullEntryPath = path.resolve(pluginDir, entryFile);

  const resolvedBase = path.resolve(pluginDir);
  if (!fullEntryPath.startsWith(resolvedBase + path.sep) && fullEntryPath !== resolvedBase) {
    throw new Error(`Path traversal detected: entryFile resolves outside plugin directory`);
  }

  logger.info({ fullEntryPath, componentId }, '[Pipeline] Challenger bundling started');

  try {
    const result = await bundlePluginComponent(fullEntryPath, pluginDir, componentId);
    logger.info(
      { componentId, codeLength: result.code.length, hasCSS: !!result.css, hasManifest: !!result.manifest },
      '[Pipeline] Challenger bundling successful'
    );
    return { code: result.code, css: result.css, manifest: result.manifest };
  } catch (err: any) {
    logger.error({ err, componentId }, '[Pipeline] Challenger bundling failed');
    throw new Error(`Bundling failed for ${componentId}`);
  }
}