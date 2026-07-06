export { AnimationGenerator } from './AnimationGenerator';
export type {
  AnimationEasing,
  AnimationProperty,
  Keyframe,
  AnimationConfig,
  TimelineConfig,
  GeneratedAnimation,
} from './AnimationGenerator';

export { AnimationPresetsLibrary } from './AnimationPresets';
export type { AnimationPreset, AnimationCategory } from './AnimationPresets';

export { GSAPTimelineBuilder } from './GSAPTimelineBuilder';
export type {
  GSAPTimelineLayer,
  GSAPScrollTriggerConfig,
  GSAPTimelineConfig,
  GSAPCodeOutput,
} from './GSAPTimelineBuilder';

export { CSSKeyframesEditor } from './CSSKeyframesEditor';
export type {
  TransformProperty,
  CSSAnimatableProperty,
  EasingFunction,
  KeyframeStep,
  TransformValue,
  CSSAnimation,
  AnimationPreset as KeyframeAnimationPreset,
  GeneratedKeyframesCode,
} from './CSSKeyframesEditor';
