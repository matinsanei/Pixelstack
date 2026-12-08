/**
 * Keyframe Animation System
 * Timeline-based animation editor similar to After Effects
 * 
 * Features:
 * - Keyframe creation and management
 * - Easing curve support (linear, ease, custom bezier)
 * - Layer-based animation
 * - Timeline scrubbing
 * - Code generation (CSS, GSAP, Framer Motion)
 */

export type EasingType = 
  | 'linear'
  | 'ease'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | 'cubic-bezier';

export type AnimatableProperty =
  | 'x' | 'y' | 'z'
  | 'scaleX' | 'scaleY' | 'scale'
  | 'rotate' | 'rotateX' | 'rotateY' | 'rotateZ'
  | 'opacity'
  | 'width' | 'height'
  | 'backgroundColor' | 'color'
  | 'borderRadius'
  | 'skewX' | 'skewY';

export interface CubicBezier {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Keyframe {
  id: string;
  time: number; // in seconds
  property: AnimatableProperty;
  value: number | string;
  easing: EasingType;
  cubicBezier?: CubicBezier;
}

export interface AnimationLayer {
  id: string;
  name: string;
  elementId: string;
  keyframes: Keyframe[];
  visible: boolean;
  locked: boolean;
}

export interface Timeline {
  id: string;
  name: string;
  duration: number; // in seconds
  layers: AnimationLayer[];
  currentTime: number;
  fps: number; // frames per second
}

export interface GeneratedAnimation {
  css: string;
  gsap: string;
  framerMotion: string;
}

/**
 * Timeline Animation Editor
 * Manages keyframe-based animations with timeline controls
 */
export class TimelineEditor {
  private timeline: Timeline;

  constructor(name: string = 'Animation Timeline', duration: number = 5) {
    this.timeline = {
      id: this.generateId(),
      name,
      duration,
      layers: [],
      currentTime: 0,
      fps: 60,
    };
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Add new animation layer
   */
  addLayer(elementId: string, name?: string): AnimationLayer {
    const layer: AnimationLayer = {
      id: this.generateId(),
      name: name || `Layer ${this.timeline.layers.length + 1}`,
      elementId,
      keyframes: [],
      visible: true,
      locked: false,
    };

    this.timeline.layers.push(layer);
    return layer;
  }

  /**
   * Remove layer
   */
  removeLayer(layerId: string): boolean {
    const index = this.timeline.layers.findIndex(l => l.id === layerId);
    if (index === -1) return false;

    this.timeline.layers.splice(index, 1);
    return true;
  }

  /**
   * Add keyframe to layer
   */
  addKeyframe(
    layerId: string,
    time: number,
    property: AnimatableProperty,
    value: number | string,
    easing: EasingType = 'ease',
    cubicBezier?: CubicBezier
  ): Keyframe | null {
    const layer = this.timeline.layers.find(l => l.id === layerId);
    if (!layer || layer.locked) return null;

    if (time < 0 || time > this.timeline.duration) {
      throw new Error(`Time ${time}s is out of timeline bounds (0-${this.timeline.duration}s)`);
    }

    const keyframe: Keyframe = {
      id: this.generateId(),
      time,
      property,
      value,
      easing,
      cubicBezier,
    };

    layer.keyframes.push(keyframe);
    
    // Sort keyframes by time
    layer.keyframes.sort((a, b) => a.time - b.time);

    return keyframe;
  }

  /**
   * Update keyframe
   */
  updateKeyframe(
    layerId: string,
    keyframeId: string,
    updates: Partial<Omit<Keyframe, 'id'>>
  ): boolean {
    const layer = this.timeline.layers.find(l => l.id === layerId);
    if (!layer || layer.locked) return false;

    const keyframe = layer.keyframes.find(k => k.id === keyframeId);
    if (!keyframe) return false;

    Object.assign(keyframe, updates);

    // Re-sort if time changed
    if (updates.time !== undefined) {
      layer.keyframes.sort((a, b) => a.time - b.time);
    }

    return true;
  }

  /**
   * Delete keyframe
   */
  deleteKeyframe(layerId: string, keyframeId: string): boolean {
    const layer = this.timeline.layers.find(l => l.id === layerId);
    if (!layer || layer.locked) return false;

    const index = layer.keyframes.findIndex(k => k.id === keyframeId);
    if (index === -1) return false;

    layer.keyframes.splice(index, 1);
    return true;
  }

  /**
   * Get keyframes at specific time
   */
  getKeyframesAtTime(time: number): Map<string, Keyframe[]> {
    const result = new Map<string, Keyframe[]>();

    for (const layer of this.timeline.layers) {
      if (!layer.visible) continue;

      const keyframes = layer.keyframes.filter(k => k.time === time);
      if (keyframes.length > 0) {
        result.set(layer.id, keyframes);
      }
    }

    return result;
  }

  /**
   * Get interpolated values at specific time
   */
  getValuesAtTime(time: number): Map<string, Record<string, number | string>> {
    const result = new Map<string, Record<string, number | string>>();

    for (const layer of this.timeline.layers) {
      if (!layer.visible) continue;

      const values: Record<string, number | string> = {};

      // Group keyframes by property
      const propertiesMap = new Map<AnimatableProperty, Keyframe[]>();
      for (const kf of layer.keyframes) {
        if (!propertiesMap.has(kf.property)) {
          propertiesMap.set(kf.property, []);
        }
        propertiesMap.get(kf.property)!.push(kf);
      }

      // Interpolate each property
      for (const [property, keyframes] of propertiesMap) {
        const value = this.interpolateProperty(keyframes, time);
        if (value !== null) {
          values[property] = value;
        }
      }

      if (Object.keys(values).length > 0) {
        result.set(layer.elementId, values);
      }
    }

    return result;
  }

  /**
   * Interpolate property value at specific time
   */
  private interpolateProperty(keyframes: Keyframe[], time: number): number | string | null {
    if (keyframes.length === 0) return null;

    // Sort by time
    const sorted = [...keyframes].sort((a, b) => a.time - b.time);

    // If time is before first keyframe
    if (sorted.length > 0 && time <= sorted[0]!.time) {
      return sorted[0]!.value;
    }

    // If time is after last keyframe
    if (sorted.length > 0 && time >= sorted[sorted.length - 1]!.time) {
      return sorted[sorted.length - 1]!.value;
    }

    // Find surrounding keyframes
    let startKf: Keyframe | null = null;
    let endKf: Keyframe | null = null;

    for (let i = 0; i < sorted.length - 1; i++) {
      const current = sorted[i];
      const next = sorted[i + 1];
      if (current && next && time >= current.time && time <= next.time) {
        startKf = current;
        endKf = next;
        break;
      }
    }

    if (!startKf || !endKf) return null;

    // If values are strings (like colors), return start value
    if (typeof startKf.value === 'string') {
      return startKf.value;
    }

    // Interpolate numeric values
    const startValue = startKf.value as number;
    const endValue = endKf.value as number;
    const duration = endKf.time - startKf.time;
    const progress = (time - startKf.time) / duration;

    // Apply easing
    const easedProgress = this.applyEasing(progress, endKf.easing, endKf.cubicBezier);

    return startValue + (endValue - startValue) * easedProgress;
  }

  /**
   * Apply easing function to progress
   */
  private applyEasing(
    t: number,
    easing: EasingType,
    cubicBezier?: CubicBezier
  ): number {
    // Clamp to [0, 1]
    t = Math.max(0, Math.min(1, t));

    switch (easing) {
      case 'linear':
        return t;

      case 'ease':
        return this.cubicBezierEasing(0.25, 0.1, 0.25, 1, t);

      case 'ease-in':
        return this.cubicBezierEasing(0.42, 0, 1, 1, t);

      case 'ease-out':
        return this.cubicBezierEasing(0, 0, 0.58, 1, t);

      case 'ease-in-out':
        return this.cubicBezierEasing(0.42, 0, 0.58, 1, t);

      case 'cubic-bezier':
        if (!cubicBezier) return t;
        return this.cubicBezierEasing(
          cubicBezier.x1,
          cubicBezier.y1,
          cubicBezier.x2,
          cubicBezier.y2,
          t
        );

      default:
        return t;
    }
  }

  /**
   * Cubic bezier easing calculation
   * Based on: https://github.com/gre/bezier-easing
   */
  private cubicBezierEasing(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    t: number
  ): number {
    // Simple approximation using Newton-Raphson method
    const epsilon = 0.001;
    const maxIterations = 10;

    let currentT = t;
    for (let i = 0; i < maxIterations; i++) {
      const currentX = this.bezierX(currentT, x1, x2);
      const diff = currentX - t;

      if (Math.abs(diff) < epsilon) break;

      const derivative = this.bezierXDerivative(currentT, x1, x2);
      if (Math.abs(derivative) < epsilon) break;

      currentT -= diff / derivative;
    }

    return this.bezierY(currentT, y1, y2);
  }

  private bezierX(t: number, x1: number, x2: number): number {
    return 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
  }

  private bezierY(t: number, y1: number, y2: number): number {
    return 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
  }

  private bezierXDerivative(t: number, x1: number, x2: number): number {
    return 3 * (1 - t) * (1 - t) * x1 + 6 * (1 - t) * t * (x2 - x1) + 3 * t * t * (1 - x2);
  }

  /**
   * Set timeline playhead position
   */
  setCurrentTime(time: number): void {
    this.timeline.currentTime = Math.max(0, Math.min(this.timeline.duration, time));
  }

  /**
   * Get timeline duration
   */
  getDuration(): number {
    return this.timeline.duration;
  }

  /**
   * Set timeline duration
   */
  setDuration(duration: number): void {
    if (duration <= 0) {
      throw new Error('Duration must be positive');
    }
    this.timeline.duration = duration;
  }

  /**
   * Get timeline data
   */
  getTimeline(): Timeline {
    return { ...this.timeline };
  }

  /**
   * Get all layers
   */
  getLayers(): AnimationLayer[] {
    return [...this.timeline.layers];
  }

  /**
   * Toggle layer visibility
   */
  toggleLayerVisibility(layerId: string): boolean {
    const layer = this.timeline.layers.find(l => l.id === layerId);
    if (!layer) return false;

    layer.visible = !layer.visible;
    return true;
  }

  /**
   * Toggle layer lock
   */
  toggleLayerLock(layerId: string): boolean {
    const layer = this.timeline.layers.find(l => l.id === layerId);
    if (!layer) return false;

    layer.locked = !layer.locked;
    return true;
  }

  /**
   * Generate CSS @keyframes animation
   */
  generateCSS(layerId: string, animationName?: string): string {
    const layer = this.timeline.layers.find(l => l.id === layerId);
    if (!layer) return '';

    const name = animationName || `animation-${layer.id}`;
    const keyframes = layer.keyframes;

    if (keyframes.length === 0) return '';

    // Group keyframes by time
    const timeMap = new Map<number, Keyframe[]>();
    for (const kf of keyframes) {
      if (!timeMap.has(kf.time)) {
        timeMap.set(kf.time, []);
      }
      timeMap.get(kf.time)!.push(kf);
    }

    // Sort times
    const times = Array.from(timeMap.keys()).sort((a, b) => a - b);

    let css = `@keyframes ${name} {\n`;

    for (const time of times) {
      const percentage = (time / this.timeline.duration) * 100;
      const kfs = timeMap.get(time)!;

      css += `  ${percentage.toFixed(2)}% {\n`;

      for (const kf of kfs) {
        const cssProperty = this.toCSSProperty(kf.property);
        const cssValue = this.toCSSValue(kf.property, kf.value);
        css += `    ${cssProperty}: ${cssValue};\n`;
      }

      css += `  }\n`;
    }

    css += `}\n\n`;
    css += `.${layer.elementId} {\n`;
    css += `  animation: ${name} ${this.timeline.duration}s;\n`;
    css += `}\n`;

    return css;
  }

  /**
   * Generate GSAP timeline code
   */
  generateGSAP(layerId: string): string {
    const layer = this.timeline.layers.find(l => l.id === layerId);
    if (!layer || layer.keyframes.length === 0) return '';

    let code = `const tl = gsap.timeline();\n\n`;

    // Group keyframes by property
    const propertyMap = new Map<AnimatableProperty, Keyframe[]>();
    for (const kf of layer.keyframes) {
      if (!propertyMap.has(kf.property)) {
        propertyMap.set(kf.property, []);
      }
      propertyMap.get(kf.property)!.push(kf);
    }

    // Generate GSAP tweens for each property
    for (const [property, keyframes] of propertyMap) {
      const sorted = [...keyframes].sort((a, b) => a.time - b.time);

      for (let i = 0; i < sorted.length - 1; i++) {
        const start = sorted[i];
        const end = sorted[i + 1];
        if (!start || !end) continue;
        
        const duration = end.time - start.time;

        const gsapProperty = this.toGSAPProperty(property);
        const easing = this.toGSAPEasing(end.easing, end.cubicBezier);

        code += `tl.to("#${layer.elementId}", {\n`;
        code += `  ${gsapProperty}: ${end.value},\n`;
        code += `  duration: ${duration},\n`;
        code += `  ease: "${easing}"\n`;
        code += `}, ${start.time});\n\n`;
      }
    }

    return code;
  }

  /**
   * Generate Framer Motion variants
   */
  generateFramerMotion(layerId: string): string {
    const layer = this.timeline.layers.find(l => l.id === layerId);
    if (!layer || layer.keyframes.length === 0) return '';

    // Get first and last state
    const firstTime = Math.min(...layer.keyframes.map(k => k.time));
    const lastTime = Math.max(...layer.keyframes.map(k => k.time));

    const firstValues = this.getValuesAtTime(firstTime).get(layer.elementId) || {};
    const lastValues = this.getValuesAtTime(lastTime).get(layer.elementId) || {};

    let code = `const variants = {\n`;
    code += `  initial: {\n`;
    for (const [prop, value] of Object.entries(firstValues)) {
      code += `    ${prop}: ${typeof value === 'string' ? `"${value}"` : value},\n`;
    }
    code += `  },\n`;
    code += `  animate: {\n`;
    for (const [prop, value] of Object.entries(lastValues)) {
      code += `    ${prop}: ${typeof value === 'string' ? `"${value}"` : value},\n`;
    }
    code += `  },\n`;
    code += `};\n\n`;
    code += `const transition = {\n`;
    code += `  duration: ${this.timeline.duration},\n`;
    code += `  ease: "easeInOut"\n`;
    code += `};\n\n`;
    code += `<motion.div\n`;
    code += `  variants={variants}\n`;
    code += `  initial="initial"\n`;
    code += `  animate="animate"\n`;
    code += `  transition={transition}\n`;
    code += `/>\n`;

    return code;
  }

  /**
   * Convert property to CSS property name
   */
  private toCSSProperty(property: AnimatableProperty): string {
    const map: Record<string, string> = {
      x: 'transform',
      y: 'transform',
      z: 'transform',
      scaleX: 'transform',
      scaleY: 'transform',
      scale: 'transform',
      rotate: 'transform',
      rotateX: 'transform',
      rotateY: 'transform',
      rotateZ: 'transform',
      skewX: 'transform',
      skewY: 'transform',
      opacity: 'opacity',
      width: 'width',
      height: 'height',
      backgroundColor: 'background-color',
      color: 'color',
      borderRadius: 'border-radius',
    };

    return map[property] || property;
  }

  /**
   * Convert value to CSS value string
   */
  private toCSSValue(property: AnimatableProperty, value: number | string): string {
    if (typeof value === 'string') return value;

    const transformProps = ['x', 'y', 'z', 'rotate', 'rotateX', 'rotateY', 'rotateZ', 'skewX', 'skewY'];
    const scaleProps = ['scale', 'scaleX', 'scaleY'];
    const pixelProps = ['width', 'height', 'borderRadius'];

    if (transformProps.includes(property)) {
      if (property === 'x') return `translateX(${value}px)`;
      if (property === 'y') return `translateY(${value}px)`;
      if (property === 'z') return `translateZ(${value}px)`;
      return `${property}(${value}deg)`;
    }

    if (scaleProps.includes(property)) {
      return `${property}(${value})`;
    }

    if (pixelProps.includes(property)) {
      return `${value}px`;
    }

    if (property === 'opacity') {
      return `${value}`;
    }

    return `${value}`;
  }

  /**
   * Convert property to GSAP property name
   */
  private toGSAPProperty(property: AnimatableProperty): string {
    return property;
  }

  /**
   * Convert easing to GSAP easing string
   */
  private toGSAPEasing(easing: EasingType, cubicBezier?: CubicBezier): string {
    const map: Record<string, string> = {
      linear: 'none',
      ease: 'power1.inOut',
      'ease-in': 'power1.in',
      'ease-out': 'power1.out',
      'ease-in-out': 'power1.inOut',
    };

    if (easing === 'cubic-bezier' && cubicBezier) {
      return `cubic-bezier(${cubicBezier.x1}, ${cubicBezier.y1}, ${cubicBezier.x2}, ${cubicBezier.y2})`;
    }

    return map[easing] || 'none';
  }

  /**
   * Export timeline as JSON
   */
  exportJSON(): string {
    return JSON.stringify(this.timeline, null, 2);
  }

  /**
   * Import timeline from JSON
   */
  importJSON(json: string): boolean {
    try {
      const data = JSON.parse(json);
      
      // Validate structure
      if (!data.id || !data.name || typeof data.duration !== 'number') {
        return false;
      }

      this.timeline = data;
      return true;
    } catch {
      return false;
    }
  }
}
