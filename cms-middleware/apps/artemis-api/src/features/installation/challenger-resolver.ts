// src/features/installation/challenger-resolver.ts
import * as fs from 'fs';
import * as path from 'path';
import { parseCode, DependencyInfo } from './challenger-parser';
import { logger } from '../../config/logger';

export interface ResolvedModule {
  id: string;
  absolutePath: string;
  depInfo: DependencyInfo;
}

export function resolveModules(
  entryAbsolutePath: string,
  baseDir: string,
  visited = new Set<string>()
): Map<string, ResolvedModule> {
  const modules = new Map<string, ResolvedModule>();

  function isPathSafe(resolvedPath: string, baseDir: string): boolean {
    const resolvedBase = path.resolve(baseDir);
    const resolved = path.resolve(resolvedPath);
    return resolved.startsWith(resolvedBase + path.sep) || resolved === resolvedBase;
  }

  function resolveFile(importPath: string, fromFile: string): string {
    const dir = path.dirname(fromFile);
    const extensions = ['.tsx', '.ts', '.jsx', '.js'];

    // Block absolute paths and parent traversal outside baseDir
    if (path.isAbsolute(importPath) || importPath.startsWith('..')) {
      const candidate = path.resolve(dir, importPath);
      if (!isPathSafe(candidate, baseDir)) {
        throw new Error(`Path traversal blocked: ${importPath} resolves outside plugin directory`);
      }
    }

    for (const ext of extensions) {
      const full = path.resolve(dir, importPath + ext);
      if (fs.existsSync(full)) {
        if (!isPathSafe(full, baseDir)) {
          throw new Error(`Path traversal blocked: ${importPath} resolves outside plugin directory`);
        }
        return full;
      }
    }
    // try exact path
    const directFull = path.resolve(dir, importPath);
    if (fs.existsSync(directFull)) {
      if (!isPathSafe(directFull, baseDir)) {
        throw new Error(`Path traversal blocked: ${importPath} resolves outside plugin directory`);
      }
      return directFull;
    }
    logger.error(
      `Cannot resolve module: ${importPath} from ${fromFile}`
    );
    throw new Error(`Cannot resolve module: ${importPath} from ${fromFile}`);
  }

  function walk(absolutePath: string, relativeId: string) {
    if (visited.has(absolutePath)) {
      logger.debug(`[Resolver] Skipping already visited module: ${relativeId}`);
      return;
    }
    visited.add(absolutePath);

    try {
      const code = fs.readFileSync(absolutePath, 'utf-8');
      const depInfo = parseCode(code, absolutePath);

      const module: ResolvedModule = {
        id: relativeId,
        absolutePath,
        depInfo,
      };
      modules.set(relativeId, module);
      logger.info(`[Resolver] Module added: ${relativeId} (${absolutePath})`);

      for (const local of depInfo.local) {
        const childAbs = resolveFile(local, absolutePath);
        walk(childAbs, local);
      }
    } catch (err: any) {
      logger.error({ err, absolutePath }, 'Failed to read/parse module');
      throw err;
    }
  }

  logger.info(`[Resolver] Starting dependency resolution from entry: ${entryAbsolutePath}`);
  walk(entryAbsolutePath, './main');
  logger.info(`[Resolver] Resolution complete. Total modules: ${modules.size}`);
  return modules;
}