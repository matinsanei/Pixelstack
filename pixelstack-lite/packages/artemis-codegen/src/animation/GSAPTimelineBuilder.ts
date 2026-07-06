/**
 * GSAP Timeline Builder UI
 * رابط بصری برای ساخت timeline های GSAP با کشیدن و رها کردن
 */

export interface GSAPTimelineLayer {
  id: string;
  name: string;
  target: string;
  properties: Record<string, any>;
  duration: number;
  delay: number;
  ease: string;
  position: string | number;
  stagger?: number;
}

export interface GSAPScrollTriggerConfig {
  trigger: string;
  start: string;
  end: string;
  scrub: boolean | number;
  pin: boolean;
  markers: boolean;
  toggleActions: string;
}

export interface GSAPTimelineConfig {
  id: string;
  name: string;
  layers: GSAPTimelineLayer[];
  duration: number;
  repeat: number;
  yoyo: boolean;
  scrollTrigger?: GSAPScrollTriggerConfig;
  paused: boolean;
}

export interface GSAPCodeOutput {
  imports: string[];
  timeline: string;
  scrollTrigger?: string;
}

/**
 * کلاس اصلی GSAP Timeline Builder
 */
export class GSAPTimelineBuilder {
  private timelines: Map<string, GSAPTimelineConfig>;
  private currentTimeline: string | null;

  constructor() {
    this.timelines = new Map();
    this.currentTimeline = null;
  }

  /**
   * ایجاد timeline جدید
   */
  createTimeline(name: string, config?: Partial<GSAPTimelineConfig>): GSAPTimelineConfig {
    const id = this.generateId();
    const timeline: GSAPTimelineConfig = {
      id,
      name,
      layers: [],
      duration: 1,
      repeat: 0,
      yoyo: false,
      paused: false,
      ...config,
    };

    this.timelines.set(id, timeline);
    this.currentTimeline = id;
    return timeline;
  }

  /**
   * دریافت timeline بر اساس ID
   */
  getTimeline(id: string): GSAPTimelineConfig | undefined {
    return this.timelines.get(id);
  }

  /**
   * دریافت همه timeline ها
   */
  getAllTimelines(): GSAPTimelineConfig[] {
    return Array.from(this.timelines.values());
  }

  /**
   * حذف timeline
   */
  deleteTimeline(id: string): boolean {
    if (this.currentTimeline === id) {
      this.currentTimeline = null;
    }
    return this.timelines.delete(id);
  }

  /**
   * تنظیم timeline فعال
   */
  setCurrentTimeline(id: string): void {
    if (this.timelines.has(id)) {
      this.currentTimeline = id;
    }
  }

  /**
   * اضافه کردن layer به timeline فعال
   */
  addLayer(layer: Omit<GSAPTimelineLayer, 'id'>): GSAPTimelineLayer | null {
    if (!this.currentTimeline) return null;

    const timeline = this.timelines.get(this.currentTimeline);
    if (!timeline) return null;

    const newLayer: GSAPTimelineLayer = {
      ...layer,
      id: this.generateId(),
    };

    timeline.layers.push(newLayer);
    this.updateTimelineDuration(this.currentTimeline);
    return newLayer;
  }

  /**
   * به‌روزرسانی layer
   */
  updateLayer(timelineId: string, layerId: string, updates: Partial<GSAPTimelineLayer>): boolean {
    const timeline = this.timelines.get(timelineId);
    if (!timeline) return false;

    const layerIndex = timeline.layers.findIndex(l => l.id === layerId);
    if (layerIndex === -1) return false;

    timeline.layers[layerIndex] = {
      ...timeline.layers[layerIndex],
      ...updates,
    };

    this.updateTimelineDuration(timelineId);
    return true;
  }

  /**
   * حذف layer
   */
  deleteLayer(timelineId: string, layerId: string): boolean {
    const timeline = this.timelines.get(timelineId);
    if (!timeline) return false;

    const initialLength = timeline.layers.length;
    timeline.layers = timeline.layers.filter(l => l.id !== layerId);

    if (timeline.layers.length < initialLength) {
      this.updateTimelineDuration(timelineId);
      return true;
    }
    return false;
  }

  /**
   * تغییر ترتیب layer ها
   */
  reorderLayers(timelineId: string, layerIds: string[]): boolean {
    const timeline = this.timelines.get(timelineId);
    if (!timeline) return false;

    const reorderedLayers: GSAPTimelineLayer[] = [];
    for (const id of layerIds) {
      const layer = timeline.layers.find(l => l.id === id);
      if (layer) {
        reorderedLayers.push(layer);
      }
    }

    if (reorderedLayers.length === timeline.layers.length) {
      timeline.layers = reorderedLayers;
      return true;
    }
    return false;
  }

  /**
   * اضافه کردن ScrollTrigger به timeline
   */
  addScrollTrigger(timelineId: string, config: GSAPScrollTriggerConfig): boolean {
    const timeline = this.timelines.get(timelineId);
    if (!timeline) return false;

    timeline.scrollTrigger = config;
    return true;
  }

  /**
   * حذف ScrollTrigger از timeline
   */
  removeScrollTrigger(timelineId: string): boolean {
    const timeline = this.timelines.get(timelineId);
    if (!timeline) return false;

    delete timeline.scrollTrigger;
    return true;
  }

  /**
   * تولید کد GSAP از timeline
   */
  generateCode(timelineId: string): GSAPCodeOutput | null {
    const timeline = this.timelines.get(timelineId);
    if (!timeline) return null;

    const imports: string[] = ['gsap'];
    let code = `// ${timeline.name}\nconst ${this.toCamelCase(timeline.name)} = gsap.timeline({\n`;

    // Timeline config
    const config: string[] = [];
    if (timeline.repeat !== 0) config.push(`  repeat: ${timeline.repeat}`);
    if (timeline.yoyo) config.push(`  yoyo: true`);
    if (timeline.paused) config.push(`  paused: true`);
    
    code += config.join(',\n');
    code += config.length > 0 ? '\n});\n\n' : '});\n\n';

    // Generate layers
    for (const layer of timeline.layers) {
      const properties = this.formatProperties(layer.properties);
      const options = this.formatLayerOptions(layer);

      code += `${this.toCamelCase(timeline.name)}.to('${layer.target}', {\n`;
      code += properties;
      if (options) {
        code += ',\n' + options;
      }
      code += `\n}, '${layer.position}');\n\n`;
    }

    // ScrollTrigger
    let scrollTriggerCode: string | undefined;
    if (timeline.scrollTrigger) {
      imports.push('ScrollTrigger');
      scrollTriggerCode = this.generateScrollTriggerCode(timeline.scrollTrigger, this.toCamelCase(timeline.name));
    }

    return {
      imports,
      timeline: code,
      scrollTrigger: scrollTriggerCode,
    };
  }

  /**
   * تولید کد کامل با import ها
   */
  generateFullCode(timelineId: string): string | null {
    const output = this.generateCode(timelineId);
    if (!output) return null;

    let code = `import { ${output.imports.join(', ')} } from 'gsap';\n`;
    
    if (output.scrollTrigger) {
      code += `\ngsap.registerPlugin(ScrollTrigger);\n`;
    }

    code += '\n' + output.timeline;

    if (output.scrollTrigger) {
      code += '\n' + output.scrollTrigger;
    }

    return code;
  }

  /**
   * Export timeline به JSON
   */
  exportTimeline(timelineId: string): string | null {
    const timeline = this.timelines.get(timelineId);
    if (!timeline) return null;

    return JSON.stringify(timeline, null, 2);
  }

  /**
   * Import timeline از JSON
   */
  importTimeline(json: string): GSAPTimelineConfig | null {
    try {
      const timeline = JSON.parse(json) as GSAPTimelineConfig;
      
      // Validate structure
      if (!timeline.id || !timeline.name || !Array.isArray(timeline.layers)) {
        return null;
      }

      // Generate new ID to avoid conflicts
      const newId = this.generateId();
      timeline.id = newId;

      this.timelines.set(newId, timeline);
      this.currentTimeline = newId;
      return timeline;
    } catch (error) {
      return null;
    }
  }

  /**
   * کپی کردن timeline
   */
  duplicateTimeline(timelineId: string): GSAPTimelineConfig | null {
    const original = this.timelines.get(timelineId);
    if (!original) return null;

    const duplicate: GSAPTimelineConfig = {
      ...original,
      id: this.generateId(),
      name: `${original.name} (Copy)`,
      layers: original.layers.map(layer => ({
        ...layer,
        id: this.generateId(),
      })),
    };

    this.timelines.set(duplicate.id, duplicate);
    return duplicate;
  }

  /**
   * دریافت preset های easing
   */
  getEasingPresets(): Record<string, string[]> {
    return {
      'Power': ['power1', 'power2', 'power3', 'power4'],
      'Back': ['back', 'back.in', 'back.out', 'back.inOut'],
      'Elastic': ['elastic', 'elastic.in', 'elastic.out', 'elastic.inOut'],
      'Bounce': ['bounce', 'bounce.in', 'bounce.out', 'bounce.inOut'],
      'Circ': ['circ', 'circ.in', 'circ.out', 'circ.inOut'],
      'Expo': ['expo', 'expo.in', 'expo.out', 'expo.inOut'],
      'Sine': ['sine', 'sine.in', 'sine.out', 'sine.inOut'],
      'Custom': ['none', 'linear', 'steps(12)', 'custom'],
    };
  }

  /**
   * دریافت preset های animation معمول
   */
  getAnimationPresets(): Record<string, Partial<GSAPTimelineLayer>> {
    return {
      fadeIn: {
        name: 'Fade In',
        properties: { opacity: 1 },
        duration: 0.5,
        ease: 'power2.out',
        position: '0',
      },
      fadeOut: {
        name: 'Fade Out',
        properties: { opacity: 0 },
        duration: 0.5,
        ease: 'power2.in',
        position: '0',
      },
      slideInLeft: {
        name: 'Slide In Left',
        properties: { x: 0, opacity: 1 },
        duration: 0.6,
        ease: 'power3.out',
        position: '0',
      },
      slideInRight: {
        name: 'Slide In Right',
        properties: { x: 0, opacity: 1 },
        duration: 0.6,
        ease: 'power3.out',
        position: '0',
      },
      scaleIn: {
        name: 'Scale In',
        properties: { scale: 1, opacity: 1 },
        duration: 0.5,
        ease: 'back.out',
        position: '0',
      },
      rotateIn: {
        name: 'Rotate In',
        properties: { rotation: 0, opacity: 1 },
        duration: 0.7,
        ease: 'elastic.out',
        position: '0',
      },
    };
  }

  /**
   * محاسبه مدت کل timeline
   */
  private updateTimelineDuration(timelineId: string): void {
    const timeline = this.timelines.get(timelineId);
    if (!timeline) return;

    let maxDuration = 0;
    for (const layer of timeline.layers) {
      const layerEnd = this.calculateLayerEnd(layer);
      maxDuration = Math.max(maxDuration, layerEnd);
    }

    timeline.duration = maxDuration;
  }

  /**
   * محاسبه زمان پایان یک layer
   */
  private calculateLayerEnd(layer: GSAPTimelineLayer): number {
    let start = 0;
    
    if (typeof layer.position === 'number') {
      start = layer.position;
    } else if (typeof layer.position === 'string') {
      const match = layer.position.match(/^(\d+\.?\d*)$/);
      if (match) {
        start = parseFloat(match[1]);
      }
    }

    return start + layer.delay + layer.duration;
  }

  /**
   * فرمت کردن properties برای کد GSAP
   */
  private formatProperties(properties: Record<string, any>): string {
    const lines: string[] = [];
    for (const [key, value] of Object.entries(properties)) {
      if (typeof value === 'string') {
        lines.push(`  ${key}: '${value}'`);
      } else {
        lines.push(`  ${key}: ${value}`);
      }
    }
    return lines.join(',\n');
  }

  /**
   * فرمت کردن options layer (duration, ease, delay, stagger)
   */
  private formatLayerOptions(layer: GSAPTimelineLayer): string {
    const options: string[] = [];
    
    options.push(`  duration: ${layer.duration}`);
    options.push(`  ease: '${layer.ease}'`);
    
    if (layer.delay > 0) {
      options.push(`  delay: ${layer.delay}`);
    }
    
    if (layer.stagger) {
      options.push(`  stagger: ${layer.stagger}`);
    }

    return options.join(',\n');
  }

  /**
   * تولید کد ScrollTrigger
   */
  private generateScrollTriggerCode(config: GSAPScrollTriggerConfig, timelineName: string): string {
    let code = `ScrollTrigger.create({\n`;
    code += `  animation: ${timelineName},\n`;
    code += `  trigger: '${config.trigger}',\n`;
    code += `  start: '${config.start}',\n`;
    code += `  end: '${config.end}',\n`;

    if (config.scrub !== false) {
      code += `  scrub: ${typeof config.scrub === 'number' ? config.scrub : 'true'},\n`;
    }

    if (config.pin) {
      code += `  pin: true,\n`;
    }

    if (config.markers) {
      code += `  markers: true,\n`;
    }

    if (config.toggleActions && config.toggleActions !== 'play none none none') {
      code += `  toggleActions: '${config.toggleActions}',\n`;
    }

    code += '});';
    return code;
  }

  /**
   * تبدیل string به camelCase
   */
  private toCamelCase(str: string): string {
    return str
      .replace(/\s+(.)/g, (_, char) => char.toUpperCase())
      .replace(/\s/g, '')
      .replace(/^(.)/, char => char.toLowerCase());
  }

  /**
   * تولید ID یکتا
   */
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * پاک کردن همه timeline ها
   */
  clear(): void {
    this.timelines.clear();
    this.currentTimeline = null;
  }

  /**
   * دریافت تعداد timeline ها
   */
  getTimelineCount(): number {
    return this.timelines.size;
  }

  /**
   * جستجو در timeline ها
   */
  searchTimelines(query: string): GSAPTimelineConfig[] {
    const lowerQuery = query.toLowerCase();
    return Array.from(this.timelines.values()).filter(timeline =>
      timeline.name.toLowerCase().includes(lowerQuery) ||
      timeline.layers.some(layer =>
        layer.name.toLowerCase().includes(lowerQuery) ||
        layer.target.toLowerCase().includes(lowerQuery)
      )
    );
  }
}
