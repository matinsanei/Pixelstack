// File: src/modules/artemis/types.ts

export interface AnyCmsBlock {
  id: string;
  type: string;
  data: Record<string, any>;
}

export interface ArtemisSlotBlock {
  id: string;
  type: 'blocks.artemis-block';
  data: {
    componentId: string;
    props: Record<string, any>;
  };
}

export interface EnrichedArtemisSlotBlock {
  id: string;
  type: 'blocks.artemis-block';
  data: {
    componentId: string;
    props: Record<string, any>;
    initialCode: string;
    initialCss?: string;
    manifest?: Record<string, any>;
  };
}

export type EnrichedBlock = AnyCmsBlock | EnrichedArtemisSlotBlock;
export type EnrichedCmsLayout = EnrichedBlock[];