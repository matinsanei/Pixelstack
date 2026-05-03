import * as esbuild from 'esbuild';
import { sharedRuntimeModules } from '../../config/shared-runtime.js';
import { logger } from '../../config/logger.js';

export interface TransformOptions {
  componentId: string;
  code: string;
  externalPackages?: string[];
}

/**
 * Transform component code into a browser-ready bundle that assigns defaultExport
 */
export async function transformComponent(options: TransformOptions): Promise<string> {
  const { code, componentId, externalPackages = [] } = options;

  // Combine shared runtime modules with extra externals
  const externals = [...Object.keys(sharedRuntimeModules), ...externalPackages];

  try {
    // Build with esbuild (supports TS, JSX, ESM)
    const result = await esbuild.build({
      stdin: {
        contents: code,
        resolveDir: process.cwd(),
        sourcefile: `${componentId}.tsx`,
      },
      bundle: true,
      format: 'iife', // Immediately Invoked Function Expression
      globalName: '__ARTEMIS_COMPONENT__',
      minify: false, // Keep readable for now
      target: 'es2020',
      platform: 'browser',
      external: externals,
      write: false,
      legalComments: 'none',
    });

    let bundledCode = result.outputFiles?.[0]?.text || '';
    if (!bundledCode) {
      throw new Error('esbuild produced no output');
    }

    // Post-process: assign defaultExport if the bundle exports something
    // The bundle in IIFE mode with globalName creates a global object.
    // We need to capture the default export. We'll wrap the code.
    const wrappedCode = `
      var defaultExport = null;
      ${bundledCode}
      if (typeof __ARTEMIS_COMPONENT__ !== 'undefined') {
        defaultExport = __ARTEMIS_COMPONENT__.default || __ARTEMIS_COMPONENT__;
      }
      defaultExport;
    `;
    
    logger.debug({ componentId, codeLength: wrappedCode.length }, 'Component transformed successfully');
    return wrappedCode;
  } catch (error) {
    logger.error({ error, componentId }, 'Failed to transform component');
    throw new Error(`Transformation failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}