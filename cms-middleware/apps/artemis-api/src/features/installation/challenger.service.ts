// src/features/installation/challenger.service.ts
import * as path from 'path';
import * as fs from 'fs';
import { parseCode } from './challenger-parser';
import { resolveModules } from './challenger-resolver';
import { transformModule } from './challenger-transformer';
import { generateBundle } from './challenger-generator';
import { logger } from '../../config/logger';

export interface BundleResult {
  code: string;
  componentName?: string;
}

export async function bundlePluginComponent(
  entryFile: string,   // مسیر مطلق فایل اصلی کامپوننت
  pluginDir: string
): Promise<BundleResult> {
  logger.info({ entryFile, pluginDir }, '[Challenger Service] Starting plugin bundling');

  // 1. walk all modules
  let allModules;
  try {
    allModules = resolveModules(entryFile, pluginDir);
  } catch (err: any) {
    logger.error({ err }, '[Challenger Service] Dependency resolution failed');
    throw err;
  }

  // 2. transform each module
  const transformed = new Map<string, { ast: any; id: string }>();
  for (const [id, mod] of allModules.entries()) {
    try {
      const code = fs.readFileSync(mod.absolutePath, 'utf-8');
      const { ast } = parseCode(code, mod.absolutePath);
      const transformedAst = transformModule(ast, id, Array.from(allModules.keys()));
      transformed.set(id, { ast: transformedAst, id });
    } catch (err: any) {
      logger.error({ err, moduleId: id, file: mod.absolutePath }, '[Challenger Service] Transformation failed for module');
      throw err;
    }
  }

  // 3. generate final bundle
  let finalCode: string;
  try {
    finalCode = generateBundle(transformed, './main');
  } catch (err: any) {
    logger.error({ err }, '[Challenger Service] Code generation failed');
    throw err;
  }

  logger.info('[Challenger Service] Plugin bundled successfully');
  return { code: finalCode };
}