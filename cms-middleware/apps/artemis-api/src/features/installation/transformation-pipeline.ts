// src/features/installation/transformation-pipeline.ts
import * as path from 'path';
import { bundlePluginComponent } from './challenger.service';
import { logger } from '../../config/logger';

export interface TransformOptions {
  componentId: string;
  code: string;          // دیگه استفاده نمی‌شه (اما نگهش می‌داریم برای backwards compatibility)
  entryFile?: string;    // اسم فایل اصلی (مثلاً 'Component.tsx')
  pluginDir: string;     // مسیر پوشهٔ پلاگین (جایی که plugin.json هست)
  externalPackages?: string[]; // نادیده گرفته میشه (توی موتور جدید لازم نیست)
  componentCode: string; 
}

export async function transformComponent(options: TransformOptions): Promise<string> {
  const { componentId, entryFile = 'Component.tsx', pluginDir } = options;
  const fullEntryPath = path.resolve(pluginDir, entryFile);
  logger.info({ fullEntryPath, componentId }, '[Pipeline] Challenger bundling started');

  try {
    const { code } = await bundlePluginComponent(fullEntryPath, pluginDir);
    logger.info({ componentId, codeLength: code.length }, '[Pipeline] Challenger bundling successful');
    return code;
  } catch (err: any) {
    logger.error({ err, componentId }, '[Pipeline] Challenger bundling failed');
    throw new Error(`Bundling failed for ${componentId}: ${err.message}`);
  }
}