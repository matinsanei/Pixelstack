// packages/artemis-core/index.ts
// Main entry point for Artemis Core Engine

import ArtemisCanvas from './src/ArtemisCanvas';
import eventBus, { useEventBus, EventType } from './src/events';

export { ArtemisCanvas, eventBus, useEventBus, EventType };
export * from './src/types';
export * from './src/utils';
export * from './src/validation';
export * from './src/error-handler';
export * from './src/immer-utils';

// ==========================================
// PARAMETRIC UI ORCHESTRATOR EXPORTS
// ==========================================

// Schema exports
export {
  PIXEL_BUTTON_SCHEMA,
  PIXEL_CARD_SCHEMA,
  PIXEL_HERO_SCHEMA,
  PIXEL_INPUT_SCHEMA,
  COMPONENT_SCHEMA_REGISTRY,
  getComponentSchema,
  getAvailableComponents,
  getComponentPreset,
} from './src/schemas/component-schemas';

// Tailwind Mapper exports
export {
  TailwindMapper,
  TAILWIND_MAPS,
  mapPropsToTailwind,
} from './src/services/tailwind-mapper';

// Generator exports
export {
  PropDrivenGenerator,
  generatePropDrivenTSX,
  generateComponentFile,
} from './src/generators/PropDrivenGenerator';

export type { PropDrivenGeneratorOptions } from './src/generators/PropDrivenGenerator';

