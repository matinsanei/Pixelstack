// global.d.ts
declare module '*.css';
declare module '*.scss';
declare module '*.sass';
declare module 'flubber' {
  export type Interpolator = (t: number) => string;
  export function interpolate(from: string, to: string, options?: Record<string, unknown>): Interpolator;
  export function combine(from: string[], to: string, options?: Record<string, unknown>): Interpolator;
  export function separate(from: string, to: string[], options?: Record<string, unknown>): Interpolator;
}
