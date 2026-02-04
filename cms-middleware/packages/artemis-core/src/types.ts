/**
 * @file types.ts
 * @description Type-safe element system for Artemis Visual Editor
 * @requirements
 * - Immutable by default
 * - Extensible for custom elements
 * - Full TypeScript strict mode
 * - Support for CSS-in-JS, Tailwind classes, and CSS variables
 * - Ready for code generation and runtime validation
 * - Prop-driven configuration for Parametric UI Orchestrator
 */

/**
 * Unique identifier for elements using UUID v7 format
 * Format: xxxxxxxx-xxxx-7xxx-xxxx-xxxxxxxxxxxx
 */
export type ElementId = string & { readonly __brand: 'ElementId' };

/**
 * Element types supported by the visual editor
 */
export enum ElementType {
  DIV = 'div',
  TEXT = 'text',
  IMAGE = 'image',
  BUTTON = 'button',
  INPUT = 'input',
  COMPONENT = 'component',
  SECTION = 'section',
  CONTAINER = 'container',
  FLEX = 'flex',
  GRID = 'grid',
}

/**
 * ==========================================
 * PARAMETRIC UI ORCHESTRATOR TYPES
 * ==========================================
 * Prop-based schema system for configurable components
 */

/**
 * Field types for prop schema
 */
export enum PropFieldType {
  TEXT = 'text',
  NUMBER = 'number',
  BOOLEAN = 'boolean',
  SELECT = 'select',
  COLOR = 'color',
  SLIDER = 'slider',
  TOGGLE = 'toggle',
  ICON = 'icon',
  IMAGE = 'image',
  RICH_TEXT = 'rich-text', // Phase 28: Support for rich text
  TAILWIND_CLASS = 'tailwind_class',
}

/**
 * Phase 28: Artemis Plugin Protocol (APP)
 * Configuration schema for plugins to define their own strict props
 */
export interface ArtemisPluginConfigProp {
  type: 'text' | 'number' | 'boolean' | 'select' | 'color' | 'image' | 'rich-text';
  label: string;
  defaultValue?: any;
  options?: { label: string; value: string | number }[]; // For select type
  description?: string;
}

export interface ArtemisPluginConfig {
  componentName: string;
  props: Record<string, ArtemisPluginConfigProp>;
}

/**
 * Slider configuration for numeric props
 */
export interface SliderConfig {
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly defaultValue: number;
}

/**
 * Select option for dropdowns
 */
export interface SelectOption {
  readonly label: string;
  readonly value: string | number;
}

/**
 * Tailwind mapping for value-to-class conversion
 */
export interface TailwindMapping {
  readonly category: 'spacing' | 'sizing' | 'rounding' | 'opacity' | 'shadow' | 'colors';
  readonly valueToClass: Record<number | string, string>;
}

/**
 * Prop field definition for editable properties
 */
export interface PropField {
  readonly name: string;
  readonly label: string;
  readonly type: PropFieldType;
  readonly description?: string;
  readonly defaultValue?: unknown;
  readonly required?: boolean;
  readonly options?: readonly SelectOption[]; // For select fields
  readonly sliderConfig?: SliderConfig; // For slider fields
  readonly tailwindMapping?: TailwindMapping; // For Tailwind class generation
  readonly validation?: {
    readonly min?: number;
    readonly max?: number;
    readonly pattern?: string;
    readonly customValidator?: string; // Function name for custom validation
  };
}

/**
 * Component prop schema - defines editable properties
 */
export interface PropSchema {
  readonly componentName: string;
  readonly version: string;
  readonly category: 'layout' | 'content' | 'interactive' | 'commerce' | 'custom';
  readonly fields: readonly PropField[];
  readonly presets?: Record<string, Record<string, unknown>>; // Named preset configurations
}

/**
 * Tailwind variable mapping service types
 */
export interface TailwindVariableMap {
  readonly spacing: Record<number, string>; // 0-20 → p-0 to p-20
  readonly rounding: Record<number, string>; // 0-5 → rounded-none to rounded-full
  readonly opacity: Record<number, string>; // 0-100 → opacity-0 to opacity-100
  readonly shadow: Record<number, string>; // 0-5 → shadow-none to shadow-2xl
  readonly fontSize: Record<number, string>; // 0-9 → text-xs to text-9xl
  readonly fontWeight: Record<number, string>; // 100-900 → font-thin to font-black
}

/**
 * CSS length units
 */
export type CSSUnit = 'px' | '%' | 'em' | 'rem' | 'vh' | 'vw' | 'auto';

/**
 * CSS length value with unit
 */
export type CSSLength = `${number}${CSSUnit}` | 'auto' | 'inherit' | 'initial';

/**
 * CSS color value (hex, rgb, rgba, hsl, hsla, CSS variables, Tailwind colors)
 */
export type CSSColor = 
  | `#${string}` 
  | `rgb(${string})` 
  | `rgba(${string})` 
  | `hsl(${string})` 
  | `hsla(${string})`
  | `var(--${string})`
  | 'transparent' 
  | 'currentColor'
  | 'inherit';

/**
 * Transform properties for positioning and rotation
 */
export interface Transform {
  readonly x: number;
  readonly y: number;
  readonly rotation: number; // degrees
  readonly scaleX: number;
  readonly scaleY: number;
  readonly skewX: number; // degrees
  readonly skewY: number; // degrees
}

/**
 * Layout properties (width, height, position)
 */
export interface Layout {
  readonly width: CSSLength;
  readonly height: CSSLength;
  readonly minWidth?: CSSLength;
  readonly maxWidth?: CSSLength;
  readonly minHeight?: CSSLength;
  readonly maxHeight?: CSSLength;
  readonly position: 'static' | 'relative' | 'absolute' | 'fixed' | 'sticky';
  readonly top?: CSSLength;
  readonly right?: CSSLength;
  readonly bottom?: CSSLength;
  readonly left?: CSSLength;
  readonly zIndex?: number;
}

/**
 * Spacing properties (margin, padding)
 */
export interface Spacing {
  readonly margin?: {
    readonly top: CSSLength;
    readonly right: CSSLength;
    readonly bottom: CSSLength;
    readonly left: CSSLength;
  };
  readonly padding?: {
    readonly top: CSSLength;
    readonly right: CSSLength;
    readonly bottom: CSSLength;
    readonly left: CSSLength;
  };
}

/**
 * Typography properties
 */
export interface Typography {
  readonly fontFamily?: string;
  readonly fontSize?: CSSLength;
  readonly fontWeight?: 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 'normal' | 'bold';
  readonly fontStyle?: 'normal' | 'italic' | 'oblique';
  readonly lineHeight?: number | CSSLength;
  readonly letterSpacing?: CSSLength;
  readonly textAlign?: 'left' | 'center' | 'right' | 'justify';
  readonly textDecoration?: 'none' | 'underline' | 'line-through' | 'overline';
  readonly textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  readonly color?: CSSColor;
}

/**
 * Border properties
 */
export interface Border {
  readonly width: CSSLength;
  readonly style: 'none' | 'solid' | 'dashed' | 'dotted' | 'double';
  readonly color: CSSColor;
  readonly radius?: {
    readonly topLeft: CSSLength;
    readonly topRight: CSSLength;
    readonly bottomRight: CSSLength;
    readonly bottomLeft: CSSLength;
  };
}

/**
 * Shadow effect (box-shadow, text-shadow)
 */
export interface Shadow {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly blur: number;
  readonly spread: number;
  readonly color: CSSColor;
  readonly inset?: boolean;
}

/**
 * Visual effects
 */
export interface Effects {
  readonly opacity?: number; // 0-1
  readonly boxShadow?: readonly Shadow[];
  readonly textShadow?: readonly Shadow[];
  readonly filter?: {
    readonly blur?: number;
    readonly brightness?: number;
    readonly contrast?: number;
    readonly grayscale?: number;
    readonly hueRotate?: number;
    readonly invert?: number;
    readonly saturate?: number;
    readonly sepia?: number;
  };
  readonly backdropFilter?: {
    readonly blur?: number;
    readonly brightness?: number;
    readonly contrast?: number;
  };
}

/**
 * Background properties
 */
export interface Background {
  readonly color?: CSSColor;
  readonly image?: string; // URL or gradient
  readonly size?: 'auto' | 'cover' | 'contain' | CSSLength;
  readonly position?: string;
  readonly repeat?: 'repeat' | 'repeat-x' | 'repeat-y' | 'no-repeat';
  readonly attachment?: 'scroll' | 'fixed' | 'local';
  readonly gradient?: {
    readonly type: 'linear' | 'radial' | 'conic';
    readonly angle?: number; // degrees for linear
    readonly stops: readonly { color: CSSColor; position: number }[];
  };
}

/**
 * Flexbox layout properties
 */
export interface FlexProperties {
  readonly display: 'flex';
  readonly flexDirection?: 'row' | 'row-reverse' | 'column' | 'column-reverse';
  readonly flexWrap?: 'nowrap' | 'wrap' | 'wrap-reverse';
  readonly justifyContent?: 'flex-start' | 'flex-end' | 'center' | 'space-between' | 'space-around' | 'space-evenly';
  readonly alignItems?: 'flex-start' | 'flex-end' | 'center' | 'baseline' | 'stretch';
  readonly alignContent?: 'flex-start' | 'flex-end' | 'center' | 'space-between' | 'space-around' | 'stretch';
  readonly gap?: CSSLength;
}

/**
 * Grid layout properties
 */
export interface GridProperties {
  readonly display: 'grid';
  readonly gridTemplateColumns?: string;
  readonly gridTemplateRows?: string;
  readonly gridTemplateAreas?: string;
  readonly gap?: CSSLength;
  readonly rowGap?: CSSLength;
  readonly columnGap?: CSSLength;
  readonly justifyItems?: 'start' | 'end' | 'center' | 'stretch';
  readonly alignItems?: 'start' | 'end' | 'center' | 'stretch';
  readonly justifyContent?: 'start' | 'end' | 'center' | 'stretch' | 'space-between' | 'space-around' | 'space-evenly';
  readonly alignContent?: 'start' | 'end' | 'center' | 'stretch' | 'space-between' | 'space-around' | 'space-evenly';
}

/**
 * Responsive breakpoints for different screen sizes
 */
export type Breakpoint = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

/**
 * Responsive styles for different breakpoints
 * All properties are deeply partial to allow granular overrides
 */
export interface ResponsiveStyles {
  readonly sm?: {
    readonly layout?: Partial<Layout>;
    readonly spacing?: Partial<Spacing>;
    readonly typography?: Partial<Typography>;
    readonly border?: Partial<Border>;
    readonly background?: Partial<Background>;
    readonly effects?: Partial<Effects>;
    readonly flex?: Partial<FlexProperties>;
    readonly grid?: Partial<GridProperties>;
  };
  readonly md?: {
    readonly layout?: Partial<Layout>;
    readonly spacing?: Partial<Spacing>;
    readonly typography?: Partial<Typography>;
    readonly border?: Partial<Border>;
    readonly background?: Partial<Background>;
    readonly effects?: Partial<Effects>;
    readonly flex?: Partial<FlexProperties>;
    readonly grid?: Partial<GridProperties>;
  };
  readonly lg?: {
    readonly layout?: Partial<Layout>;
    readonly spacing?: Partial<Spacing>;
    readonly typography?: Partial<Typography>;
    readonly border?: Partial<Border>;
    readonly background?: Partial<Background>;
    readonly effects?: Partial<Effects>;
    readonly flex?: Partial<FlexProperties>;
    readonly grid?: Partial<GridProperties>;
  };
  readonly xl?: {
    readonly layout?: Partial<Layout>;
    readonly spacing?: Partial<Spacing>;
    readonly typography?: Partial<Typography>;
    readonly border?: Partial<Border>;
    readonly background?: Partial<Background>;
    readonly effects?: Partial<Effects>;
    readonly flex?: Partial<FlexProperties>;
    readonly grid?: Partial<GridProperties>;
  };
  readonly '2xl'?: {
    readonly layout?: Partial<Layout>;
    readonly spacing?: Partial<Spacing>;
    readonly typography?: Partial<Typography>;
    readonly border?: Partial<Border>;
    readonly background?: Partial<Background>;
    readonly effects?: Partial<Effects>;
    readonly flex?: Partial<FlexProperties>;
    readonly grid?: Partial<GridProperties>;
  };
}

/**
 * Combined CSS properties with Tailwind class support
 */
export interface CSSProperties {
  readonly layout?: Layout;
  readonly spacing?: Spacing;
  readonly typography?: Typography;
  readonly border?: Border;
  readonly background?: Background;
  readonly effects?: Effects;
  readonly flex?: FlexProperties;
  readonly grid?: GridProperties;
  readonly tailwindClasses?: readonly string[]; // Tailwind utility classes
  readonly customCSS?: Record<string, string | number>; // Escape hatch for custom CSS
  readonly responsive?: ResponsiveStyles; // Responsive breakpoint styles
}

/**
 * Element metadata for editor features
 */
export interface ElementMetadata {
  readonly createdAt: number; // Unix timestamp
  readonly updatedAt: number; // Unix timestamp
  readonly createdBy?: string; // User ID
  readonly locked: boolean; // Prevent editing
  readonly visible: boolean; // Show/hide in canvas
  readonly collapsed: boolean; // Collapsed in tree view
  readonly name?: string; // Custom name for element
  readonly tags?: readonly string[]; // Custom tags for organization
  readonly notes?: string; // Developer notes
}

/**
 * Base element interface - all elements extend this
 * Updated for Parametric UI Orchestrator: prop-driven configuration
 */
export interface BaseElement {
  readonly id: ElementId;
  readonly type: ElementType;
  readonly transform: Transform; // Still used for visual editor positioning/dragging
  readonly styles: CSSProperties;
  readonly metadata: ElementMetadata;
  readonly parentId?: ElementId;
  readonly children: readonly ElementId[];
  
  // NEW: Prop-based configuration system
  readonly componentProps?: Record<string, unknown>; // Actual prop values for code generation
  readonly propSchema?: PropSchema; // Schema definition (only for COMPONENT type)
  readonly variant?: string; // Component variant (e.g., 'primary', 'retro', 'modern')
}

/**
 * Div element - generic container
 */
export interface DivElement extends BaseElement {
  readonly type: ElementType.DIV;
}

/**
 * Text element - renders text content
 */
export interface TextElement extends BaseElement {
  readonly type: ElementType.TEXT;
  readonly content: string;
  readonly isEditable: boolean;
}

/**
 * Image element - renders images
 */
export interface ImageElement extends BaseElement {
  readonly type: ElementType.IMAGE;
  readonly src: string;
  readonly alt: string;
  readonly fit: 'cover' | 'contain' | 'fill' | 'none' | 'scale-down';
}

/**
 * Button element - interactive button
 */
export interface ButtonElement extends BaseElement {
  readonly type: ElementType.BUTTON;
  readonly label: string;
  readonly variant: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  readonly size: 'sm' | 'md' | 'lg';
  readonly disabled: boolean;
  readonly onClick?: string; // Function name or code to execute
}

/**
 * Input element - form input
 */
export interface InputElement extends BaseElement {
  readonly type: ElementType.INPUT;
  readonly inputType: 'text' | 'email' | 'password' | 'number' | 'tel' | 'url' | 'search';
  readonly placeholder?: string;
  readonly value?: string;
  readonly required: boolean;
  readonly disabled: boolean;
  readonly validation?: {
    readonly pattern?: string;
    readonly minLength?: number;
    readonly maxLength?: number;
    readonly min?: number;
    readonly max?: number;
  };
}

/**
 * Component element - reusable custom component
 */
export interface ComponentElement extends BaseElement {
  readonly type: ElementType.COMPONENT;
  readonly componentId: string; // Reference to component definition
  readonly props: Record<string, unknown>; // Component props
}

/**
 * Section element - semantic section container
 */
export interface SectionElement extends BaseElement {
  readonly type: ElementType.SECTION;
  readonly semanticTag: 'header' | 'footer' | 'main' | 'aside' | 'nav' | 'section' | 'article';
}

/**
 * Container element - layout container
 */
export interface ContainerElement extends BaseElement {
  readonly type: ElementType.CONTAINER;
  readonly maxWidth?: CSSLength;
  readonly centered: boolean;
}

/**
 * Flex container element
 */
export interface FlexElement extends BaseElement {
  readonly type: ElementType.FLEX;
  readonly styles: CSSProperties & { flex: FlexProperties };
}

/**
 * Grid container element
 */
export interface GridElement extends BaseElement {
  readonly type: ElementType.GRID;
  readonly styles: CSSProperties & { grid: GridProperties };
}

/**
 * Union type of all element types
 */
export type AnyElement =
  | DivElement
  | TextElement
  | ImageElement
  | ButtonElement
  | InputElement
  | ComponentElement
  | SectionElement
  | ContainerElement
  | FlexElement
  | GridElement;

/**
 * Element factory helpers
 */
export interface ElementFactory {
  createDiv: (overrides?: Partial<DivElement>) => DivElement;
  createText: (content: string, overrides?: Partial<TextElement>) => TextElement;
  createImage: (src: string, alt: string, overrides?: Partial<ImageElement>) => ImageElement;
  createButton: (label: string, overrides?: Partial<ButtonElement>) => ButtonElement;
  createInput: (inputType: InputElement['inputType'], overrides?: Partial<InputElement>) => InputElement;
  createComponent: (componentId: string, overrides?: Partial<ComponentElement>) => ComponentElement;
  createSection: (semanticTag: SectionElement['semanticTag'], overrides?: Partial<SectionElement>) => SectionElement;
  createContainer: (overrides?: Partial<ContainerElement>) => ContainerElement;
  createFlex: (overrides?: Partial<FlexElement>) => FlexElement;
  createGrid: (overrides?: Partial<GridElement>) => GridElement;
}

/**
 * Canvas state - represents the entire design
 */
export interface CanvasState {
  readonly elements: Record<ElementId, AnyElement>;
  readonly rootElementIds: readonly ElementId[]; // Top-level elements
  readonly selectedElementIds: readonly ElementId[];
  readonly clipboard: readonly AnyElement[];
  readonly history: {
    readonly past: readonly CanvasState[];
    readonly future: readonly CanvasState[];
  };
}

/**
 * Element validation result
 */
export interface ValidationResult {
  readonly valid: boolean;
  readonly errors: readonly {
    readonly field: string;
    readonly message: string;
    readonly severity: 'error' | 'warning';
  }[];
}

/**
 * Type guards
 */
export const isTextElement = (element: AnyElement): element is TextElement =>
  element.type === ElementType.TEXT;

export const isImageElement = (element: AnyElement): element is ImageElement =>
  element.type === ElementType.IMAGE;

export const isButtonElement = (element: AnyElement): element is ButtonElement =>
  element.type === ElementType.BUTTON;

export const isInputElement = (element: AnyElement): element is InputElement =>
  element.type === ElementType.INPUT;

export const isComponentElement = (element: AnyElement): element is ComponentElement =>
  element.type === ElementType.COMPONENT;

export const isFlexElement = (element: AnyElement): element is FlexElement =>
  element.type === ElementType.FLEX;

export const isGridElement = (element: AnyElement): element is GridElement =>
  element.type === ElementType.GRID;

/**
 * Editor Action Types
 */
export enum ActionType {
  // Element actions
  ADD_ELEMENT = 'ADD_ELEMENT',
  REMOVE_ELEMENT = 'REMOVE_ELEMENT',
  UPDATE_ELEMENT = 'UPDATE_ELEMENT',
  DUPLICATE_ELEMENT = 'DUPLICATE_ELEMENT',
  
  // Selection actions
  SELECT_ELEMENT = 'SELECT_ELEMENT',
  DESELECT_ELEMENT = 'DESELECT_ELEMENT',
  CLEAR_SELECTION = 'CLEAR_SELECTION',
  
  // Transform actions
  MOVE_ELEMENT = 'MOVE_ELEMENT',
  RESIZE_ELEMENT = 'RESIZE_ELEMENT',
  ROTATE_ELEMENT = 'ROTATE_ELEMENT',
  
  // Hierarchy actions
  REPARENT_ELEMENT = 'REPARENT_ELEMENT',
  REORDER_ELEMENT = 'REORDER_ELEMENT',
  
  // History actions
  UNDO = 'UNDO',
  REDO = 'REDO',
  
  // Clipboard actions
  COPY = 'COPY',
  CUT = 'CUT',
  PASTE = 'PASTE',
  
  // Canvas actions
  ZOOM_IN = 'ZOOM_IN',
  ZOOM_OUT = 'ZOOM_OUT',
  RESET_ZOOM = 'RESET_ZOOM',
  PAN = 'PAN',
}

/**
 * Editor Actions
 */
export type EditorAction =
  | { type: ActionType.ADD_ELEMENT; payload: { element: AnyElement; parentId?: ElementId } }
  | { type: ActionType.REMOVE_ELEMENT; payload: { elementId: ElementId } }
  | { type: ActionType.UPDATE_ELEMENT; payload: { elementId: ElementId; updates: Partial<AnyElement> } }
  | { type: ActionType.DUPLICATE_ELEMENT; payload: { elementId: ElementId } }
  | { type: ActionType.SELECT_ELEMENT; payload: { elementId: ElementId; multiSelect: boolean } }
  | { type: ActionType.DESELECT_ELEMENT; payload: { elementId: ElementId } }
  | { type: ActionType.CLEAR_SELECTION }
  | { type: ActionType.MOVE_ELEMENT; payload: { elementId: ElementId; x: number; y: number } }
  | { type: ActionType.RESIZE_ELEMENT; payload: { elementId: ElementId; width: CSSLength; height: CSSLength } }
  | { type: ActionType.ROTATE_ELEMENT; payload: { elementId: ElementId; rotation: number } }
  | { type: ActionType.REPARENT_ELEMENT; payload: { elementId: ElementId; newParentId?: ElementId } }
  | { type: ActionType.REORDER_ELEMENT; payload: { elementId: ElementId; newIndex: number } }
  | { type: ActionType.UNDO }
  | { type: ActionType.REDO }
  | { type: ActionType.COPY; payload: { elementIds: readonly ElementId[] } }
  | { type: ActionType.CUT; payload: { elementIds: readonly ElementId[] } }
  | { type: ActionType.PASTE; payload: { parentId?: ElementId } }
  | { type: ActionType.ZOOM_IN }
  | { type: ActionType.ZOOM_OUT }
  | { type: ActionType.RESET_ZOOM }
  | { type: ActionType.PAN; payload: { deltaX: number; deltaY: number } };

/**
 * Editor Mode
 */
export enum EditorMode {
  SELECT = 'select',
  PAN = 'pan',
  INSERT = 'insert',
  TEXT_EDIT = 'text-edit',
}

/**
 * Tool Type for inserting elements
 */
export enum ToolType {
  SELECT = 'select',
  PAN = 'pan',
  TEXT = 'text',
  DIV = 'div',
  IMAGE = 'image',
  BUTTON = 'button',
  INPUT = 'input',
  SECTION = 'section',
  FLEX = 'flex',
  GRID = 'grid',
}

/**
 * Canvas Viewport State
 */
export interface ViewportState {
  readonly zoom: number; // 0.1 to 5.0
  readonly panX: number;
  readonly panY: number;
  readonly canvasWidth: number;
  readonly canvasHeight: number;
}

/**
 * Editor Preferences
 */
export interface EditorPreferences {
  readonly snapToGrid: boolean;
  readonly gridSize: number; // pixels
  readonly showGrid: boolean;
  readonly showRulers: boolean;
  readonly showGuides: boolean;
  readonly darkMode: boolean;
  readonly autoSave: boolean;
  readonly autoSaveInterval: number; // seconds
}

/**
 * Complete Editor State
 */
export interface EditorState {
  readonly canvas: CanvasState;
  readonly viewport: ViewportState;
  readonly mode: EditorMode;
  readonly activeTool: ToolType;
  readonly preferences: EditorPreferences;
  readonly isDirty: boolean; // Has unsaved changes
  readonly isSaving: boolean;
  readonly lastSaved?: number; // Unix timestamp
}

/**
 * Project Metadata
 */
export interface ProjectMetadata {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly version: string;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly author?: string;
  readonly tags?: readonly string[];
}

/**
 * Complete Project State
 */
export interface ProjectState {
  readonly metadata: ProjectMetadata;
  readonly editor: EditorState;
  readonly components: Record<string, ComponentElement>; // Reusable components
  readonly assets: Record<string, string>; // Asset URLs (images, fonts, etc.)
}

/**
 * Event Types
 */
export enum EventType {
  ELEMENT_CREATED = 'element:created',
  ELEMENT_UPDATED = 'element:updated',
  ELEMENT_DELETED = 'element:deleted',
  ELEMENT_SELECTED = 'element:selected',
  ELEMENT_DESELECTED = 'element:deselected',
  CANVAS_CHANGED = 'canvas:changed',
  VIEWPORT_CHANGED = 'viewport:changed',
  MODE_CHANGED = 'mode:changed',
  PROJECT_SAVED = 'project:saved',
  PROJECT_LOADED = 'project:loaded',
}

/**
 * Event Payload Types
 */
export type EventPayload = {
  [EventType.ELEMENT_CREATED]: { element: AnyElement };
  [EventType.ELEMENT_UPDATED]: { elementId: ElementId; updates: Partial<AnyElement> };
  [EventType.ELEMENT_DELETED]: { elementId: ElementId };
  [EventType.ELEMENT_SELECTED]: { elementId: ElementId };
  [EventType.ELEMENT_DESELECTED]: { elementId: ElementId };
  [EventType.CANVAS_CHANGED]: { canvas: CanvasState };
  [EventType.VIEWPORT_CHANGED]: { viewport: ViewportState };
  [EventType.MODE_CHANGED]: { mode: EditorMode };
  [EventType.PROJECT_SAVED]: { projectId: string; timestamp: number };
  [EventType.PROJECT_LOADED]: { project: ProjectState };
};

/**
 * Event Listener Type
 */
export type EventListener<T extends EventType> = (payload: EventPayload[T]) => void;

/**
 * Error Types
 */
export class ArtemisError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ArtemisError';
  }
}

export class ValidationError extends ArtemisError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'VALIDATION_ERROR', details);
    this.name = 'ValidationError';
  }
}

export class ElementNotFoundError extends ArtemisError {
  constructor(elementId: ElementId) {
    super(`Element with id ${elementId} not found`, 'ELEMENT_NOT_FOUND', { elementId });
    this.name = 'ElementNotFoundError';
  }
}

