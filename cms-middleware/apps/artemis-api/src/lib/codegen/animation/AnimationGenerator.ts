import type { AnyElement } from 'artemis-core';

/**
 * Animation easing types
 */
export type AnimationEasing =
  | 'linear'
  | 'ease'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | 'power1.in'
  | 'power1.out'
  | 'power1.inOut'
  | 'power2.in'
  | 'power2.out'
  | 'power2.inOut'
  | 'power3.in'
  | 'power3.out'
  | 'power3.inOut'
  | 'power4.in'
  | 'power4.out'
  | 'power4.inOut'
  | 'back.in'
  | 'back.out'
  | 'back.inOut'
  | 'elastic.in'
  | 'elastic.out'
  | 'elastic.inOut'
  | 'bounce.in'
  | 'bounce.out'
  | 'bounce.inOut';

/**
 * Animation property to animate
 */
export interface AnimationProperty {
  /** Property name (e.g., 'x', 'opacity', 'rotation') */
  name: string;
  /** Target value */
  to: string | number;
  /** Starting value (optional) */
  from?: string | number;
  /** Duration in seconds */
  duration?: number;
  /** Delay before animation starts */
  delay?: number;
  /** Easing function */
  easing?: AnimationEasing;
}

/**
 * Keyframe definition
 */
export interface Keyframe {
  /** Progress point (0-1) */
  progress: number;
  /** Properties at this keyframe */
  properties: Record<string, string | number>;
  /** Easing to next keyframe */
  easing?: AnimationEasing;
}

/**
 * Animation configuration
 */
export interface AnimationConfig {
  /** Animation name/id */
  name: string;
  /** Target element ID */
  elementId: string;
  /** Animation type */
  type: 'to' | 'from' | 'fromTo' | 'timeline' | 'keyframes';
  /** Properties to animate (for to/from/fromTo) */
  properties?: AnimationProperty[];
  /** Keyframes (for keyframes animation) */
  keyframes?: Keyframe[];
  /** Total duration in seconds */
  duration: number;
  /** Delay before animation starts */
  delay?: number;
  /** Easing function */
  easing?: AnimationEasing;
  /** Repeat count (-1 for infinite) */
  repeat?: number;
  /** Reverse animation on repeat */
  yoyo?: boolean;
  /** Pause animation initially */
  paused?: boolean;
  /** Callback functions */
  callbacks?: {
    onStart?: string;
    onUpdate?: string;
    onComplete?: string;
  };
}

/**
 * Timeline animation
 */
export interface TimelineConfig {
  /** Timeline name */
  name: string;
  /** Timeline animations */
  animations: Array<AnimationConfig & { position?: string | number }>;
  /** Repeat entire timeline */
  repeat?: number;
  /** Pause timeline initially */
  paused?: boolean;
}

/**
 * Generated animation code
 */
export interface GeneratedAnimation {
  /** Generated JavaScript/TypeScript code */
  code: string;
  /** Dependencies needed */
  dependencies: Array<{ name: string; version: string }>;
  /** HTML attributes to add to element */
  htmlAttributes?: Record<string, string>;
}

/**
 * Animation code generator
 * Generates GSAP animation code from animation configurations
 */
export class AnimationGenerator {
  private library: 'gsap' | 'framer-motion' | 'css';

  constructor(options: { library?: 'gsap' | 'framer-motion' | 'css'; typescript?: boolean } = {}) {
    this.library = options.library || 'gsap';
  }

  /**
   * Generate animation code for single animation
   */
  generateAnimation(config: AnimationConfig): GeneratedAnimation {
    switch (this.library) {
      case 'gsap':
        return this.generateGSAP(config);
      case 'framer-motion':
        return this.generateFramerMotion(config);
      case 'css':
        return this.generateCSS(config);
      default:
        return this.generateGSAP(config);
    }
  }

  /**
   * Generate timeline animation code
   */
  generateTimeline(config: TimelineConfig): GeneratedAnimation {
    switch (this.library) {
      case 'gsap':
        return this.generateGSAPTimeline(config);
      case 'framer-motion':
        return this.generateFramerMotionSequence(config);
      case 'css':
        return this.generateCSSKeyframes(config);
      default:
        return this.generateGSAPTimeline(config);
    }
  }

  /**
   * Generate animation code from element
   */
  generateFromElement(element: AnyElement, animationName: string = 'fadeIn'): GeneratedAnimation {
    // Create default animation based on element transform
    const config: AnimationConfig = {
      name: animationName,
      elementId: element.id,
      type: 'from',
      duration: 1,
      easing: 'power2.out',
      properties: [
        { name: 'opacity', from: 0, to: 1 },
        { name: 'y', from: 50, to: 0 },
      ],
    };

    return this.generateAnimation(config);
  }

  /**
   * Generate GSAP animation code
   */
  private generateGSAP(config: AnimationConfig): GeneratedAnimation {
    const selector = `#${config.elementId}`;
    let code = '';

    // Build properties object
    const props = this.buildGSAPProperties(config);

    switch (config.type) {
      case 'to':
        code = `gsap.to("${selector}", ${JSON.stringify(props, null, 2)});`;
        break;
      case 'from':
        code = `gsap.from("${selector}", ${JSON.stringify(props, null, 2)});`;
        break;
      case 'fromTo':
        const fromProps = this.buildGSAPFromProperties(config);
        code = `gsap.fromTo("${selector}", ${JSON.stringify(fromProps, null, 2)}, ${JSON.stringify(props, null, 2)});`;
        break;
      case 'keyframes':
        if (config.keyframes) {
          const keyframeProps = this.buildGSAPKeyframes(config.keyframes);
          code = `gsap.to("${selector}", {\n  keyframes: ${JSON.stringify(keyframeProps, null, 2)},\n  duration: ${config.duration}\n});`;
        }
        break;
    }

    return {
      code,
      dependencies: [{ name: 'gsap', version: '^3.12.0' }],
    };
  }

  /**
   * Build GSAP properties object
   */
  private buildGSAPProperties(config: AnimationConfig): Record<string, any> {
    const props: Record<string, any> = {
      duration: config.duration,
    };

    if (config.delay) props.delay = config.delay;
    if (config.easing) props.ease = config.easing;
    if (config.repeat !== undefined) props.repeat = config.repeat;
    if (config.yoyo) props.yoyo = true;
    if (config.paused) props.paused = true;

    // Add animated properties
    if (config.properties) {
      for (const prop of config.properties) {
        props[prop.name] = prop.to;
      }
    }

    // Add callbacks
    if (config.callbacks) {
      if (config.callbacks.onStart) props.onStart = `() => ${config.callbacks.onStart}`;
      if (config.callbacks.onUpdate) props.onUpdate = `() => ${config.callbacks.onUpdate}`;
      if (config.callbacks.onComplete) props.onComplete = `() => ${config.callbacks.onComplete}`;
    }

    return props;
  }

  /**
   * Build GSAP from properties
   */
  private buildGSAPFromProperties(config: AnimationConfig): Record<string, any> {
    const props: Record<string, any> = {};

    if (config.properties) {
      for (const prop of config.properties) {
        if (prop.from !== undefined) {
          props[prop.name] = prop.from;
        }
      }
    }

    return props;
  }

  /**
   * Build GSAP keyframes array
   */
  private buildGSAPKeyframes(keyframes: Keyframe[]): any[] {
    return keyframes.map(kf => ({
      ...kf.properties,
      ease: kf.easing || 'linear',
    }));
  }

  /**
   * Generate GSAP timeline
   */
  private generateGSAPTimeline(config: TimelineConfig): GeneratedAnimation {
    let code = `const ${config.name} = gsap.timeline({\n`;
    
    if (config.repeat !== undefined) {
      code += `  repeat: ${config.repeat},\n`;
    }
    if (config.paused) {
      code += `  paused: true,\n`;
    }
    code += `});\n\n`;

    // Add animations to timeline
    for (const anim of config.animations) {
      const selector = `#${anim.elementId}`;
      const props = this.buildGSAPProperties(anim);
      const position = anim.position !== undefined ? `, "${anim.position}"` : '';

      switch (anim.type) {
        case 'to':
          code += `${config.name}.to("${selector}", ${JSON.stringify(props, null, 2)}${position});\n`;
          break;
        case 'from':
          code += `${config.name}.from("${selector}", ${JSON.stringify(props, null, 2)}${position});\n`;
          break;
      }
    }

    return {
      code,
      dependencies: [{ name: 'gsap', version: '^3.12.0' }],
    };
  }

  /**
   * Generate Framer Motion animation
   */
  private generateFramerMotion(config: AnimationConfig): GeneratedAnimation {
    const variants: Record<string, any> = {
      initial: {},
      animate: {},
    };

    if (config.properties) {
      for (const prop of config.properties) {
        if (prop.from !== undefined) {
          variants.initial[prop.name] = prop.from;
        }
        variants.animate[prop.name] = prop.to;
      }
    }

    variants.animate.transition = {
      duration: config.duration,
      ease: this.mapEasingToFramerMotion(config.easing || 'ease'),
    };

    if (config.delay) {
      variants.animate.transition.delay = config.delay;
    }

    const code = `const variants = ${JSON.stringify(variants, null, 2)};\n\n` +
                 `<motion.div\n` +
                 `  variants={variants}\n` +
                 `  initial="initial"\n` +
                 `  animate="animate"\n` +
                 `/>`;

    return {
      code,
      dependencies: [{ name: 'framer-motion', version: '^10.16.0' }],
    };
  }

  /**
   * Generate Framer Motion sequence
   */
  private generateFramerMotionSequence(config: TimelineConfig): GeneratedAnimation {
    let code = `const sequence = [\n`;

    for (const anim of config.animations) {
      const variants: Record<string, any> = {};
      
      if (anim.properties) {
        for (const prop of anim.properties) {
          variants[prop.name] = prop.to;
        }
      }

      code += `  ${JSON.stringify(variants)},\n`;
    }

    code += `];\n`;

    return {
      code,
      dependencies: [{ name: 'framer-motion', version: '^10.16.0' }],
    };
  }

  /**
   * Generate CSS animation
   */
  private generateCSS(config: AnimationConfig): GeneratedAnimation {
    const animationName = config.name;
    let css = `@keyframes ${animationName} {\n`;

    if (config.type === 'from' || config.type === 'fromTo') {
      css += `  0% {\n`;
      if (config.properties) {
        for (const prop of config.properties) {
          if (prop.from !== undefined) {
            css += `    ${this.mapPropertyToCSSName(prop.name)}: ${prop.from};\n`;
          }
        }
      }
      css += `  }\n`;
    }

    css += `  100% {\n`;
    if (config.properties) {
      for (const prop of config.properties) {
        css += `    ${this.mapPropertyToCSSName(prop.name)}: ${prop.to};\n`;
      }
    }
    css += `  }\n`;
    css += `}\n\n`;

    css += `.${animationName} {\n`;
    css += `  animation: ${animationName} ${config.duration}s ${config.easing || 'ease'}`;
    if (config.delay) css += ` ${config.delay}s`;
    if (config.repeat === -1) {
      css += ` infinite`;
    } else if (config.repeat) {
      css += ` ${config.repeat}`;
    }
    css += `;\n`;
    css += `}\n`;

    return {
      code: css,
      dependencies: [],
      htmlAttributes: { class: animationName },
    };
  }

  /**
   * Generate CSS keyframes animation
   */
  private generateCSSKeyframes(config: TimelineConfig): GeneratedAnimation {
    let css = `@keyframes ${config.name} {\n`;

    // Calculate duration for each animation in timeline
    let totalDuration = 0;
    for (const anim of config.animations) {
      totalDuration += anim.duration;
    }

    let currentProgress = 0;
    for (const anim of config.animations) {
      const progress = Math.round((currentProgress / totalDuration) * 100);
      
      css += `  ${progress}% {\n`;
      if (anim.properties) {
        for (const prop of anim.properties) {
          css += `    ${this.mapPropertyToCSSName(prop.name)}: ${prop.to};\n`;
        }
      }
      css += `  }\n`;

      currentProgress += anim.duration;
    }

    css += `}\n\n`;

    css += `.${config.name} {\n`;
    css += `  animation: ${config.name} ${totalDuration}s ease`;
    if (config.repeat === -1) {
      css += ` infinite`;
    } else if (config.repeat) {
      css += ` ${config.repeat}`;
    }
    css += `;\n`;
    css += `}\n`;

    return {
      code: css,
      dependencies: [],
      htmlAttributes: { class: config.name },
    };
  }

  /**
   * Map property name to CSS property name
   */
  private mapPropertyToCSSName(prop: string): string {
    const map: Record<string, string> = {
      x: 'transform: translateX',
      y: 'transform: translateY',
      rotation: 'transform: rotate',
      scale: 'transform: scale',
      opacity: 'opacity',
    };

    return map[prop] || prop;
  }

  /**
   * Map easing to Framer Motion easing
   */
  private mapEasingToFramerMotion(easing: string): string {
    const map: Record<string, string> = {
      linear: 'linear',
      'ease': 'easeInOut',
      'ease-in': 'easeIn',
      'ease-out': 'easeOut',
      'ease-in-out': 'easeInOut',
    };

    return map[easing] || 'easeInOut';
  }

  /**
   * Get common preset animations
   */
  static getPresetAnimation(preset: 'fadeIn' | 'fadeOut' | 'slideUp' | 'slideDown' | 'scaleIn' | 'scaleOut', elementId: string): AnimationConfig {
    const presets: Record<string, AnimationConfig> = {
      fadeIn: {
        name: 'fadeIn',
        elementId,
        type: 'from',
        duration: 0.6,
        easing: 'power2.out',
        properties: [{ name: 'opacity', from: 0, to: 1 }],
      },
      fadeOut: {
        name: 'fadeOut',
        elementId,
        type: 'to',
        duration: 0.6,
        easing: 'power2.in',
        properties: [{ name: 'opacity', from: 1, to: 0 }],
      },
      slideUp: {
        name: 'slideUp',
        elementId,
        type: 'from',
        duration: 0.6,
        easing: 'power2.out',
        properties: [
          { name: 'y', from: 50, to: 0 },
          { name: 'opacity', from: 0, to: 1 },
        ],
      },
      slideDown: {
        name: 'slideDown',
        elementId,
        type: 'from',
        duration: 0.6,
        easing: 'power2.out',
        properties: [
          { name: 'y', from: -50, to: 0 },
          { name: 'opacity', from: 0, to: 1 },
        ],
      },
      scaleIn: {
        name: 'scaleIn',
        elementId,
        type: 'from',
        duration: 0.6,
        easing: 'back.out',
        properties: [
          { name: 'scale', from: 0, to: 1 },
          { name: 'opacity', from: 0, to: 1 },
        ],
      },
      scaleOut: {
        name: 'scaleOut',
        elementId,
        type: 'to',
        duration: 0.6,
        easing: 'back.in',
        properties: [
          { name: 'scale', from: 1, to: 0 },
          { name: 'opacity', from: 1, to: 0 },
        ],
      },
    };

    return presets[preset] || presets.fadeIn;
  }
}
