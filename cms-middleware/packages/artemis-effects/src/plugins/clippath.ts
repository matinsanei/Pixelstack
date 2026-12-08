/**
 * CSS Clip-path Plugin
 * Visual clip-path editor with shapes and custom polygons
 */

import type { EffectPlugin, ClipPathProperties } from '../core/types';

/**
 * Apply CSS clip-path to an element
 */
function applyClipPath(element: Element, props: Record<string, any>): void {
  const htmlElement = element as HTMLElement;
  const clipProps = props as ClipPathProperties;
  let clipPathValue = '';

  switch (clipProps.type) {
    case 'polygon':
      if (clipProps.polygonPoints && clipProps.polygonPoints.length > 0) {
        const points = clipProps.polygonPoints
          .map((p: { x: number; y: number }) => `${p.x}% ${p.y}%`)
          .join(', ');
        clipPathValue = `polygon(${points})`;
      }
      break;

    case 'circle':
      clipPathValue = `circle(${clipProps.circleRadius || 50}% at ${clipProps.circleX || 50}% ${clipProps.circleY || 50}%)`;
      break;

    case 'ellipse':
      clipPathValue = `ellipse(${clipProps.ellipseRx || 50}% ${clipProps.ellipseRy || 50}% at ${clipProps.ellipseX || 50}% ${clipProps.ellipseY || 50}%)`;
      break;

    case 'inset':
      const top = clipProps.insetTop || 0;
      const right = clipProps.insetRight || 0;
      const bottom = clipProps.insetBottom || 0;
      const left = clipProps.insetLeft || 0;
      const round = clipProps.insetRound || 0;
      clipPathValue = round > 0
        ? `inset(${top}% ${right}% ${bottom}% ${left}% round ${round}px)`
        : `inset(${top}% ${right}% ${bottom}% ${left}%)`;
      break;

    default:
      clipPathValue = 'none';
  }

  htmlElement.style.clipPath = clipPathValue;
}

/**
 * Preset shapes for quick selection
 */
const CLIP_PATH_PRESETS = [
  {
    name: 'Triangle',
    description: 'Equilateral triangle',
    values: {
      type: 'polygon',
      polygonPoints: [
        { x: 50, y: 0 },
        { x: 0, y: 100 },
        { x: 100, y: 100 },
      ],
    },
  },
  {
    name: 'Diamond',
    description: 'Diamond shape',
    values: {
      type: 'polygon',
      polygonPoints: [
        { x: 50, y: 0 },
        { x: 100, y: 50 },
        { x: 50, y: 100 },
        { x: 0, y: 50 },
      ],
    },
  },
  {
    name: 'Pentagon',
    description: 'Pentagon shape',
    values: {
      type: 'polygon',
      polygonPoints: [
        { x: 50, y: 0 },
        { x: 100, y: 38 },
        { x: 82, y: 100 },
        { x: 18, y: 100 },
        { x: 0, y: 38 },
      ],
    },
  },
  {
    name: 'Hexagon',
    description: 'Hexagon shape',
    values: {
      type: 'polygon',
      polygonPoints: [
        { x: 25, y: 0 },
        { x: 75, y: 0 },
        { x: 100, y: 50 },
        { x: 75, y: 100 },
        { x: 25, y: 100 },
        { x: 0, y: 50 },
      ],
    },
  },
  {
    name: 'Star',
    description: '5-point star',
    values: {
      type: 'polygon',
      polygonPoints: [
        { x: 50, y: 0 },
        { x: 61, y: 35 },
        { x: 98, y: 35 },
        { x: 68, y: 57 },
        { x: 79, y: 91 },
        { x: 50, y: 70 },
        { x: 21, y: 91 },
        { x: 32, y: 57 },
        { x: 2, y: 35 },
        { x: 39, y: 35 },
      ],
    },
  },
  {
    name: 'Arrow Right',
    description: 'Right-pointing arrow',
    values: {
      type: 'polygon',
      polygonPoints: [
        { x: 0, y: 20 },
        { x: 60, y: 20 },
        { x: 60, y: 0 },
        { x: 100, y: 50 },
        { x: 60, y: 100 },
        { x: 60, y: 80 },
        { x: 0, y: 80 },
      ],
    },
  },
  {
    name: 'Circle',
    description: 'Perfect circle',
    values: {
      type: 'circle',
      circleRadius: 50,
      circleX: 50,
      circleY: 50,
    },
  },
  {
    name: 'Ellipse',
    description: 'Horizontal ellipse',
    values: {
      type: 'ellipse',
      ellipseRx: 50,
      ellipseRy: 35,
      ellipseX: 50,
      ellipseY: 50,
    },
  },
  {
    name: 'Rounded Inset',
    description: 'Inset with rounded corners',
    values: {
      type: 'inset',
      insetTop: 10,
      insetRight: 10,
      insetBottom: 10,
      insetLeft: 10,
      insetRound: 20,
    },
  },
  {
    name: 'Parallelogram',
    description: 'Parallelogram shape',
    values: {
      type: 'polygon',
      polygonPoints: [
        { x: 25, y: 0 },
        { x: 100, y: 0 },
        { x: 75, y: 100 },
        { x: 0, y: 100 },
      ],
    },
  },
  {
    name: 'Chevron',
    description: 'Chevron pointing right',
    values: {
      type: 'polygon',
      polygonPoints: [
        { x: 0, y: 0 },
        { x: 75, y: 0 },
        { x: 100, y: 50 },
        { x: 75, y: 100 },
        { x: 0, y: 100 },
        { x: 25, y: 50 },
      ],
    },
  },
  {
    name: 'Message',
    description: 'Speech bubble',
    values: {
      type: 'polygon',
      polygonPoints: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 75 },
        { x: 75, y: 75 },
        { x: 75, y: 100 },
        { x: 50, y: 75 },
        { x: 0, y: 75 },
      ],
    },
  },
  {
    name: 'Rabbet',
    description: 'Notched corner',
    values: {
      type: 'polygon',
      polygonPoints: [
        { x: 0, y: 15 },
        { x: 15, y: 15 },
        { x: 15, y: 0 },
        { x: 85, y: 0 },
        { x: 85, y: 15 },
        { x: 100, y: 15 },
        { x: 100, y: 85 },
        { x: 85, y: 85 },
        { x: 85, y: 100 },
        { x: 15, y: 100 },
        { x: 15, y: 85 },
        { x: 0, y: 85 },
      ],
    },
  },
  {
    name: 'Bevel',
    description: 'All corners cut',
    values: {
      type: 'polygon',
      polygonPoints: [
        { x: 20, y: 0 },
        { x: 80, y: 0 },
        { x: 100, y: 20 },
        { x: 100, y: 80 },
        { x: 80, y: 100 },
        { x: 20, y: 100 },
        { x: 0, y: 80 },
        { x: 0, y: 20 },
      ],
    },
  },
  {
    name: 'Left Point',
    description: 'Point on left side',
    values: {
      type: 'polygon',
      polygonPoints: [
        { x: 25, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 25, y: 100 },
        { x: 0, y: 50 },
      ],
    },
  },
];

/**
 * Clip-path Plugin Definition
 */
export const ClipPathPlugin: EffectPlugin = {
  id: 'css-clippath',
  name: 'Clip-path',
  category: 'transform',
  description: 'Clip elements with shapes and custom polygons',
  icon: '✂️',
  color: '#f59e0b',
  gpu: true,
  properties: [
    {
      id: 'type',
      name: 'Shape Type',
      type: 'select',
      value: 'polygon',
      options: ['polygon', 'circle', 'ellipse', 'inset', 'none'],
      description: 'Type of clipping shape',
    },
    // Circle properties
    {
      id: 'circleRadius',
      name: 'Circle Radius',
      type: 'range',
      value: 50,
      min: 0,
      max: 100,
      step: 1,
      unit: '%',
      description: 'Circle radius',
      visibleWhen: { type: 'circle' },
    },
    {
      id: 'circleX',
      name: 'Circle Center X',
      type: 'range',
      value: 50,
      min: 0,
      max: 100,
      step: 1,
      unit: '%',
      description: 'Circle center X position',
      visibleWhen: { type: 'circle' },
    },
    {
      id: 'circleY',
      name: 'Circle Center Y',
      type: 'range',
      value: 50,
      min: 0,
      max: 100,
      step: 1,
      unit: '%',
      description: 'Circle center Y position',
      visibleWhen: { type: 'circle' },
    },
    // Ellipse properties
    {
      id: 'ellipseRx',
      name: 'Ellipse Radius X',
      type: 'range',
      value: 50,
      min: 0,
      max: 100,
      step: 1,
      unit: '%',
      description: 'Ellipse horizontal radius',
      visibleWhen: { type: 'ellipse' },
    },
    {
      id: 'ellipseRy',
      name: 'Ellipse Radius Y',
      type: 'range',
      value: 35,
      min: 0,
      max: 100,
      step: 1,
      unit: '%',
      description: 'Ellipse vertical radius',
      visibleWhen: { type: 'ellipse' },
    },
    {
      id: 'ellipseX',
      name: 'Ellipse Center X',
      type: 'range',
      value: 50,
      min: 0,
      max: 100,
      step: 1,
      unit: '%',
      description: 'Ellipse center X position',
      visibleWhen: { type: 'ellipse' },
    },
    {
      id: 'ellipseY',
      name: 'Ellipse Center Y',
      type: 'range',
      value: 50,
      min: 0,
      max: 100,
      step: 1,
      unit: '%',
      description: 'Ellipse center Y position',
      visibleWhen: { type: 'ellipse' },
    },
    // Inset properties
    {
      id: 'insetTop',
      name: 'Inset Top',
      type: 'range',
      value: 0,
      min: 0,
      max: 50,
      step: 1,
      unit: '%',
      description: 'Top inset',
      visibleWhen: { type: 'inset' },
    },
    {
      id: 'insetRight',
      name: 'Inset Right',
      type: 'range',
      value: 0,
      min: 0,
      max: 50,
      step: 1,
      unit: '%',
      description: 'Right inset',
      visibleWhen: { type: 'inset' },
    },
    {
      id: 'insetBottom',
      name: 'Inset Bottom',
      type: 'range',
      value: 0,
      min: 0,
      max: 50,
      step: 1,
      unit: '%',
      description: 'Bottom inset',
      visibleWhen: { type: 'inset' },
    },
    {
      id: 'insetLeft',
      name: 'Inset Left',
      type: 'range',
      value: 0,
      min: 0,
      max: 50,
      step: 1,
      unit: '%',
      description: 'Left inset',
      visibleWhen: { type: 'inset' },
    },
    {
      id: 'insetRound',
      name: 'Inset Round',
      type: 'range',
      value: 0,
      min: 0,
      max: 50,
      step: 1,
      unit: 'px',
      description: 'Border radius for inset',
      visibleWhen: { type: 'inset' },
    },
  ],
  presets: CLIP_PATH_PRESETS,
  apply: applyClipPath,
};
