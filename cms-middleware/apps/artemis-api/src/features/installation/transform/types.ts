// src/features/installation/transform/types.ts
import type { Visitor } from '@babel/traverse';
import type * as t from '@babel/types';

export interface TransformPass {
  /** Unique pass name – used for logging and debugging */
  name: string;
  /** The Babel visitor object that will be passed to traverse() */
  visitor: Visitor;
}

export interface TransformContext {
  moduleId: string;
  allModuleIds: string[];
}