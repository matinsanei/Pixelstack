/**
 * Effect System Types
 * Core type definitions for Artemis Effect Infinity Engine
 */

import { ReactNode } from 'react';

// ============================================================================
// Effect Plugin System
// ============================================================================

export type EffectCategory =
  | 'transform'
  | 'filter'
  | 'shader'
  | 'particle'
  | 'physics'
  | 'animation'
  | 'interaction';

export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'add'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'difference'
  | 'exclusion';

export type EasingFunction =
  | 'linear'
  | 'ease'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | 'cubic-bezier(number, number, number, number)';

export interface EffectProperty {
  id: string;
  name: string;
  type: 'number' | 'string' | 'boolean' | 'color' | 'select' | 'range' | 'curve';
  value: any;
  min?: number;
  max?: number;
  step?: number;
  unit?: string; // Display unit (px, %, deg, etc.)
  options?: string[];
  description?: string;
  visibleWhen?: Record<string, any>; // Conditional visibility
}

export interface EffectPlugin {
  id: string;
  name: string;
  category: EffectCategory;
  description: string;
  properties: EffectProperty[];
  presets?: Array<{
    name: string;
    description?: string;
    values: Record<string, any>;
  }>;
  apply: (element: Element, props: Record<string, any>) => void;
  preview?: () => ReactNode;
  gpu?: boolean; // GPU acceleration flag
  dependencies?: string[]; // External libraries (GSAP, Three.js, etc.)
  icon?: string;
  color?: string;
}

// ============================================================================
// Effect Stack System
// ============================================================================

export interface Effect {
  id: string;
  pluginId: string;
  enabled: boolean;
  properties: Record<string, any>;
  blendMode: BlendMode;
  opacity: number; // 0-1
  order: number;
}

export interface Trigger {
  type: 'scroll' | 'hover' | 'click' | 'viewport' | 'time' | 'custom';
  config: Record<string, any>;
}

export interface EffectStack {
  id: string;
  name: string;
  effects: Effect[];
  blendMode: BlendMode;
  order: number;
  triggers?: Trigger[];
}

// ============================================================================
// CSS Transform Effects
// ============================================================================

export interface TransformProperties {
  translateX?: number;
  translateY?: number;
  translateZ?: number;
  scaleX?: number;
  scaleY?: number;
  scaleZ?: number;
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
  skewX?: number;
  skewY?: number;
  perspective?: number;
  transformOrigin?: string; // "center" | "top left" | "50% 50%" etc.
}

export interface FilterProperties {
  blur?: number; // px
  brightness?: number; // percentage (100 = normal)
  contrast?: number; // percentage
  grayscale?: number; // percentage
  hueRotate?: number; // degrees
  invert?: number; // percentage
  saturate?: number; // percentage
  sepia?: number; // percentage
  dropShadow?: string; // "2px 2px 4px rgba(0,0,0,0.5)"
}

export interface ClipPathProperties {
  type: 'polygon' | 'circle' | 'ellipse' | 'inset' | 'none';
  
  // Polygon properties
  polygonPoints?: Array<{ x: number; y: number }>;
  
  // Circle properties
  circleRadius?: number; // percentage
  circleX?: number; // percentage (center X)
  circleY?: number; // percentage (center Y)
  
  // Ellipse properties
  ellipseRx?: number; // percentage (horizontal radius)
  ellipseRy?: number; // percentage (vertical radius)
  ellipseX?: number; // percentage (center X)
  ellipseY?: number; // percentage (center Y)
  
  // Inset properties
  insetTop?: number; // percentage
  insetRight?: number; // percentage
  insetBottom?: number; // percentage
  insetLeft?: number; // percentage
  insetRound?: number; // pixels (border radius)
}

/**
 * Backdrop Filter Properties
 * CSS backdrop-filter for background blur and effects (frosted glass, etc.)
 */
export interface BackdropFilterProperties {
  blur?: number; // px (0-50)
  brightness?: number; // percentage (0-200)
  contrast?: number; // percentage (0-200)
  grayscale?: number; // percentage (0-100)
  hueRotate?: number; // degrees (0-360)
  invert?: number; // percentage (0-100)
  saturate?: number; // percentage (0-200)
  sepia?: number; // percentage (0-100)
  opacity?: number; // percentage (0-100)
}

/**
 * Mask Properties
 * CSS mask for image and gradient masking effects
 */
export interface MaskProperties {
  type: 'none' | 'image' | 'linear-gradient' | 'radial-gradient';
  
  // Image mask
  imageUrl?: string;
  
  // Gradient masks
  gradientDirection?: string; // 'to right', '45deg', 'to bottom', etc.
  gradientStops?: Array<{ color: string; position: number }>; // position 0-100%
  
  // Radial gradient specific
  radialShape?: 'circle' | 'ellipse';
  radialPosition?: string; // 'center', 'top left', '50% 50%', etc.
  
  // Common properties
  maskSize?: string; // 'cover', 'contain', '100% 100%', etc.
  maskPosition?: string; // 'center', 'top left', '50% 50%', etc.
  maskRepeat?: 'repeat' | 'no-repeat' | 'repeat-x' | 'repeat-y';
  maskComposite?: 'add' | 'subtract' | 'intersect' | 'exclude';
}

/**
 * Mix Blend Mode Properties
 * CSS mix-blend-mode for layering and blending effects
 */
export interface MixBlendModeProperties {
  blendMode: BlendMode; // Reuse existing BlendMode type
  isolation?: 'auto' | 'isolate'; // Create stacking context
  opacity?: number; // 0-100%
}

// ============================================================================
// WebGL Shader System
// ============================================================================

export interface ShaderUniform {
  name: string;
  type: 'float' | 'vec2' | 'vec3' | 'vec4' | 'sampler2D' | 'mat4';
  value: any;
  min?: number;
  max?: number;
  step?: number;
}

export interface ShaderNode {
  id: string;
  type: 'input' | 'math' | 'texture' | 'color' | 'vector' | 'output';
  name: string;
  inputs: ShaderSocket[];
  outputs: ShaderSocket[];
  position: { x: number; y: number };
  properties: Record<string, any>;
}

export interface ShaderSocket {
  id: string;
  name: string;
  type: 'float' | 'vec2' | 'vec3' | 'vec4' | 'sampler2D';
}

export interface ShaderConnection {
  id: string;
  from: { nodeId: string; socketId: string };
  to: { nodeId: string; socketId: string };
}

export interface ShaderGraph {
  id: string;
  name: string;
  nodes: ShaderNode[];
  connections: ShaderConnection[];
  uniforms: ShaderUniform[];
}

// ============================================================================
// Particle System
// ============================================================================

export interface ParticleEmitter {
  position: { x: number; y: number; z: number };
  type: 'point' | 'line' | 'circle' | 'box' | 'mesh';
  rate: number; // particles per second
  lifetime: { min: number; max: number };
  velocity: {
    direction: { x: number; y: number; z: number };
    speed: { min: number; max: number };
    randomness: number; // 0-1
  };
}

export interface ParticlePhysics {
  gravity: { x: number; y: number; z: number };
  drag: number; // air resistance (0-1)
  turbulence: number; // noise-based motion (0-1)
  attractors: Array<{ position: { x: number; y: number; z: number }; strength: number }>;
  collision: boolean;
}

export interface ParticleAppearance {
  size: { start: number; end: number; curve?: number[] };
  color: { start: string; end: string; gradient?: string[] };
  opacity: { start: number; end: number; curve?: number[] };
  rotation: { speed: number; randomness: number };
  texture?: string; // URL or base64
  blendMode: BlendMode;
}

export interface ParticleSystem {
  id: string;
  name: string;
  emitter: ParticleEmitter;
  physics: ParticlePhysics;
  appearance: ParticleAppearance;
  maxParticles: number;
  gpuAcceleration: boolean;
}

// ============================================================================
// Physics System
// ============================================================================

export type PhysicsBodyType = 'static' | 'kinematic' | 'dynamic';
export type PhysicsShapeType = 'box' | 'circle' | 'polygon' | 'edge';

export interface PhysicsBody {
  id: string;
  type: PhysicsBodyType;
  shape: PhysicsShapeType;
  position: { x: number; y: number };
  velocity: { x: number; y: number };
  angularVelocity: number;
  mass: number;
  friction: number; // 0-1
  restitution: number; // bounciness (0-1)
  density: number;
  collisionGroup: string;
}

export interface PhysicsWorld {
  id: string;
  gravity: { x: number; y: number };
  bodies: PhysicsBody[];
  constraints: PhysicsConstraint[];
  timeStep: number; // 1/60 for 60fps
}

export interface PhysicsConstraint {
  id: string;
  type: 'distance' | 'hinge' | 'spring' | 'lock' | 'rope';
  bodyA: string; // body id
  bodyB: string;
  anchorA: { x: number; y: number };
  anchorB: { x: number; y: number };
  stiffness?: number;
  damping?: number;
  length?: number;
}

// ============================================================================
// Animation Timeline
// ============================================================================

export interface AnimationKeyframe {
  time: number; // seconds
  value: any;
  easing: EasingFunction;
}

export interface AnimationTrack {
  id: string;
  property: string; // "position.x", "rotation", "opacity", etc.
  keyframes: AnimationKeyframe[];
}

export interface AnimationTimeline {
  id: string;
  name: string;
  duration: number; // seconds
  tracks: AnimationTrack[];
  loop: boolean;
  yoyo: boolean;
  repeat: number; // -1 for infinite
}

// ============================================================================
// Interaction System
// ============================================================================

export interface InteractionTrigger {
  type: 'click' | 'hover' | 'scroll' | 'drag' | 'sensor' | 'viewport';
  elementId?: string; // target element
  config: Record<string, any>;
}

export interface InteractionAction {
  type: 'animate' | 'toggle' | 'emit-event' | 'run-effect' | 'navigate';
  target: string; // element or effect id
  params: Record<string, any>;
}

export interface Interaction {
  id: string;
  name: string;
  trigger: InteractionTrigger;
  actions: InteractionAction[];
  debounce?: number; // ms
  throttle?: number; // ms
}

// ============================================================================
// Effect Preset System
// ============================================================================

export interface EffectPreset {
  id: string;
  name: string;
  description: string;
  category: EffectCategory;
  thumbnail?: string; // URL or base64
  stack: EffectStack;
  tags: string[];
  author?: string;
  rating?: number; // 0-5
}

// ============================================================================
// Code Generation
// ============================================================================

export interface EffectCodeOutput {
  css?: string;
  javascript?: string;
  glsl?: string; // for shaders
  imports?: string[];
  dependencies?: string[];
}

export type ExportFormat = 'css' | 'tailwind' | 'react' | 'vue' | 'html' | 'gsap' | 'framer-motion' | 'threejs';

// ============================================================================
// Effect Engine State
// ============================================================================

export interface EffectEngineState {
  plugins: Map<string, EffectPlugin>;
  stacks: Map<string, EffectStack>;
  presets: Map<string, EffectPreset>;
  activeStack: string | null;
  selectedEffect: string | null;
  performance: {
    fps: number;
    drawCalls: number;
    particleCount: number;
    memory: number;
  };
}
