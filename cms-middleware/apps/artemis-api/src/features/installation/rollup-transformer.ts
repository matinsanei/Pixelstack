// src/features/installation/transformation-pipeline.ts
import * as path from 'path';
import { bundlePluginComponent } from './challenger.service';
import { logger } from '../../config/logger';

export interface TransformOptions {
  componentId: string;
  code: string;       // این دیگه استفاده نمی‌شه، چون مستقیم از فایل می‌خونیم
  entryFile?: string;  // مسیر فایل کامپوننت نسبت به پوشهٔ پلاگین
  pluginDir: string;   // مسیر پوشهٔ اصلی پلاگین (حاوی plugin.json)
}

/**
 * New transformation pipeline using the internal Babel bundler
 */
export async function transformComponent(options: TransformOptions): Promise<string> {
  const { componentId, entryFile = 'Component.tsx', pluginDir } = options;

  const fullEntryPath = path.resolve(pluginDir, entryFile);
  logger.info({ fullEntryPath, componentId }, '[Pipeline] Starting transformation with Challenger');

  try {
    const { code } = await bundlePluginComponent(fullEntryPath, pluginDir);
    logger.info({ componentId, codeLength: code.length }, '[Pipeline] Transformation successful');
    return code;
  } catch (err: any) {
    logger.error({ err, componentId }, '[Pipeline] Transformation failed');
    throw new Error(`Bundling failed for ${componentId}: ${err.message}`);
  }
}