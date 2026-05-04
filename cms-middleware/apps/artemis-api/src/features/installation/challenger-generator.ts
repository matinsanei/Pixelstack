// src/features/installation/challenger-generator.ts
import _generate from '@babel/generator';
const generate = (typeof _generate === 'function' ? _generate : (_generate as any).default) as typeof _generate;
import * as t from '@babel/types';
import { logger } from '../../config/logger';

export function generateBundle(
  modules: Map<string, { ast: t.File; id: string }>,
  entryId: string
): string {
  logger.info('[Generator] Starting bundle generation...');

  // runtime به صورت var declaration (نه function declaration)
  const runtime = `
var __modules__ = {};
var __module_cache__ = {};
var __artemis_require__ = function(path) {
  if (__module_cache__[path]) return __module_cache__[path].exports;
  var mod = { exports: {} };
  __module_cache__[path] = mod;
  if (!__modules__[path]) {
    throw new Error("Module not defined: " + path);
  }
  __modules__[path](mod, mod.exports, __artemis_require__);
  return mod.exports;
};
  `;

  const moduleFactories: string[] = [];
  modules.forEach((mod, id) => {
    const { code } = generate(mod.ast);
    moduleFactories.push(
      `__modules__[${JSON.stringify(id)}] = function(module, exports, __artemis_require__) {\n${code}\n};`
    );
    logger.debug(`[Generator] Factory added for module: ${id}`);
  });

  // اجرای ماژول اصلی و تنظیم defaultExport (متغیر در scope بیرونی)
  const mainCall = `
var __entry_exports__ = __artemis_require__(${JSON.stringify(entryId)});
defaultExport = (__entry_exports__ && __entry_exports__.default) || __entry_exports__;
  `;

  // === فقط کد خام، بدون هیچ لفاف ===
  const fullCode = `

${runtime}
${moduleFactories.join('\n')}
${mainCall}
  `;

  logger.info(`[Generator] Bundle generated successfully. Total modules: ${modules.size}`);
  return fullCode;
}