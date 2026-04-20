// File: src/modules/artemis/types.ts
// ACTION: Update the type definitions to use the correct component name.

// No changes needed here
export interface AnyCmsBlock {
  id: string;
  type: string;
  data: Record<string, any>;
}

// No changes needed here
export interface ArtemisSlotBlock {
  id: string;
  type: 'blocks.artemis-block'; // <-- CHANGE THIS LINE
  data: {
    componentId: string;
    props: Record<string, any>;
  };
}

// No changes needed here
export interface EnrichedArtemisSlotBlock {
  id: string;
  type: 'blocks.artemis-block'; // <-- AND CHANGE THIS LINE
  data: {
    componentId: string;
    props: Record<string, any>;
    initialCode: string;
  };
}

// No changes needed for the rest of the file
export type EnrichedBlock = AnyCmsBlock | EnrichedArtemisSlotBlock;
export type EnrichedCmsLayout = EnrichedBlock[];
