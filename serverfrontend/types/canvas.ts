/**
 * @fileoverview Canvas Types
 * @module types/canvas
 * 
 * TypeScript types for Visual Editor
 */

export interface CanvasElement {
  id: string;
  type: 'button' | 'text' | 'heading' | 'image' | 'container' | 'input' | 'div' | 'textarea' | 'select';
  x: number;
  y: number;
  width: number;
  height: number;
  styles: ElementStyles;
  stateStyles?: StateStyles;
  children?: string | CanvasElement[];
  props?: Record<string, any>;
}

export interface ElementStyles {
  // Typography
  fontSize?: string;
  fontWeight?: string;
  lineHeight?: string;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  color?: string;
  
  // Layout
  display?: 'flex' | 'block' | 'inline' | 'inline-block' | 'grid';
  flexDirection?: 'row' | 'column' | 'row-reverse' | 'column-reverse';
  justifyContent?: 'start' | 'end' | 'center' | 'between' | 'around' | 'evenly';
  alignItems?: 'start' | 'end' | 'center' | 'baseline' | 'stretch';
  gap?: number;
  
  // Spacing
  padding?: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  margin?: number;
  marginTop?: number;
  marginRight?: number;
  marginBottom?: number;
  marginLeft?: number;
  
  // Decoration
  backgroundColor?: string;
  borderWidth?: number;
  borderColor?: string;
  borderRadius?: string;
  shadow?: string;
  
  // Effects
  opacity?: number;
  blur?: number;
  scale?: number;
  rotate?: number;
  transition?: string;
}

export interface StateStyles {
  default?: ElementStyles;
  hover?: ElementStyles & { scale?: number };
  focus?: ElementStyles & { ringWidth?: number; ringColor?: string };
  active?: ElementStyles & { scale?: number };
  disabled?: ElementStyles;
}

export interface DesignToken {
  id: string;
  name: string;
  category: 'color' | 'spacing' | 'typography' | 'shadow';
  value: string;
  cssVariable: string;
  tailwindClass: string;
}

export interface ComponentAtom {
  id: string;
  name: string;
  category: 'basic' | 'form' | 'layout' | 'media' | 'interactive';
  thumbnail: string;
  defaultProps: any;
  icon: string;
  type: CanvasElement['type'];
}

export interface Draft {
  id: string;
  componentName: string;
  canvasState: {
    elements: CanvasElement[];
    selectedElementId: string | null;
  };
  createdAt: string;
  updatedAt: string;
}
