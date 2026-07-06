/**
 * Shared Runtime Modules for Plugin Transformation
 * These packages are NOT bundled into plugin code; they are provided by the host.
 */
export const sharedRuntimeModules: Record<string, string> = {
  'react': 'React',
  'react-dom': 'ReactDOM',
  '@artemis/sdk': 'ArtemisSDK',
};

export type SharedRuntimeKey = keyof typeof sharedRuntimeModules;