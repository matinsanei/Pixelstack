/**
 * @file index.ts
 * @description Artemis Code Generation package exports
 */

export { CodeGenerator, generateCode } from './generator';
export type {
  CodeGenOptions,
  GeneratedCode,
  ImportStatement,
  StyleDeclaration,
  JSXAttribute,
  AnyElement,
} from './types';

export {
  stylesToTailwind,
  stylesToInline,
  stylesToCSSVariables,
  generateCSSModule,
} from './utils/styleConverter';

// React Generator
export { ReactComponentGenerator } from './generators/react';
export type { ReactGeneratorOptions, GeneratedComponent } from './generators/react';

// Style Generator
export {
  ComponentStyleGenerator,
  type StyleFormat,
  type ResponsiveBreakpoint,
  type CSSProperties,
  type ResponsiveStyles,
  type ThemeVariables,
  type GeneratedStyle,
} from './style';

// Shader Editor
export { ShaderEditor } from './shader/ShaderEditor';
export type {
  ShaderDefinition,
  UniformDefinition,
  ShaderCompilationResult,
  GeneratedShaderCode,
  ShaderPreset,
  ShaderCategory,
  UniformType,
} from './shader/ShaderEditor';

// Three.js Scene Builder
export { ThreeSceneBuilder } from './threejs/ThreeSceneBuilder';
export type {
  Scene,
  SceneObject,
  GeometryType,
  MaterialType,
  LightType,
  CameraType,
  GeneratedThreeJsCode,
} from './threejs/ThreeSceneBuilder';

// React Three Fiber Generator
export { ReactThreeFiberGenerator } from './r3f/ReactThreeFiberGenerator';
export type {
  R3FComponentConfig,
  R3FHookConfig,
  R3FAnimationConfig,
  R3FPostProcessingConfig,
  R3FModelConfig,
  GeneratedR3FCode,
} from './r3f/ReactThreeFiberGenerator';

// GLTF Model Loader
export { GLTFModelLoader } from './model/GLTFModelLoader';
export type {
  LoadedModel,
  ModelAnimation,
  ModelMaterial,
  ModelMesh,
  ModelMetadata,
  ModelLoadOptions,
  BoundingBox,
  OptimizationResult,
  GeneratedModelCode,
} from './model/GLTFModelLoader';

// NPM Package Search
export { NPMPackageSearch } from './package/NPMPackageSearch';
export type {
  PackageSearchOptions,
  PackageInfo,
  PackageMetrics,
  PackageVersion,
  DependencyNode,
  BundleSize,
  TypeInfo,
  SearchResult,
  DependencyConflict,
} from './package/NPMPackageSearch';

// Package Installation Manager
export { PackageInstallationManager } from './package/PackageInstallationManager';
export type {
  PackageManager,
  InstallationOptions,
  DetectedPackage,
  InstallationPlan,
  PackageJsonUpdate,
  ConflictResolution,
  InstallationResult,
} from './package/PackageInstallationManager';

// UI Component Generator
export { UIComponentGenerator } from './package/UIComponentGenerator';
export type {
  UIGeneratorOptions,
  GeneratedUI,
  PackageSearchUIConfig,
  InstallDialogConfig,
  DependencyTreeConfig,
} from './package/UIComponentGenerator';

// Optimization - Bundle Analysis & Build Optimization
export { BundleAnalyzer, CodeSplittingGenerator } from './optimization';
export type {
  BundleStats,
  ModuleStats,
  ChunkStats,
  AssetStats,
  OptimizationSuggestion,
  AnalyzerConfig,
  SplittingStrategy,
  RouteConfig,
  ChunkConfig,
  SplittingOptions,
  GeneratedSplitting,
} from './optimization';
