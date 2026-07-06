/**
 * Shader Library Index
 * Exports all built-in shaders
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

export * from './distortion';
export * from './color';
export * from './blur';
export * from './post-processing';
export * from './3d';

import { DistortionShaders } from './distortion';
import { ColorShaders } from './color';
import { BlurShaders } from './blur';
import { PostProcessingShaders } from './post-processing';
import { ThreeDShaders } from './3d';

// All built-in shaders combined
export const AllShaders = [
  ...DistortionShaders,
  ...ColorShaders,
  ...BlurShaders,
  ...PostProcessingShaders,
  ...ThreeDShaders,
];

// Shader count: 34 shaders total
// - Distortion: 5 (Wave, Ripple, Swirl, Pixelate, Glitch)
// - Color: 5 (Grayscale, Sepia, Invert, Hue Shift, Saturation)
// - Blur: 8 (Gaussian, Box, Radial, Motion, Zoom, Directional, Bokeh, Tilt-Shift)
// - Post-Processing: 10 (Bloom, Vignette, Chromatic Aberration, Film Grain, Scanlines, God Rays, Lens Distortion, Color Grading, Sharpen, Edge Detection)
// - 3D: 6 (Phong Lighting, Normal Mapping, Cel Shading, Rim Lighting, Matcap, Reflection Mapping)
