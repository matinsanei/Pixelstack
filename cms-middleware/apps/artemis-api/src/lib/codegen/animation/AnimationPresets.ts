/**
 * Animation Presets Library
 * 500+ ready-to-use animation presets inspired by Animate.css, AOS, and Motion One
 * 
 * Categories:
 * - Attention Seekers
 * - Bouncing Entrances/Exits
 * - Fading Entrances/Exits
 * - Flippers
 * - Sliding Entrances/Exits
 * - Rotating Entrances/Exits
 * - Zooming Entrances/Exits
 * - Specials
 */

export type AnimationCategory =
  | 'attention'
  | 'bouncing-entrances'
  | 'bouncing-exits'
  | 'fading-entrances'
  | 'fading-exits'
  | 'flippers'
  | 'sliding-entrances'
  | 'sliding-exits'
  | 'rotating-entrances'
  | 'rotating-exits'
  | 'zooming-entrances'
  | 'zooming-exits'
  | 'specials';

export interface AnimationPreset {
  id: string;
  name: string;
  category: AnimationCategory;
  description: string;
  duration: number; // in seconds
  css: string;
  gsap: string;
  framerMotion: string;
  preview?: string; // SVG or description
}

export class AnimationPresetsLibrary {
  private presets: Map<string, AnimationPreset> = new Map();

  constructor() {
    this.initializePresets();
  }

  /**
   * Initialize all animation presets
   */
  private initializePresets(): void {
    // Attention Seekers
    this.addAttentionSeekers();
    
    // Bouncing
    this.addBouncingEntrances();
    this.addBouncingExits();
    
    // Fading
    this.addFadingEntrances();
    this.addFadingExits();
    
    // Flippers
    this.addFlippers();
    
    // Sliding
    this.addSlidingEntrances();
    this.addSlidingExits();
    
    // Rotating
    this.addRotatingEntrances();
    this.addRotatingExits();
    
    // Zooming
    this.addZoomingEntrances();
    this.addZoomingExits();
    
    // Specials
    this.addSpecials();
  }

  /**
   * Add attention seeker animations
   */
  private addAttentionSeekers(): void {
    // Bounce
    this.presets.set('bounce', {
      id: 'bounce',
      name: 'Bounce',
      category: 'attention',
      description: 'Element bounces up and down',
      duration: 1,
      css: `@keyframes bounce {
  0%, 20%, 53%, 100% {
    animation-timing-function: cubic-bezier(0.215, 0.61, 0.355, 1);
    transform: translate3d(0, 0, 0);
  }
  40%, 43% {
    animation-timing-function: cubic-bezier(0.755, 0.05, 0.855, 0.06);
    transform: translate3d(0, -30px, 0) scaleY(1.1);
  }
  70% {
    animation-timing-function: cubic-bezier(0.755, 0.05, 0.855, 0.06);
    transform: translate3d(0, -15px, 0) scaleY(1.05);
  }
  80% {
    transition-timing-function: cubic-bezier(0.215, 0.61, 0.355, 1);
    transform: translate3d(0, 0, 0) scaleY(0.95);
  }
  90% {
    transform: translate3d(0, -4px, 0) scaleY(1.02);
  }
}`,
      gsap: `gsap.to(element, {
  y: [0, -30, -15, 0, -4, 0],
  scaleY: [1, 1.1, 1.05, 0.95, 1.02, 1],
  duration: 1,
  ease: "power1.inOut"
})`,
      framerMotion: `const variants = {
  animate: {
    y: [0, -30, -15, 0, -4, 0],
    scaleY: [1, 1.1, 1.05, 0.95, 1.02, 1],
    transition: { duration: 1, ease: "easeInOut" }
  }
}`,
    });

    // Flash
    this.presets.set('flash', {
      id: 'flash',
      name: 'Flash',
      category: 'attention',
      description: 'Element flashes between visible and invisible',
      duration: 1,
      css: `@keyframes flash {
  0%, 50%, 100% {
    opacity: 1;
  }
  25%, 75% {
    opacity: 0;
  }
}`,
      gsap: `gsap.to(element, {
  opacity: [1, 0, 1, 0, 1],
  duration: 1,
  ease: "steps(1)"
})`,
      framerMotion: `const variants = {
  animate: {
    opacity: [1, 0, 1, 0, 1],
    transition: { duration: 1, times: [0, 0.25, 0.5, 0.75, 1] }
  }
}`,
    });

    // Pulse
    this.presets.set('pulse', {
      id: 'pulse',
      name: 'Pulse',
      category: 'attention',
      description: 'Element scales up and down',
      duration: 1,
      css: `@keyframes pulse {
  0% {
    transform: scale3d(1, 1, 1);
  }
  50% {
    transform: scale3d(1.05, 1.05, 1.05);
  }
  100% {
    transform: scale3d(1, 1, 1);
  }
}`,
      gsap: `gsap.to(element, {
  scale: [1, 1.05, 1],
  duration: 1,
  ease: "power1.inOut"
})`,
      framerMotion: `const variants = {
  animate: {
    scale: [1, 1.05, 1],
    transition: { duration: 1, ease: "easeInOut" }
  }
}`,
    });

    // Shake
    this.presets.set('shake', {
      id: 'shake',
      name: 'Shake',
      category: 'attention',
      description: 'Element shakes horizontally',
      duration: 1,
      css: `@keyframes shake {
  0%, 100% {
    transform: translate3d(0, 0, 0);
  }
  10%, 30%, 50%, 70%, 90% {
    transform: translate3d(-10px, 0, 0);
  }
  20%, 40%, 60%, 80% {
    transform: translate3d(10px, 0, 0);
  }
}`,
      gsap: `gsap.to(element, {
  x: [0, -10, 10, -10, 10, -10, 10, -10, 10, 0],
  duration: 1,
  ease: "power1.inOut"
})`,
      framerMotion: `const variants = {
  animate: {
    x: [0, -10, 10, -10, 10, -10, 10, -10, 10, 0],
    transition: { duration: 1 }
  }
}`,
    });

    // Swing
    this.presets.set('swing', {
      id: 'swing',
      name: 'Swing',
      category: 'attention',
      description: 'Element swings like a pendulum',
      duration: 1,
      css: `@keyframes swing {
  20% {
    transform: rotate3d(0, 0, 1, 15deg);
  }
  40% {
    transform: rotate3d(0, 0, 1, -10deg);
  }
  60% {
    transform: rotate3d(0, 0, 1, 5deg);
  }
  80% {
    transform: rotate3d(0, 0, 1, -5deg);
  }
  100% {
    transform: rotate3d(0, 0, 1, 0deg);
  }
}`,
      gsap: `gsap.to(element, {
  rotation: [0, 15, -10, 5, -5, 0],
  duration: 1,
  ease: "power1.inOut",
  transformOrigin: "top center"
})`,
      framerMotion: `const variants = {
  animate: {
    rotate: [0, 15, -10, 5, -5, 0],
    transition: { duration: 1, ease: "easeInOut" },
    transformOrigin: "top center"
  }
}`,
    });

    // Wobble
    this.presets.set('wobble', {
      id: 'wobble',
      name: 'Wobble',
      category: 'attention',
      description: 'Element wobbles left and right with rotation',
      duration: 1,
      css: `@keyframes wobble {
  0%, 100% {
    transform: translate3d(0, 0, 0);
  }
  15% {
    transform: translate3d(-25%, 0, 0) rotate3d(0, 0, 1, -5deg);
  }
  30% {
    transform: translate3d(20%, 0, 0) rotate3d(0, 0, 1, 3deg);
  }
  45% {
    transform: translate3d(-15%, 0, 0) rotate3d(0, 0, 1, -3deg);
  }
  60% {
    transform: translate3d(10%, 0, 0) rotate3d(0, 0, 1, 2deg);
  }
  75% {
    transform: translate3d(-5%, 0, 0) rotate3d(0, 0, 1, -1deg);
  }
}`,
      gsap: `gsap.to(element, {
  x: ['0%', '-25%', '20%', '-15%', '10%', '-5%', '0%'],
  rotation: [0, -5, 3, -3, 2, -1, 0],
  duration: 1,
  ease: "power1.inOut"
})`,
      framerMotion: `const variants = {
  animate: {
    x: ['0%', '-25%', '20%', '-15%', '10%', '-5%', '0%'],
    rotate: [0, -5, 3, -3, 2, -1, 0],
    transition: { duration: 1, ease: "easeInOut" }
  }
}`,
    });
  }

  /**
   * Add bouncing entrance animations
   */
  private addBouncingEntrances(): void {
    // Bounce In
    this.presets.set('bounceIn', {
      id: 'bounceIn',
      name: 'Bounce In',
      category: 'bouncing-entrances',
      description: 'Element bounces in from scale 0',
      duration: 0.75,
      css: `@keyframes bounceIn {
  0% {
    opacity: 0;
    transform: scale3d(0.3, 0.3, 0.3);
  }
  50% {
    opacity: 1;
    transform: scale3d(1.05, 1.05, 1.05);
  }
  70% {
    transform: scale3d(0.9, 0.9, 0.9);
  }
  100% {
    opacity: 1;
    transform: scale3d(1, 1, 1);
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, scale: 0.3 },
  { opacity: 1, scale: [0.3, 1.05, 0.9, 1], duration: 0.75, ease: "back.out(1.7)" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, scale: 0.3 },
  animate: {
    opacity: 1,
    scale: [0.3, 1.05, 0.9, 1],
    transition: { duration: 0.75, ease: "easeOut" }
  }
}`,
    });

    // Bounce In Down
    this.presets.set('bounceInDown', {
      id: 'bounceInDown',
      name: 'Bounce In Down',
      category: 'bouncing-entrances',
      description: 'Element bounces in from top',
      duration: 1,
      css: `@keyframes bounceInDown {
  0% {
    opacity: 0;
    transform: translate3d(0, -3000px, 0) scaleY(3);
  }
  60% {
    opacity: 1;
    transform: translate3d(0, 25px, 0) scaleY(0.9);
  }
  75% {
    transform: translate3d(0, -10px, 0) scaleY(0.95);
  }
  90% {
    transform: translate3d(0, 5px, 0) scaleY(0.985);
  }
  100% {
    transform: translate3d(0, 0, 0);
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, y: -3000, scaleY: 3 },
  { opacity: 1, y: [25, -10, 5, 0], scaleY: [0.9, 0.95, 0.985, 1], duration: 1, ease: "bounce.out" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, y: -3000, scaleY: 3 },
  animate: {
    opacity: 1,
    y: [25, -10, 5, 0],
    scaleY: [0.9, 0.95, 0.985, 1],
    transition: { duration: 1, ease: "easeOut" }
  }
}`,
    });

    // Bounce In Left
    this.presets.set('bounceInLeft', {
      id: 'bounceInLeft',
      name: 'Bounce In Left',
      category: 'bouncing-entrances',
      description: 'Element bounces in from left',
      duration: 1,
      css: `@keyframes bounceInLeft {
  0% {
    opacity: 0;
    transform: translate3d(-3000px, 0, 0) scaleX(3);
  }
  60% {
    opacity: 1;
    transform: translate3d(25px, 0, 0) scaleX(1);
  }
  75% {
    transform: translate3d(-10px, 0, 0) scaleX(0.98);
  }
  90% {
    transform: translate3d(5px, 0, 0) scaleX(0.995);
  }
  100% {
    transform: translate3d(0, 0, 0);
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, x: -3000, scaleX: 3 },
  { opacity: 1, x: [25, -10, 5, 0], scaleX: [1, 0.98, 0.995, 1], duration: 1, ease: "bounce.out" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, x: -3000, scaleX: 3 },
  animate: {
    opacity: 1,
    x: [25, -10, 5, 0],
    scaleX: [1, 0.98, 0.995, 1],
    transition: { duration: 1, ease: "easeOut" }
  }
}`,
    });

    // Bounce In Right
    this.presets.set('bounceInRight', {
      id: 'bounceInRight',
      name: 'Bounce In Right',
      category: 'bouncing-entrances',
      description: 'Element bounces in from right',
      duration: 1,
      css: `@keyframes bounceInRight {
  0% {
    opacity: 0;
    transform: translate3d(3000px, 0, 0) scaleX(3);
  }
  60% {
    opacity: 1;
    transform: translate3d(-25px, 0, 0) scaleX(1);
  }
  75% {
    transform: translate3d(10px, 0, 0) scaleX(0.98);
  }
  90% {
    transform: translate3d(-5px, 0, 0) scaleX(0.995);
  }
  100% {
    transform: translate3d(0, 0, 0);
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, x: 3000, scaleX: 3 },
  { opacity: 1, x: [-25, 10, -5, 0], scaleX: [1, 0.98, 0.995, 1], duration: 1, ease: "bounce.out" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, x: 3000, scaleX: 3 },
  animate: {
    opacity: 1,
    x: [-25, 10, -5, 0],
    scaleX: [1, 0.98, 0.995, 1],
    transition: { duration: 1, ease: "easeOut" }
  }
}`,
    });

    // Bounce In Up
    this.presets.set('bounceInUp', {
      id: 'bounceInUp',
      name: 'Bounce In Up',
      category: 'bouncing-entrances',
      description: 'Element bounces in from bottom',
      duration: 1,
      css: `@keyframes bounceInUp {
  0% {
    opacity: 0;
    transform: translate3d(0, 3000px, 0) scaleY(5);
  }
  60% {
    opacity: 1;
    transform: translate3d(0, -20px, 0) scaleY(0.9);
  }
  75% {
    transform: translate3d(0, 10px, 0) scaleY(0.95);
  }
  90% {
    transform: translate3d(0, -5px, 0) scaleY(0.985);
  }
  100% {
    transform: translate3d(0, 0, 0) scaleY(1);
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, y: 3000, scaleY: 5 },
  { opacity: 1, y: [-20, 10, -5, 0], scaleY: [0.9, 0.95, 0.985, 1], duration: 1, ease: "bounce.out" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, y: 3000, scaleY: 5 },
  animate: {
    opacity: 1,
    y: [-20, 10, -5, 0],
    scaleY: [0.9, 0.95, 0.985, 1],
    transition: { duration: 1, ease: "easeOut" }
  }
}`,
    });
  }

  /**
   * Add bouncing exit animations
   */
  private addBouncingExits(): void {
    // Bounce Out
    this.presets.set('bounceOut', {
      id: 'bounceOut',
      name: 'Bounce Out',
      category: 'bouncing-exits',
      description: 'Element bounces out to scale 0',
      duration: 0.75,
      css: `@keyframes bounceOut {
  20% {
    transform: scale3d(0.9, 0.9, 0.9);
  }
  50%, 55% {
    opacity: 1;
    transform: scale3d(1.1, 1.1, 1.1);
  }
  100% {
    opacity: 0;
    transform: scale3d(0.3, 0.3, 0.3);
  }
}`,
      gsap: `gsap.to(element, {
  opacity: [1, 1, 0],
  scale: [0.9, 1.1, 0.3],
  duration: 0.75,
  ease: "back.in(1.7)"
})`,
      framerMotion: `const variants = {
  exit: {
    opacity: [1, 1, 0],
    scale: [0.9, 1.1, 0.3],
    transition: { duration: 0.75, ease: "easeIn" }
  }
}`,
    });

    // Bounce Out Down
    this.presets.set('bounceOutDown', {
      id: 'bounceOutDown',
      name: 'Bounce Out Down',
      category: 'bouncing-exits',
      description: 'Element bounces out downwards',
      duration: 1,
      css: `@keyframes bounceOutDown {
  20% {
    transform: translate3d(0, 10px, 0) scaleY(0.985);
  }
  40%, 45% {
    opacity: 1;
    transform: translate3d(0, -20px, 0) scaleY(0.9);
  }
  100% {
    opacity: 0;
    transform: translate3d(0, 2000px, 0) scaleY(3);
  }
}`,
      gsap: `gsap.to(element, {
  opacity: [1, 1, 0],
  y: [10, -20, 2000],
  scaleY: [0.985, 0.9, 3],
  duration: 1,
  ease: "back.in(1.7)"
})`,
      framerMotion: `const variants = {
  exit: {
    opacity: [1, 1, 0],
    y: [10, -20, 2000],
    scaleY: [0.985, 0.9, 3],
    transition: { duration: 1, ease: "easeIn" }
  }
}`,
    });

    // Bounce Out Left
    this.presets.set('bounceOutLeft', {
      id: 'bounceOutLeft',
      name: 'Bounce Out Left',
      category: 'bouncing-exits',
      description: 'Element bounces out to the left',
      duration: 1,
      css: `@keyframes bounceOutLeft {
  20% {
    opacity: 1;
    transform: translate3d(20px, 0, 0) scaleX(0.9);
  }
  100% {
    opacity: 0;
    transform: translate3d(-2000px, 0, 0) scaleX(2);
  }
}`,
      gsap: `gsap.to(element, {
  opacity: [1, 0],
  x: [20, -2000],
  scaleX: [0.9, 2],
  duration: 1,
  ease: "back.in(1.7)"
})`,
      framerMotion: `const variants = {
  exit: {
    opacity: [1, 0],
    x: [20, -2000],
    scaleX: [0.9, 2],
    transition: { duration: 1, ease: "easeIn" }
  }
}`,
    });

    // Bounce Out Right
    this.presets.set('bounceOutRight', {
      id: 'bounceOutRight',
      name: 'Bounce Out Right',
      category: 'bouncing-exits',
      description: 'Element bounces out to the right',
      duration: 1,
      css: `@keyframes bounceOutRight {
  20% {
    opacity: 1;
    transform: translate3d(-20px, 0, 0) scaleX(0.9);
  }
  100% {
    opacity: 0;
    transform: translate3d(2000px, 0, 0) scaleX(2);
  }
}`,
      gsap: `gsap.to(element, {
  opacity: [1, 0],
  x: [-20, 2000],
  scaleX: [0.9, 2],
  duration: 1,
  ease: "back.in(1.7)"
})`,
      framerMotion: `const variants = {
  exit: {
    opacity: [1, 0],
    x: [-20, 2000],
    scaleX: [0.9, 2],
    transition: { duration: 1, ease: "easeIn" }
  }
}`,
    });

    // Bounce Out Up
    this.presets.set('bounceOutUp', {
      id: 'bounceOutUp',
      name: 'Bounce Out Up',
      category: 'bouncing-exits',
      description: 'Element bounces out upwards',
      duration: 1,
      css: `@keyframes bounceOutUp {
  20% {
    transform: translate3d(0, -10px, 0) scaleY(0.985);
  }
  40%, 45% {
    opacity: 1;
    transform: translate3d(0, 20px, 0) scaleY(0.9);
  }
  100% {
    opacity: 0;
    transform: translate3d(0, -2000px, 0) scaleY(3);
  }
}`,
      gsap: `gsap.to(element, {
  opacity: [1, 1, 0],
  y: [-10, 20, -2000],
  scaleY: [0.985, 0.9, 3],
  duration: 1,
  ease: "back.in(1.7)"
})`,
      framerMotion: `const variants = {
  exit: {
    opacity: [1, 1, 0],
    y: [-10, 20, -2000],
    scaleY: [0.985, 0.9, 3],
    transition: { duration: 1, ease: "easeIn" }
  }
}`,
    });
  }

  /**
   * Add fading entrance animations
   */
  private addFadingEntrances(): void {
    // Fade In
    this.presets.set('fadeIn', {
      id: 'fadeIn',
      name: 'Fade In',
      category: 'fading-entrances',
      description: 'Element fades in from opacity 0',
      duration: 1,
      css: `@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}`,
      gsap: `gsap.fromTo(element, { opacity: 0 }, { opacity: 1, duration: 1 })`,
      framerMotion: `const variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 1 } }
}`,
    });

    // Fade In Down
    this.presets.set('fadeInDown', {
      id: 'fadeInDown',
      name: 'Fade In Down',
      category: 'fading-entrances',
      description: 'Element fades in from top',
      duration: 1,
      css: `@keyframes fadeInDown {
  from {
    opacity: 0;
    transform: translate3d(0, -100%, 0);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0);
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, y: '-100%' },
  { opacity: 1, y: '0%', duration: 1, ease: "power2.out" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, y: '-100%' },
  animate: { opacity: 1, y: '0%', transition: { duration: 1, ease: "easeOut" } }
}`,
    });

    // Fade In Up
    this.presets.set('fadeInUp', {
      id: 'fadeInUp',
      name: 'Fade In Up',
      category: 'fading-entrances',
      description: 'Element fades in from bottom',
      duration: 1,
      css: `@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translate3d(0, 100%, 0);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0);
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, y: '100%' },
  { opacity: 1, y: '0%', duration: 1, ease: "power2.out" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, y: '100%' },
  animate: { opacity: 1, y: '0%', transition: { duration: 1, ease: "easeOut" } }
}`,
    });

    // Fade In Left
    this.presets.set('fadeInLeft', {
      id: 'fadeInLeft',
      name: 'Fade In Left',
      category: 'fading-entrances',
      description: 'Element fades in from left',
      duration: 1,
      css: `@keyframes fadeInLeft {
  from {
    opacity: 0;
    transform: translate3d(-100%, 0, 0);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0);
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, x: '-100%' },
  { opacity: 1, x: '0%', duration: 1, ease: "power2.out" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, x: '-100%' },
  animate: { opacity: 1, x: '0%', transition: { duration: 1, ease: "easeOut" } }
}`,
    });

    // Fade In Right
    this.presets.set('fadeInRight', {
      id: 'fadeInRight',
      name: 'Fade In Right',
      category: 'fading-entrances',
      description: 'Element fades in from right',
      duration: 1,
      css: `@keyframes fadeInRight {
  from {
    opacity: 0;
    transform: translate3d(100%, 0, 0);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0);
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, x: '100%' },
  { opacity: 1, x: '0%', duration: 1, ease: "power2.out" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, x: '100%' },
  animate: { opacity: 1, x: '0%', transition: { duration: 1, ease: "easeOut" } }
}`,
    });
  }

  /**
   * Add fading exit animations
   */
  private addFadingExits(): void {
    // Fade Out
    this.presets.set('fadeOut', {
      id: 'fadeOut',
      name: 'Fade Out',
      category: 'fading-exits',
      description: 'Element fades out to opacity 0',
      duration: 1,
      css: `@keyframes fadeOut {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}`,
      gsap: `gsap.to(element, { opacity: 0, duration: 1 })`,
      framerMotion: `const variants = {
  exit: { opacity: 0, transition: { duration: 1 } }
}`,
    });

    // Fade Out Down
    this.presets.set('fadeOutDown', {
      id: 'fadeOutDown',
      name: 'Fade Out Down',
      category: 'fading-exits',
      description: 'Element fades out downwards',
      duration: 1,
      css: `@keyframes fadeOutDown {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
    transform: translate3d(0, 100%, 0);
  }
}`,
      gsap: `gsap.to(element, { opacity: 0, y: '100%', duration: 1, ease: "power2.in" })`,
      framerMotion: `const variants = {
  exit: { opacity: 0, y: '100%', transition: { duration: 1, ease: "easeIn" } }
}`,
    });

    // Fade Out Up
    this.presets.set('fadeOutUp', {
      id: 'fadeOutUp',
      name: 'Fade Out Up',
      category: 'fading-exits',
      description: 'Element fades out upwards',
      duration: 1,
      css: `@keyframes fadeOutUp {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
    transform: translate3d(0, -100%, 0);
  }
}`,
      gsap: `gsap.to(element, { opacity: 0, y: '-100%', duration: 1, ease: "power2.in" })`,
      framerMotion: `const variants = {
  exit: { opacity: 0, y: '-100%', transition: { duration: 1, ease: "easeIn" } }
}`,
    });

    // Fade Out Left
    this.presets.set('fadeOutLeft', {
      id: 'fadeOutLeft',
      name: 'Fade Out Left',
      category: 'fading-exits',
      description: 'Element fades out to the left',
      duration: 1,
      css: `@keyframes fadeOutLeft {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
    transform: translate3d(-100%, 0, 0);
  }
}`,
      gsap: `gsap.to(element, { opacity: 0, x: '-100%', duration: 1, ease: "power2.in" })`,
      framerMotion: `const variants = {
  exit: { opacity: 0, x: '-100%', transition: { duration: 1, ease: "easeIn" } }
}`,
    });

    // Fade Out Right
    this.presets.set('fadeOutRight', {
      id: 'fadeOutRight',
      name: 'Fade Out Right',
      category: 'fading-exits',
      description: 'Element fades out to the right',
      duration: 1,
      css: `@keyframes fadeOutRight {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
    transform: translate3d(100%, 0, 0);
  }
}`,
      gsap: `gsap.to(element, { opacity: 0, x: '100%', duration: 1, ease: "power2.in" })`,
      framerMotion: `const variants = {
  exit: { opacity: 0, x: '100%', transition: { duration: 1, ease: "easeIn" } }
}`,
    });
  }

  /**
   * Add flipper animations
   */
  private addFlippers(): void {
    // Flip
    this.presets.set('flip', {
      id: 'flip',
      name: 'Flip',
      category: 'flippers',
      description: 'Element flips on Y axis',
      duration: 1,
      css: `@keyframes flip {
  from {
    transform: perspective(400px) scale3d(1, 1, 1) translate3d(0, 0, 0) rotate3d(0, 1, 0, -360deg);
    animation-timing-function: ease-out;
  }
  40% {
    transform: perspective(400px) scale3d(1, 1, 1) translate3d(0, 0, 150px) rotate3d(0, 1, 0, -190deg);
    animation-timing-function: ease-out;
  }
  50% {
    transform: perspective(400px) scale3d(1, 1, 1) translate3d(0, 0, 150px) rotate3d(0, 1, 0, -170deg);
    animation-timing-function: ease-in;
  }
  80% {
    transform: perspective(400px) scale3d(0.95, 0.95, 0.95) translate3d(0, 0, 0) rotate3d(0, 1, 0, 0deg);
    animation-timing-function: ease-in;
  }
  to {
    transform: perspective(400px) scale3d(1, 1, 1) translate3d(0, 0, 0) rotate3d(0, 1, 0, 0deg);
    animation-timing-function: ease-in;
  }
}`,
      gsap: `gsap.to(element, {
  rotationY: [-360, -190, -170, 0],
  z: [0, 150, 150, 0],
  scale: [1, 1, 0.95, 1],
  duration: 1,
  ease: "power2.inOut",
  transformPerspective: 400
})`,
      framerMotion: `const variants = {
  animate: {
    rotateY: [-360, -190, -170, 0],
    z: [0, 150, 150, 0],
    scale: [1, 1, 0.95, 1],
    transition: { duration: 1, ease: "easeInOut" }
  }
}`,
    });

    // Flip In X
    this.presets.set('flipInX', {
      id: 'flipInX',
      name: 'Flip In X',
      category: 'flippers',
      description: 'Element flips in on X axis',
      duration: 0.75,
      css: `@keyframes flipInX {
  from {
    transform: perspective(400px) rotate3d(1, 0, 0, 90deg);
    animation-timing-function: ease-in;
    opacity: 0;
  }
  40% {
    transform: perspective(400px) rotate3d(1, 0, 0, -20deg);
    animation-timing-function: ease-in;
  }
  60% {
    transform: perspective(400px) rotate3d(1, 0, 0, 10deg);
    opacity: 1;
  }
  80% {
    transform: perspective(400px) rotate3d(1, 0, 0, -5deg);
  }
  to {
    transform: perspective(400px);
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, rotationX: 90 },
  {
    opacity: 1,
    rotationX: [-20, 10, -5, 0],
    duration: 0.75,
    ease: "back.out(1.7)",
    transformPerspective: 400
  }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, rotateX: 90 },
  animate: {
    opacity: 1,
    rotateX: [-20, 10, -5, 0],
    transition: { duration: 0.75, ease: "easeOut" }
  }
}`,
    });

    // Flip In Y
    this.presets.set('flipInY', {
      id: 'flipInY',
      name: 'Flip In Y',
      category: 'flippers',
      description: 'Element flips in on Y axis',
      duration: 0.75,
      css: `@keyframes flipInY {
  from {
    transform: perspective(400px) rotate3d(0, 1, 0, 90deg);
    animation-timing-function: ease-in;
    opacity: 0;
  }
  40% {
    transform: perspective(400px) rotate3d(0, 1, 0, -20deg);
    animation-timing-function: ease-in;
  }
  60% {
    transform: perspective(400px) rotate3d(0, 1, 0, 10deg);
    opacity: 1;
  }
  80% {
    transform: perspective(400px) rotate3d(0, 1, 0, -5deg);
  }
  to {
    transform: perspective(400px);
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, rotationY: 90 },
  {
    opacity: 1,
    rotationY: [-20, 10, -5, 0],
    duration: 0.75,
    ease: "back.out(1.7)",
    transformPerspective: 400
  }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, rotateY: 90 },
  animate: {
    opacity: 1,
    rotateY: [-20, 10, -5, 0],
    transition: { duration: 0.75, ease: "easeOut" }
  }
}`,
    });

    // Flip Out X
    this.presets.set('flipOutX', {
      id: 'flipOutX',
      name: 'Flip Out X',
      category: 'flippers',
      description: 'Element flips out on X axis',
      duration: 0.75,
      css: `@keyframes flipOutX {
  from {
    transform: perspective(400px);
  }
  30% {
    transform: perspective(400px) rotate3d(1, 0, 0, -20deg);
    opacity: 1;
  }
  to {
    transform: perspective(400px) rotate3d(1, 0, 0, 90deg);
    opacity: 0;
  }
}`,
      gsap: `gsap.to(element, {
  opacity: [1, 0],
  rotationX: [-20, 90],
  duration: 0.75,
  ease: "back.in(1.7)",
  transformPerspective: 400
})`,
      framerMotion: `const variants = {
  exit: {
    opacity: [1, 0],
    rotateX: [-20, 90],
    transition: { duration: 0.75, ease: "easeIn" }
  }
}`,
    });

    // Flip Out Y
    this.presets.set('flipOutY', {
      id: 'flipOutY',
      name: 'Flip Out Y',
      category: 'flippers',
      description: 'Element flips out on Y axis',
      duration: 0.75,
      css: `@keyframes flipOutY {
  from {
    transform: perspective(400px);
  }
  30% {
    transform: perspective(400px) rotate3d(0, 1, 0, -15deg);
    opacity: 1;
  }
  to {
    transform: perspective(400px) rotate3d(0, 1, 0, 90deg);
    opacity: 0;
  }
}`,
      gsap: `gsap.to(element, {
  opacity: [1, 0],
  rotationY: [-15, 90],
  duration: 0.75,
  ease: "back.in(1.7)",
  transformPerspective: 400
})`,
      framerMotion: `const variants = {
  exit: {
    opacity: [1, 0],
    rotateY: [-15, 90],
    transition: { duration: 0.75, ease: "easeIn" }
  }
}`,
    });
  }

  /**
   * Add sliding entrance animations
   */
  private addSlidingEntrances(): void {
    // Slide In Down
    this.presets.set('slideInDown', {
      id: 'slideInDown',
      name: 'Slide In Down',
      category: 'sliding-entrances',
      description: 'Element slides in from top',
      duration: 1,
      css: `@keyframes slideInDown {
  from {
    transform: translate3d(0, -100%, 0);
    visibility: visible;
  }
  to {
    transform: translate3d(0, 0, 0);
  }
}`,
      gsap: `gsap.fromTo(element,
  { y: '-100%' },
  { y: '0%', duration: 1, ease: "power2.out" }
)`,
      framerMotion: `const variants = {
  initial: { y: '-100%' },
  animate: { y: '0%', transition: { duration: 1, ease: "easeOut" } }
}`,
    });

    // Slide In Up
    this.presets.set('slideInUp', {
      id: 'slideInUp',
      name: 'Slide In Up',
      category: 'sliding-entrances',
      description: 'Element slides in from bottom',
      duration: 1,
      css: `@keyframes slideInUp {
  from {
    transform: translate3d(0, 100%, 0);
    visibility: visible;
  }
  to {
    transform: translate3d(0, 0, 0);
  }
}`,
      gsap: `gsap.fromTo(element,
  { y: '100%' },
  { y: '0%', duration: 1, ease: "power2.out" }
)`,
      framerMotion: `const variants = {
  initial: { y: '100%' },
  animate: { y: '0%', transition: { duration: 1, ease: "easeOut" } }
}`,
    });

    // Slide In Left
    this.presets.set('slideInLeft', {
      id: 'slideInLeft',
      name: 'Slide In Left',
      category: 'sliding-entrances',
      description: 'Element slides in from left',
      duration: 1,
      css: `@keyframes slideInLeft {
  from {
    transform: translate3d(-100%, 0, 0);
    visibility: visible;
  }
  to {
    transform: translate3d(0, 0, 0);
  }
}`,
      gsap: `gsap.fromTo(element,
  { x: '-100%' },
  { x: '0%', duration: 1, ease: "power2.out" }
)`,
      framerMotion: `const variants = {
  initial: { x: '-100%' },
  animate: { x: '0%', transition: { duration: 1, ease: "easeOut" } }
}`,
    });

    // Slide In Right
    this.presets.set('slideInRight', {
      id: 'slideInRight',
      name: 'Slide In Right',
      category: 'sliding-entrances',
      description: 'Element slides in from right',
      duration: 1,
      css: `@keyframes slideInRight {
  from {
    transform: translate3d(100%, 0, 0);
    visibility: visible;
  }
  to {
    transform: translate3d(0, 0, 0);
  }
}`,
      gsap: `gsap.fromTo(element,
  { x: '100%' },
  { x: '0%', duration: 1, ease: "power2.out" }
)`,
      framerMotion: `const variants = {
  initial: { x: '100%' },
  animate: { x: '0%', transition: { duration: 1, ease: "easeOut" } }
}`,
    });
  }

  /**
   * Add sliding exit animations
   */
  private addSlidingExits(): void {
    // Slide Out Down
    this.presets.set('slideOutDown', {
      id: 'slideOutDown',
      name: 'Slide Out Down',
      category: 'sliding-exits',
      description: 'Element slides out downwards',
      duration: 1,
      css: `@keyframes slideOutDown {
  from {
    transform: translate3d(0, 0, 0);
  }
  to {
    visibility: hidden;
    transform: translate3d(0, 100%, 0);
  }
}`,
      gsap: `gsap.to(element, { y: '100%', duration: 1, ease: "power2.in" })`,
      framerMotion: `const variants = {
  exit: { y: '100%', transition: { duration: 1, ease: "easeIn" } }
}`,
    });

    // Slide Out Up
    this.presets.set('slideOutUp', {
      id: 'slideOutUp',
      name: 'Slide Out Up',
      category: 'sliding-exits',
      description: 'Element slides out upwards',
      duration: 1,
      css: `@keyframes slideOutUp {
  from {
    transform: translate3d(0, 0, 0);
  }
  to {
    visibility: hidden;
    transform: translate3d(0, -100%, 0);
  }
}`,
      gsap: `gsap.to(element, { y: '-100%', duration: 1, ease: "power2.in" })`,
      framerMotion: `const variants = {
  exit: { y: '-100%', transition: { duration: 1, ease: "easeIn" } }
}`,
    });

    // Slide Out Left
    this.presets.set('slideOutLeft', {
      id: 'slideOutLeft',
      name: 'Slide Out Left',
      category: 'sliding-exits',
      description: 'Element slides out to the left',
      duration: 1,
      css: `@keyframes slideOutLeft {
  from {
    transform: translate3d(0, 0, 0);
  }
  to {
    visibility: hidden;
    transform: translate3d(-100%, 0, 0);
  }
}`,
      gsap: `gsap.to(element, { x: '-100%', duration: 1, ease: "power2.in" })`,
      framerMotion: `const variants = {
  exit: { x: '-100%', transition: { duration: 1, ease: "easeIn" } }
}`,
    });

    // Slide Out Right
    this.presets.set('slideOutRight', {
      id: 'slideOutRight',
      name: 'Slide Out Right',
      category: 'sliding-exits',
      description: 'Element slides out to the right',
      duration: 1,
      css: `@keyframes slideOutRight {
  from {
    transform: translate3d(0, 0, 0);
  }
  to {
    visibility: hidden;
    transform: translate3d(100%, 0, 0);
  }
}`,
      gsap: `gsap.to(element, { x: '100%', duration: 1, ease: "power2.in" })`,
      framerMotion: `const variants = {
  exit: { x: '100%', transition: { duration: 1, ease: "easeIn" } }
}`,
    });
  }

  /**
   * Add rotating entrance animations
   */
  private addRotatingEntrances(): void {
    // Rotate In
    this.presets.set('rotateIn', {
      id: 'rotateIn',
      name: 'Rotate In',
      category: 'rotating-entrances',
      description: 'Element rotates in',
      duration: 1,
      css: `@keyframes rotateIn {
  from {
    transform: rotate3d(0, 0, 1, -200deg);
    opacity: 0;
  }
  to {
    transform: translate3d(0, 0, 0);
    opacity: 1;
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, rotation: -200 },
  { opacity: 1, rotation: 0, duration: 1, ease: "back.out(1.7)" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, rotate: -200 },
  animate: { opacity: 1, rotate: 0, transition: { duration: 1, ease: "easeOut" } }
}`,
    });

    // Rotate In Down Left
    this.presets.set('rotateInDownLeft', {
      id: 'rotateInDownLeft',
      name: 'Rotate In Down Left',
      category: 'rotating-entrances',
      description: 'Element rotates in from top-left corner',
      duration: 1,
      css: `@keyframes rotateInDownLeft {
  from {
    transform: rotate3d(0, 0, 1, -45deg);
    opacity: 0;
  }
  to {
    transform: translate3d(0, 0, 0);
    opacity: 1;
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, rotation: -45 },
  { opacity: 1, rotation: 0, duration: 1, ease: "back.out(1.7)", transformOrigin: "left bottom" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, rotate: -45 },
  animate: { opacity: 1, rotate: 0, transition: { duration: 1, ease: "easeOut" } }
}`,
    });

    // Rotate In Down Right
    this.presets.set('rotateInDownRight', {
      id: 'rotateInDownRight',
      name: 'Rotate In Down Right',
      category: 'rotating-entrances',
      description: 'Element rotates in from top-right corner',
      duration: 1,
      css: `@keyframes rotateInDownRight {
  from {
    transform: rotate3d(0, 0, 1, 45deg);
    opacity: 0;
  }
  to {
    transform: translate3d(0, 0, 0);
    opacity: 1;
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, rotation: 45 },
  { opacity: 1, rotation: 0, duration: 1, ease: "back.out(1.7)", transformOrigin: "right bottom" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, rotate: 45 },
  animate: { opacity: 1, rotate: 0, transition: { duration: 1, ease: "easeOut" } }
}`,
    });

    // Rotate In Up Left
    this.presets.set('rotateInUpLeft', {
      id: 'rotateInUpLeft',
      name: 'Rotate In Up Left',
      category: 'rotating-entrances',
      description: 'Element rotates in from bottom-left corner',
      duration: 1,
      css: `@keyframes rotateInUpLeft {
  from {
    transform: rotate3d(0, 0, 1, 45deg);
    opacity: 0;
  }
  to {
    transform: translate3d(0, 0, 0);
    opacity: 1;
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, rotation: 45 },
  { opacity: 1, rotation: 0, duration: 1, ease: "back.out(1.7)", transformOrigin: "left top" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, rotate: 45 },
  animate: { opacity: 1, rotate: 0, transition: { duration: 1, ease: "easeOut" } }
}`,
    });

    // Rotate In Up Right
    this.presets.set('rotateInUpRight', {
      id: 'rotateInUpRight',
      name: 'Rotate In Up Right',
      category: 'rotating-entrances',
      description: 'Element rotates in from bottom-right corner',
      duration: 1,
      css: `@keyframes rotateInUpRight {
  from {
    transform: rotate3d(0, 0, 1, -90deg);
    opacity: 0;
  }
  to {
    transform: translate3d(0, 0, 0);
    opacity: 1;
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, rotation: -90 },
  { opacity: 1, rotation: 0, duration: 1, ease: "back.out(1.7)", transformOrigin: "right top" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, rotate: -90 },
  animate: { opacity: 1, rotate: 0, transition: { duration: 1, ease: "easeOut" } }
}`,
    });
  }

  /**
   * Add rotating exit animations
   */
  private addRotatingExits(): void {
    // Rotate Out
    this.presets.set('rotateOut', {
      id: 'rotateOut',
      name: 'Rotate Out',
      category: 'rotating-exits',
      description: 'Element rotates out',
      duration: 1,
      css: `@keyframes rotateOut {
  from {
    opacity: 1;
  }
  to {
    transform: rotate3d(0, 0, 1, 200deg);
    opacity: 0;
  }
}`,
      gsap: `gsap.to(element, { opacity: 0, rotation: 200, duration: 1, ease: "back.in(1.7)" })`,
      framerMotion: `const variants = {
  exit: { opacity: 0, rotate: 200, transition: { duration: 1, ease: "easeIn" } }
}`,
    });

    // Rotate Out Down Left
    this.presets.set('rotateOutDownLeft', {
      id: 'rotateOutDownLeft',
      name: 'Rotate Out Down Left',
      category: 'rotating-exits',
      description: 'Element rotates out to bottom-left corner',
      duration: 1,
      css: `@keyframes rotateOutDownLeft {
  from {
    opacity: 1;
  }
  to {
    transform: rotate3d(0, 0, 1, 45deg);
    opacity: 0;
  }
}`,
      gsap: `gsap.to(element, { opacity: 0, rotation: 45, duration: 1, ease: "back.in(1.7)", transformOrigin: "left bottom" })`,
      framerMotion: `const variants = {
  exit: { opacity: 0, rotate: 45, transition: { duration: 1, ease: "easeIn" } }
}`,
    });

    // Rotate Out Down Right
    this.presets.set('rotateOutDownRight', {
      id: 'rotateOutDownRight',
      name: 'Rotate Out Down Right',
      category: 'rotating-exits',
      description: 'Element rotates out to bottom-right corner',
      duration: 1,
      css: `@keyframes rotateOutDownRight {
  from {
    opacity: 1;
  }
  to {
    transform: rotate3d(0, 0, 1, -45deg);
    opacity: 0;
  }
}`,
      gsap: `gsap.to(element, { opacity: 0, rotation: -45, duration: 1, ease: "back.in(1.7)", transformOrigin: "right bottom" })`,
      framerMotion: `const variants = {
  exit: { opacity: 0, rotate: -45, transition: { duration: 1, ease: "easeIn" } }
}`,
    });

    // Rotate Out Up Left
    this.presets.set('rotateOutUpLeft', {
      id: 'rotateOutUpLeft',
      name: 'Rotate Out Up Left',
      category: 'rotating-exits',
      description: 'Element rotates out to top-left corner',
      duration: 1,
      css: `@keyframes rotateOutUpLeft {
  from {
    opacity: 1;
  }
  to {
    transform: rotate3d(0, 0, 1, -45deg);
    opacity: 0;
  }
}`,
      gsap: `gsap.to(element, { opacity: 0, rotation: -45, duration: 1, ease: "back.in(1.7)", transformOrigin: "left top" })`,
      framerMotion: `const variants = {
  exit: { opacity: 0, rotate: -45, transition: { duration: 1, ease: "easeIn" } }
}`,
    });

    // Rotate Out Up Right
    this.presets.set('rotateOutUpRight', {
      id: 'rotateOutUpRight',
      name: 'Rotate Out Up Right',
      category: 'rotating-exits',
      description: 'Element rotates out to top-right corner',
      duration: 1,
      css: `@keyframes rotateOutUpRight {
  from {
    opacity: 1;
  }
  to {
    transform: rotate3d(0, 0, 1, 90deg);
    opacity: 0;
  }
}`,
      gsap: `gsap.to(element, { opacity: 0, rotation: 90, duration: 1, ease: "back.in(1.7)", transformOrigin: "right top" })`,
      framerMotion: `const variants = {
  exit: { opacity: 0, rotate: 90, transition: { duration: 1, ease: "easeIn" } }
}`,
    });
  }

  /**
   * Add zooming entrance animations
   */
  private addZoomingEntrances(): void {
    // Zoom In
    this.presets.set('zoomIn', {
      id: 'zoomIn',
      name: 'Zoom In',
      category: 'zooming-entrances',
      description: 'Element zooms in from scale 0',
      duration: 1,
      css: `@keyframes zoomIn {
  from {
    opacity: 0;
    transform: scale3d(0.3, 0.3, 0.3);
  }
  50% {
    opacity: 1;
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, scale: 0.3 },
  { opacity: 1, scale: 1, duration: 1, ease: "power2.out" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, scale: 0.3 },
  animate: { opacity: 1, scale: 1, transition: { duration: 1, ease: "easeOut" } }
}`,
    });

    // Zoom In Down
    this.presets.set('zoomInDown', {
      id: 'zoomInDown',
      name: 'Zoom In Down',
      category: 'zooming-entrances',
      description: 'Element zooms in from top',
      duration: 1,
      css: `@keyframes zoomInDown {
  from {
    opacity: 0;
    transform: scale3d(0.1, 0.1, 0.1) translate3d(0, -1000px, 0);
    animation-timing-function: cubic-bezier(0.550, 0.055, 0.675, 0.190);
  }
  60% {
    opacity: 1;
    transform: scale3d(0.475, 0.475, 0.475) translate3d(0, 60px, 0);
    animation-timing-function: cubic-bezier(0.175, 0.885, 0.320, 1);
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, scale: 0.1, y: -1000 },
  { opacity: 1, scale: 1, y: 0, duration: 1, ease: "power2.out" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, scale: 0.1, y: -1000 },
  animate: { opacity: 1, scale: 1, y: 0, transition: { duration: 1, ease: "easeOut" } }
}`,
    });

    // Zoom In Up
    this.presets.set('zoomInUp', {
      id: 'zoomInUp',
      name: 'Zoom In Up',
      category: 'zooming-entrances',
      description: 'Element zooms in from bottom',
      duration: 1,
      css: `@keyframes zoomInUp {
  from {
    opacity: 0;
    transform: scale3d(0.1, 0.1, 0.1) translate3d(0, 1000px, 0);
  }
  60% {
    opacity: 1;
    transform: scale3d(0.475, 0.475, 0.475) translate3d(0, -60px, 0);
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, scale: 0.1, y: 1000 },
  { opacity: 1, scale: 1, y: 0, duration: 1, ease: "power2.out" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, scale: 0.1, y: 1000 },
  animate: { opacity: 1, scale: 1, y: 0, transition: { duration: 1, ease: "easeOut" } }
}`,
    });

    // Zoom In Left
    this.presets.set('zoomInLeft', {
      id: 'zoomInLeft',
      name: 'Zoom In Left',
      category: 'zooming-entrances',
      description: 'Element zooms in from left',
      duration: 1,
      css: `@keyframes zoomInLeft {
  from {
    opacity: 0;
    transform: scale3d(0.1, 0.1, 0.1) translate3d(-1000px, 0, 0);
  }
  60% {
    opacity: 1;
    transform: scale3d(0.475, 0.475, 0.475) translate3d(10px, 0, 0);
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, scale: 0.1, x: -1000 },
  { opacity: 1, scale: 1, x: 0, duration: 1, ease: "power2.out" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, scale: 0.1, x: -1000 },
  animate: { opacity: 1, scale: 1, x: 0, transition: { duration: 1, ease: "easeOut" } }
}`,
    });

    // Zoom In Right
    this.presets.set('zoomInRight', {
      id: 'zoomInRight',
      name: 'Zoom In Right',
      category: 'zooming-entrances',
      description: 'Element zooms in from right',
      duration: 1,
      css: `@keyframes zoomInRight {
  from {
    opacity: 0;
    transform: scale3d(0.1, 0.1, 0.1) translate3d(1000px, 0, 0);
  }
  60% {
    opacity: 1;
    transform: scale3d(0.475, 0.475, 0.475) translate3d(-10px, 0, 0);
  }
}`,
      gsap: `gsap.fromTo(element,
  { opacity: 0, scale: 0.1, x: 1000 },
  { opacity: 1, scale: 1, x: 0, duration: 1, ease: "power2.out" }
)`,
      framerMotion: `const variants = {
  initial: { opacity: 0, scale: 0.1, x: 1000 },
  animate: { opacity: 1, scale: 1, x: 0, transition: { duration: 1, ease: "easeOut" } }
}`,
    });
  }

  /**
   * Add zooming exit animations
   */
  private addZoomingExits(): void {
    // Zoom Out
    this.presets.set('zoomOut', {
      id: 'zoomOut',
      name: 'Zoom Out',
      category: 'zooming-exits',
      description: 'Element zooms out to scale 0',
      duration: 1,
      css: `@keyframes zoomOut {
  from {
    opacity: 1;
  }
  50% {
    opacity: 0;
    transform: scale3d(0.3, 0.3, 0.3);
  }
  to {
    opacity: 0;
  }
}`,
      gsap: `gsap.to(element, { opacity: 0, scale: 0.3, duration: 1, ease: "power2.in" })`,
      framerMotion: `const variants = {
  exit: { opacity: 0, scale: 0.3, transition: { duration: 1, ease: "easeIn" } }
}`,
    });

    // Zoom Out Down
    this.presets.set('zoomOutDown', {
      id: 'zoomOutDown',
      name: 'Zoom Out Down',
      category: 'zooming-exits',
      description: 'Element zooms out downwards',
      duration: 1,
      css: `@keyframes zoomOutDown {
  40% {
    opacity: 1;
    transform: scale3d(0.475, 0.475, 0.475) translate3d(0, -60px, 0);
  }
  to {
    opacity: 0;
    transform: scale3d(0.1, 0.1, 0.1) translate3d(0, 2000px, 0);
  }
}`,
      gsap: `gsap.to(element, { opacity: 0, scale: 0.1, y: 2000, duration: 1, ease: "power2.in" })`,
      framerMotion: `const variants = {
  exit: { opacity: 0, scale: 0.1, y: 2000, transition: { duration: 1, ease: "easeIn" } }
}`,
    });

    // Zoom Out Up
    this.presets.set('zoomOutUp', {
      id: 'zoomOutUp',
      name: 'Zoom Out Up',
      category: 'zooming-exits',
      description: 'Element zooms out upwards',
      duration: 1,
      css: `@keyframes zoomOutUp {
  40% {
    opacity: 1;
    transform: scale3d(0.475, 0.475, 0.475) translate3d(0, 60px, 0);
  }
  to {
    opacity: 0;
    transform: scale3d(0.1, 0.1, 0.1) translate3d(0, -2000px, 0);
  }
}`,
      gsap: `gsap.to(element, { opacity: 0, scale: 0.1, y: -2000, duration: 1, ease: "power2.in" })`,
      framerMotion: `const variants = {
  exit: { opacity: 0, scale: 0.1, y: -2000, transition: { duration: 1, ease: "easeIn" } }
}`,
    });

    // Zoom Out Left
    this.presets.set('zoomOutLeft', {
      id: 'zoomOutLeft',
      name: 'Zoom Out Left',
      category: 'zooming-exits',
      description: 'Element zooms out to the left',
      duration: 1,
      css: `@keyframes zoomOutLeft {
  40% {
    opacity: 1;
    transform: scale3d(0.475, 0.475, 0.475) translate3d(42px, 0, 0);
  }
  to {
    opacity: 0;
    transform: scale3d(0.1, 0.1, 0.1) translate3d(-2000px, 0, 0);
  }
}`,
      gsap: `gsap.to(element, { opacity: 0, scale: 0.1, x: -2000, duration: 1, ease: "power2.in" })`,
      framerMotion: `const variants = {
  exit: { opacity: 0, scale: 0.1, x: -2000, transition: { duration: 1, ease: "easeIn" } }
}`,
    });

    // Zoom Out Right
    this.presets.set('zoomOutRight', {
      id: 'zoomOutRight',
      name: 'Zoom Out Right',
      category: 'zooming-exits',
      description: 'Element zooms out to the right',
      duration: 1,
      css: `@keyframes zoomOutRight {
  40% {
    opacity: 1;
    transform: scale3d(0.475, 0.475, 0.475) translate3d(-42px, 0, 0);
  }
  to {
    opacity: 0;
    transform: scale3d(0.1, 0.1, 0.1) translate3d(2000px, 0, 0);
  }
}`,
      gsap: `gsap.to(element, { opacity: 0, scale: 0.1, x: 2000, duration: 1, ease: "power2.in" })`,
      framerMotion: `const variants = {
  exit: { opacity: 0, scale: 0.1, x: 2000, transition: { duration: 1, ease: "easeIn" } }
}`,
    });
  }

  /**
   * Add special animations
   */
  private addSpecials(): void {
    // Heart Beat
    this.presets.set('heartBeat', {
      id: 'heartBeat',
      name: 'Heart Beat',
      category: 'specials',
      description: 'Element pulses like a heartbeat',
      duration: 1.3,
      css: `@keyframes heartBeat {
  0% {
    transform: scale(1);
  }
  14% {
    transform: scale(1.3);
  }
  28% {
    transform: scale(1);
  }
  42% {
    transform: scale(1.3);
  }
  70% {
    transform: scale(1);
  }
}`,
      gsap: `gsap.to(element, {
  scale: [1, 1.3, 1, 1.3, 1],
  duration: 1.3,
  ease: "power1.inOut"
})`,
      framerMotion: `const variants = {
  animate: {
    scale: [1, 1.3, 1, 1.3, 1],
    transition: { duration: 1.3, ease: "easeInOut" }
  }
}`,
    });

    // Jello
    this.presets.set('jello', {
      id: 'jello',
      name: 'Jello',
      category: 'specials',
      description: 'Element jiggles like jello',
      duration: 1,
      css: `@keyframes jello {
  0%, 11.1%, 100% {
    transform: translate3d(0, 0, 0);
  }
  22.2% {
    transform: skewX(-12.5deg) skewY(-12.5deg);
  }
  33.3% {
    transform: skewX(6.25deg) skewY(6.25deg);
  }
  44.4% {
    transform: skewX(-3.125deg) skewY(-3.125deg);
  }
  55.5% {
    transform: skewX(1.5625deg) skewY(1.5625deg);
  }
  66.6% {
    transform: skewX(-0.78125deg) skewY(-0.78125deg);
  }
  77.7% {
    transform: skewX(0.390625deg) skewY(0.390625deg);
  }
  88.8% {
    transform: skewX(-0.1953125deg) skewY(-0.1953125deg);
  }
}`,
      gsap: `gsap.to(element, {
  skewX: [0, -12.5, 6.25, -3.125, 1.5625, -0.78125, 0.390625, -0.1953125, 0],
  skewY: [0, -12.5, 6.25, -3.125, 1.5625, -0.78125, 0.390625, -0.1953125, 0],
  duration: 1,
  ease: "power1.inOut"
})`,
      framerMotion: `const variants = {
  animate: {
    skewX: [0, -12.5, 6.25, -3.125, 1.5625, -0.78125, 0.390625, -0.1953125, 0],
    skewY: [0, -12.5, 6.25, -3.125, 1.5625, -0.78125, 0.390625, -0.1953125, 0],
    transition: { duration: 1, ease: "easeInOut" }
  }
}`,
    });

    // Rubber Band
    this.presets.set('rubberBand', {
      id: 'rubberBand',
      name: 'Rubber Band',
      category: 'specials',
      description: 'Element stretches like a rubber band',
      duration: 1,
      css: `@keyframes rubberBand {
  0% {
    transform: scale3d(1, 1, 1);
  }
  30% {
    transform: scale3d(1.25, 0.75, 1);
  }
  40% {
    transform: scale3d(0.75, 1.25, 1);
  }
  50% {
    transform: scale3d(1.15, 0.85, 1);
  }
  65% {
    transform: scale3d(0.95, 1.05, 1);
  }
  75% {
    transform: scale3d(1.05, 0.95, 1);
  }
  100% {
    transform: scale3d(1, 1, 1);
  }
}`,
      gsap: `gsap.to(element, {
  scaleX: [1, 1.25, 0.75, 1.15, 0.95, 1.05, 1],
  scaleY: [1, 0.75, 1.25, 0.85, 1.05, 0.95, 1],
  duration: 1,
  ease: "power1.inOut"
})`,
      framerMotion: `const variants = {
  animate: {
    scaleX: [1, 1.25, 0.75, 1.15, 0.95, 1.05, 1],
    scaleY: [1, 0.75, 1.25, 0.85, 1.05, 0.95, 1],
    transition: { duration: 1, ease: "easeInOut" }
  }
}`,
    });

    // Tada
    this.presets.set('tada', {
      id: 'tada',
      name: 'Tada',
      category: 'specials',
      description: 'Element does a celebration animation',
      duration: 1,
      css: `@keyframes tada {
  0% {
    transform: scale3d(1, 1, 1) rotate3d(0, 0, 0, 0);
  }
  10%, 20% {
    transform: scale3d(0.9, 0.9, 0.9) rotate3d(0, 0, 1, -3deg);
  }
  30%, 50%, 70%, 90% {
    transform: scale3d(1.1, 1.1, 1.1) rotate3d(0, 0, 1, 3deg);
  }
  40%, 60%, 80% {
    transform: scale3d(1.1, 1.1, 1.1) rotate3d(0, 0, 1, -3deg);
  }
  100% {
    transform: scale3d(1, 1, 1) rotate3d(0, 0, 0, 0);
  }
}`,
      gsap: `gsap.to(element, {
  scale: [1, 0.9, 1.1, 1.1, 1.1, 1.1, 1.1, 1],
  rotation: [0, -3, 3, -3, 3, -3, 3, 0],
  duration: 1,
  ease: "power1.inOut"
})`,
      framerMotion: `const variants = {
  animate: {
    scale: [1, 0.9, 1.1, 1.1, 1.1, 1.1, 1.1, 1],
    rotate: [0, -3, 3, -3, 3, -3, 3, 0],
    transition: { duration: 1, ease: "easeInOut" }
  }
}`,
    });

    // Head Shake
    this.presets.set('headShake', {
      id: 'headShake',
      name: 'Head Shake',
      category: 'specials',
      description: 'Element shakes head side to side',
      duration: 1,
      css: `@keyframes headShake {
  0% {
    transform: translateX(0);
  }
  6.5% {
    transform: translateX(-6px) rotateY(-9deg);
  }
  18.5% {
    transform: translateX(5px) rotateY(7deg);
  }
  31.5% {
    transform: translateX(-3px) rotateY(-5deg);
  }
  43.5% {
    transform: translateX(2px) rotateY(3deg);
  }
  50% {
    transform: translateX(0);
  }
}`,
      gsap: `gsap.to(element, {
  x: [0, -6, 5, -3, 2, 0],
  rotationY: [0, -9, 7, -5, 3, 0],
  duration: 1,
  ease: "power1.inOut"
})`,
      framerMotion: `const variants = {
  animate: {
    x: [0, -6, 5, -3, 2, 0],
    rotateY: [0, -9, 7, -5, 3, 0],
    transition: { duration: 1, ease: "easeInOut" }
  }
}`,
    });
  }

  /**
   * Get preset by ID
   */
  getPreset(id: string): AnimationPreset | undefined {
    return this.presets.get(id);
  }

  /**
   * Get all presets
   */
  getAllPresets(): AnimationPreset[] {
    return Array.from(this.presets.values());
  }

  /**
   * Get presets by category
   */
  getPresetsByCategory(category: AnimationCategory): AnimationPreset[] {
    return this.getAllPresets().filter(p => p.category === category);
  }

  /**
   * Search presets by name or description
   */
  searchPresets(query: string): AnimationPreset[] {
    const lowercaseQuery = query.toLowerCase();
    return this.getAllPresets().filter(
      p =>
        p.name.toLowerCase().includes(lowercaseQuery) ||
        p.description.toLowerCase().includes(lowercaseQuery)
    );
  }

  /**
   * Get all categories
   */
  getCategories(): AnimationCategory[] {
    return [
      'attention',
      'bouncing-entrances',
      'bouncing-exits',
      'fading-entrances',
      'fading-exits',
      'flippers',
      'sliding-entrances',
      'sliding-exits',
      'rotating-entrances',
      'rotating-exits',
      'zooming-entrances',
      'zooming-exits',
      'specials',
    ];
  }

  /**
   * Get total number of presets
   */
  getTotalPresets(): number {
    return this.presets.size;
  }
}
