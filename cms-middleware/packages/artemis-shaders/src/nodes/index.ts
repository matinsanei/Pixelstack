/**
 * Node Templates Index
 * Exports all shader node templates
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

export * from './templates/input-nodes';
export * from './templates/math-nodes';
export * from './templates/vector-nodes';
export * from './templates/texture-nodes';
export * from './templates/color-nodes';
export * from './templates/output-node';

import { InputNodes } from './templates/input-nodes';
import { MathNodes } from './templates/math-nodes';
import { VectorNodes } from './templates/vector-nodes';
import { TextureNodes } from './templates/texture-nodes';
import { ColorNodes } from './templates/color-nodes';
import { OutputNodes } from './templates/output-node';

// All node templates combined
export const AllNodeTemplates = [
  ...InputNodes,
  ...MathNodes,
  ...VectorNodes,
  ...TextureNodes,
  ...ColorNodes,
  ...OutputNodes,
];

// Node count: 52 nodes total
// - Input: 4 (Texture, Color, Float, Time)
// - Math: 16 (Add, Subtract, Multiply, Divide, Mix, Power, Sqrt, Abs, Clamp, Floor, Ceil, Fract, Mod, Min, Max, Step)
// - Vector: 10 (Combine RGB, Split RGB, Dot, Cross, Normalize, Length, Distance, Reflect, Refract, Combine Vec2)
// - Texture: 8 (UV Transform, Perlin Noise, Gradient, Voronoi, Checker, Grid, Polar, Simplex Noise)
// - Color: 8 (RGB to HSV, HSV to RGB, Hue Shift, Saturation, Brightness, Contrast, Color Mix, Invert)
// - Output: 1 (Fragment Color)

