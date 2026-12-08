/**
 * @fileoverview Component Registry Type Definitions
 * @module types/registry
 * 
 * Type-safe definitions for PixelStack component registry
 */

export interface ComponentRegistryEntry {
  /** Component identifier (e.g., 'PixelButton', 'PixelCard') */
  id: string;
  
  /** Display name for UI */
  displayName: string;
  
  /** Component category */
  category: 'button' | 'card' | 'hero' | 'form' | 'layout' | 'media' | 'navigation';
  
  /** Import path (relative to @/components) */
  importPath: string;
  
  /** Named or default export */
  exportType: 'named' | 'default';
  
  /** Component props schema */
  props: ComponentPropDefinition[];
  
  /** Default prop values */
  defaultProps?: Record<string, any>;
  
  /** Required CSS/Tailwind classes */
  requiredStyles?: string[];
  
  /** Component preview/thumbnail */
  thumbnail?: string;
  
  /** Documentation URL */
  docsUrl?: string;
  
  /** Version */
  version: string;
  
  /** Tags for search/filter */
  tags: string[];
}

export interface ComponentPropDefinition {
  /** Prop name */
  name: string;
  
  /** TypeScript type */
  type: 'string' | 'number' | 'boolean' | 'function' | 'object' | 'array' | 'ReactNode' | 'any';
  
  /** Is prop required */
  required: boolean;
  
  /** Default value */
  defaultValue?: any;
  
  /** Description for docs */
  description?: string;
  
  /** Enum values (for dropdowns) */
  enumValues?: string[];
  
  /** Validation regex (for strings) */
  validation?: string;
}

export interface ComponentImport {
  /** Component name to import */
  componentName: string;
  
  /** Import path */
  importPath: string;
  
  /** Named or default */
  isDefault: boolean;
  
  /** Alias if needed */
  alias?: string;
}

export interface DesignTokens {
  colors?: {
    primary?: string;
    secondary?: string;
    accent?: string;
    background?: string;
    foreground?: string;
    muted?: string;
    border?: string;
    destructive?: string;
    success?: string;
    warning?: string;
    info?: string;
    [key: string]: string | undefined;
  };
  
  spacing?: {
    base?: number;
    scale?: number[];
    [key: string]: number | number[] | undefined;
  };
  
  borderRadius?: {
    sm?: string;
    md?: string;
    lg?: string;
    xl?: string;
    full?: string;
    [key: string]: string | undefined;
  };
  
  shadows?: {
    sm?: string;
    md?: string;
    lg?: string;
    xl?: string;
    inner?: string;
    [key: string]: string | undefined;
  };
  
  typography?: {
    fontFamily?: {
      sans?: string;
      serif?: string;
      mono?: string;
      [key: string]: string | undefined;
    };
    fontSize?: {
      xs?: string;
      sm?: string;
      base?: string;
      lg?: string;
      xl?: string;
      [key: string]: string | undefined;
    };
    fontWeight?: {
      normal?: number;
      medium?: number;
      semibold?: number;
      bold?: number;
      [key: string]: number | undefined;
    };
    lineHeight?: {
      tight?: number;
      normal?: number;
      relaxed?: number;
      [key: string]: number | undefined;
    };
  };
  
  animation?: {
    duration?: {
      fast?: string;
      normal?: string;
      slow?: string;
      [key: string]: string | undefined;
    };
    easing?: {
      linear?: string;
      easeIn?: string;
      easeOut?: string;
      easeInOut?: string;
      [key: string]: string | undefined;
    };
  };
  
  /** Custom token groups from Strapi */
  [key: string]: any;
}

export interface HydratedComponentData {
  /** Component metadata */
  component: {
    id: string;
    name: string;
    version: number;
    framework: string;
    category: string;
  };
  
  /** Canvas state */
  canvas: {
    elements: any[];
    designTokens?: DesignTokens;
  };
  
  /** Generated code */
  code: {
    source: string;
    imports: ComponentImport[];
    hasClientDirective: boolean;
    cssVariables?: Record<string, string>;
  };
  
  /** External data context */
  context?: {
    saleor?: {
      products?: any[];
      categories?: any[];
      [key: string]: any;
    };
    strapi?: {
      content?: any[];
      media?: any[];
      [key: string]: any;
    };
    [key: string]: any;
  };
  
  /** Preview metadata */
  preview: {
    generatedAt: Date;
    cacheHit: boolean;
    renderUrl?: string;
  };
}
