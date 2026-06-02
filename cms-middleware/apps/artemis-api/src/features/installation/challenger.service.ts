// src/features/installation/challenger.service.ts
import * as path from 'path';
import * as fs from 'fs';
import { parseCode } from './challenger-parser';
import { resolveModules } from './challenger-resolver';
import { transformModule } from './challenger-transformer';
import { generateBundle } from './challenger-generator';
import { cssExtractorService } from './css-extractor.service';
import { logger } from '../../config/logger';
import { DependencyManifest } from './manifest.types';
import { externalModuleBuilderService } from './external-module-builder.service';

export interface BundleResult {
  code: string;
  css?: string;
  componentName?: string;
  manifest?: DependencyManifest;
}

/**
 * Walk all resolved modules and collect raw CSS from any .css imports.
 * This enables third‑party libraries (e.g. Swiper) to ship their own
 * stylesheets that are then concatenated into the final plugin CSS.
 */
async function collectExternalCss(
  allModules: Map<string, { absolutePath: string }>,
): Promise<string[]> {
  const cssFiles: string[] = [];

  for (const [, mod] of allModules.entries()) {
    const ext = path.extname(mod.absolutePath).toLowerCase();
    if (ext === '.css') {
      try {
        const rawCss = await fs.promises.readFile(mod.absolutePath, 'utf-8');
        cssFiles.push(rawCss);
        logger.debug(`[Challenger Service] Collected external CSS: ${mod.absolutePath}`);
      } catch (err: any) {
        logger.warn({ err, file: mod.absolutePath }, '[Challenger Service] Failed to read external CSS');
      }
    }
  }
  return cssFiles;
}

export async function bundlePluginComponent(
  entryFile: string,
  pluginDir: string,
  pluginId?: string,      // از manifest میاد
): Promise<BundleResult> {
  // اگر pluginId پاس داده نشد، fallback به نام پوشه
  const resolvedPluginId = pluginId || path.basename(pluginDir);
  logger.info(
    { entryFile, pluginDir, pluginId: resolvedPluginId },
    '[Challenger Service] Starting plugin bundling',
  );

  // 0. Read plugin metadata to configure features
  let useTailwindInline = false;
  try {
    const pkgJsonPath = path.join(pluginDir, 'package.json');
    if (fs.existsSync(pkgJsonPath)) {
      const pkgDict = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf-8'));
      // Feature-gate: only enable inline styles if requested
      useTailwindInline = pkgDict.artemis?.inlineStyles === true;
      logger.debug({ pluginId: resolvedPluginId, useTailwindInline }, '[Challenger Service] Plugin features detected');
    }
  } catch (err) {
    logger.warn({ pluginDir }, '[Challenger Service] Failed to read package.json for feature detection');
  }

  // 1. walk all modules
  let allModules: Map<string, { absolutePath: string; depInfo: any }>;
  try {
    allModules = resolveModules(entryFile, pluginDir);
  } catch (err: any) {
    logger.error({ err }, '[Challenger Service] Dependency resolution failed');
    throw err;
  }

  // 2. collect external CSS (e.g. from Swiper or other third‑party libs)
  const externalCss = await collectExternalCss(allModules);

  // 3. transform each module (JS/TS only – CSS is collected above, not transformed)
  const transformed = new Map<string, { ast: any; id: string }>();
  const transformState: { externalDeps: string[]; useTailwindInline?: boolean } = { 
    externalDeps: [],
    useTailwindInline
  };

  for (const [id, mod] of allModules.entries()) {
    // فقط ماژول‌های JavaScript/TypeScript را ترنسفورم می‌کنیم
    const ext = path.extname(mod.absolutePath).toLowerCase();
    if (ext === '.css') continue;

    try {
      const code = fs.readFileSync(mod.absolutePath, 'utf-8');
      const { ast } = parseCode(code, mod.absolutePath);
      const transformedAst = await transformModule(ast, id, Array.from(allModules.keys()), transformState);
      transformed.set(id, { ast: transformedAst, id });
    } catch (err: any) {
      logger.error(
        { err, moduleId: id, file: mod.absolutePath },
        '[Challenger Service] Transformation failed for module',
      );
      throw err;
    }
  }

  // 4. generate final JS bundle
  let finalCode: string;
  try {
    finalCode = generateBundle(transformed, './main');
  } catch (err: any) {
    logger.error({ err }, '[Challenger Service] Code generation failed');
    throw err;
  }

  // 5. CSS extraction (UnoCSS + external CSS concatenation)
  let css: string | undefined;
  try {
    const result = await cssExtractorService.processBundleWithExternal(
      finalCode,
      resolvedPluginId,
      externalCss,
    );
    css = result.css || undefined;
    if (css) {
      logger.info(
        { pluginId: resolvedPluginId, cssLength: css.length },
        '[Challenger Service] CSS extracted (UnoCSS + external)',
      );
    } else {
      logger.info(
        { pluginId: resolvedPluginId },
        '[Challenger Service] No CSS generated',
      );
    }
  } catch (err: any) {
    logger.warn(
      { err, pluginId: resolvedPluginId },
      '[Challenger Service] CSS extraction failed – plugin will work without custom styles',
    );
  }

  // 6. Build Dependency Manifest
  const manifest: DependencyManifest = {
    pluginId: resolvedPluginId,
    dependencies: {},
    stylesheets: []
  };

  try {
    const pkgJsonPath = path.join(pluginDir, 'package.json');
    if (fs.existsSync(pkgJsonPath)) {
      const pkgDict = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf-8'));
      const allPkgDeps = { ...(pkgDict.dependencies || {}), ...(pkgDict.devDependencies || {}) };
      
      const uniqueDeps = Array.from(new Set(transformState.externalDeps));
      for (const dep of uniqueDeps) {
        // Resolve version info for every dependency (JS or CSS)
        const isScoped = dep.startsWith('@');
        const depParts = dep.split('/');
        const basePkg = isScoped ? `${depParts[0]}/${depParts[1]}` : depParts[0];
        let version = 'latest';

        if (allPkgDeps[basePkg]) {
          version = allPkgDeps[basePkg].replace(/[\^~]/g, '');
        }

        if (dep.endsWith('.css')) {
          // Store CSS with its resolved versioned URL path
          const safePkg = dep.replace(/\//g, '__');
          // For CSS, we usually just need the asset path, but we need to know which package it belongs to
          // We'll store a helper object or a formatted string
          const safeBasePkg = basePkg.replace(/\//g, '__');
          const subPath = dep.replace(basePkg, '').replace(/^\//, '');
          manifest.stylesheets.push(`/api/modules/${safeBasePkg}@${version}/${subPath}`);
        } else {
          manifest.dependencies[dep] = version;

          // 🔥 JIT Build the module for the browser
          try {
            await externalModuleBuilderService.getOrBuildModule(dep, version);
          } catch (mErr) {
            logger.error({ mErr, dep }, '[Challenger Service] Failed to pre-build external module');
          }
        }
      }
    }
  } catch (err: any) {
    logger.warn({ err }, '[Challenger Service] Failed to build dependency manifest');
  }

  logger.info('[Challenger Service] Plugin bundled successfully');
  return { code: finalCode, css, manifest };
}