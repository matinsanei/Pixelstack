"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

/* ============================================================================
 * Types & Palette
 * ========================================================================== */

type StitchKind = "stem" | "leaf" | "petal" | "knot" | "detail";
type AnimationSpeed = "normal" | "fast";
type DrawerTab = "courses" | "materials" | "about" | "consult" | null;

interface StitchSegment {
  id: string;
  d: string;
  color: string;
  width: number;
  kind: StitchKind;
  opacity?: number;
}

interface EmbroideryPattern {
  id: string;
  title: string;
  subtitle: string;
  technique: string;
  palette: { hex: string; name: string }[];
  segments: StitchSegment[];
}

const THREAD = {
  sageDark: "#5F6F52",
  sageLeaf: "#6B7B5C",
  sageSoft: "#819271",
  mustard: "#D4A037",
  mustardLight: "#E2B552",
  mustardDeep: "#BC8826",
  terracotta: "#C46B49",
  terracottaDeep: "#A85435",
  dustyRose: "#C87D87",
  dustyRoseLight: "#D99AA2",
  dustyRoseDeep: "#AC636D",
  warmBrown: "#5C4033",
  warmBrownDeep: "#442D22",
  warmBrownLight: "#795645",
  creamHighlight: "#FBF7F0",
} as const;

/* ============================================================================
 * Geometric Helpers for Botanical Embroidery Stitches
 * ========================================================================== */

const round = (n: number) => Math.round(n * 10) / 10;

/** Creates a tight spiral SVG path that stitches like a plump French knot */
function makeFrenchKnotPath(cx: number, cy: number, radius = 3.2): string {
  const r1 = radius * 0.45;
  const r2 = radius;
  return [
    `M ${round(cx + r1)} ${round(cy)}`,
    `A ${round(r1)} ${round(r1)} 0 1 1 ${round(cx - r1)} ${round(cy)}`,
    `A ${round(r2)} ${round(r2)} 0 1 1 ${round(cx + r2 * 0.92)} ${round(cy + r2 * 0.25)}`,
    `A ${round(r2 * 0.75)} ${round(r2 * 0.75)} 0 0 1 ${round(cx - r1 * 0.4)} ${round(cy + r2 * 0.6)}`,
  ].join(" ");
}

/** Creates a plump tapered satin/lazy-daisy petal path radiating from (cx, cy) */
function makePetalLoop(
  cx: number,
  cy: number,
  angleDeg: number,
  length: number,
  spread: number
): string {
  const rad = (angleDeg * Math.PI) / 180;
  const perp = rad + Math.PI / 2;

  const tipX = cx + Math.cos(rad) * length;
  const tipY = cy + Math.sin(rad) * length;

  const mid1X = cx + Math.cos(rad) * (length * 0.56) + Math.cos(perp) * spread;
  const mid1Y = cy + Math.sin(rad) * (length * 0.56) + Math.sin(perp) * spread;

  const mid2X = cx + Math.cos(rad) * (length * 0.56) - Math.cos(perp) * spread;
  const mid2Y = cy + Math.sin(rad) * (length * 0.56) - Math.sin(perp) * spread;

  return `M ${round(cx)} ${round(cy)} Q ${round(mid1X)} ${round(mid1Y)} ${round(tipX)} ${round(tipY)} Q ${round(mid2X)} ${round(mid2Y)} ${round(cx)} ${round(cy)}`;
}

/** Creates a single slightly curved satin stitch line from base to tip */
function makeCurvedStroke(
  cx: number,
  cy: number,
  angleDeg: number,
  length: number,
  curveOffset = 0,
  startOffset = 0
): string {
  const rad = (angleDeg * Math.PI) / 180;
  const perp = rad + Math.PI / 2;

  const sx = cx + Math.cos(rad) * startOffset;
  const sy = cy + Math.sin(rad) * startOffset;
  const ex = cx + Math.cos(rad) * length;
  const ey = cy + Math.sin(rad) * length;
  const mx = (sx + ex) / 2 + Math.cos(perp) * curveOffset;
  const my = (sy + ey) / 2 + Math.sin(perp) * curveOffset;

  return `M ${round(sx)} ${round(sy)} Q ${round(mx)} ${round(my)} ${round(ex)} ${round(ey)}`;
}

/** Creates a multi-stroke embroidered botanical leaf (3 overlapping plump curves) */
function makeEmbroideredLeaf(
  prefix: string,
  bx: number,
  by: number,
  angleDeg: number,
  length: number,
  width: number,
  outerColor: string,
  innerColor: string
): StitchSegment[] {
  const rad = (angleDeg * Math.PI) / 180;
  const perp = rad + Math.PI / 2;

  const tx = bx + Math.cos(rad) * length;
  const ty = by + Math.sin(rad) * length;

  const l1x = bx + Math.cos(rad) * (length * 0.45) + Math.cos(perp) * width;
  const l1y = by + Math.sin(rad) * (length * 0.45) + Math.sin(perp) * width;

  const r1x = bx + Math.cos(rad) * (length * 0.45) - Math.cos(perp) * width;
  const r1y = by + Math.sin(rad) * (length * 0.45) - Math.sin(perp) * width;

  return [
    {
      id: `${prefix}-a`,
      d: `M ${round(bx)} ${round(by)} Q ${round(l1x)} ${round(l1y)} ${round(tx)} ${round(ty)}`,
      color: outerColor,
      width: 4.4,
      kind: "leaf",
    },
    {
      id: `${prefix}-b`,
      d: `M ${round(tx)} ${round(ty)} Q ${round(r1x)} ${round(r1y)} ${round(bx)} ${round(by)}`,
      color: outerColor,
      width: 4.4,
      kind: "leaf",
    },
    {
      id: `${prefix}-vein`,
      d: makeCurvedStroke(bx, by, angleDeg, length * 0.88, width * 0.12, 2),
      color: innerColor,
      width: 2.6,
      kind: "detail",
    },
  ];
}

/** Creates a concentric woven-wheel / spiral miniature rose made of layered curved arcs */
function makeWovenRose(
  prefix: string,
  cx: number,
  cy: number,
  maxRadius: number,
  innerColor: string,
  midColor: string,
  outerColor: string
): StitchSegment[] {
  const segments: StitchSegment[] = [];

  // Tight inner heart spiral
  segments.push({
    id: `${prefix}-core`,
    d: makeFrenchKnotPath(cx, cy, maxRadius * 0.24),
    color: innerColor,
    width: 4.2,
    kind: "knot",
  });

  // Concentric overlapping bullion/woven arcs (3 rings)
  const rings = [
    { count: 4, r: maxRadius * 0.42, span: 98, color: innerColor, w: 4.5, offset: 15 },
    { count: 5, r: maxRadius * 0.68, span: 84, color: midColor, w: 5.0, offset: 42 },
    { count: 6, r: maxRadius * 0.94, span: 72, color: outerColor, w: 5.2, offset: 10 },
  ];

  rings.forEach((ring, rIdx) => {
    for (let i = 0; i < ring.count; i++) {
      const startDeg = ring.offset + (i * 360) / ring.count;
      const endDeg = startDeg + ring.span;
      const midDeg = (startDeg + endDeg) / 2;

      const sRad = (startDeg * Math.PI) / 180;
      const eRad = (endDeg * Math.PI) / 180;
      const mRad = (midDeg * Math.PI) / 180;

      const sx = cx + Math.cos(sRad) * (ring.r * 0.88);
      const sy = cy + Math.sin(sRad) * (ring.r * 0.88);
      const ex = cx + Math.cos(eRad) * (ring.r * 0.94);
      const ey = cy + Math.sin(eRad) * (ring.r * 0.94);
      const ctrlR = ring.r * 1.24;
      const mx = cx + Math.cos(mRad) * ctrlR;
      const my = cy + Math.sin(mRad) * ctrlR;

      segments.push({
        id: `${prefix}-r${rIdx}-p${i}`,
        d: `M ${round(sx)} ${round(sy)} Q ${round(mx)} ${round(my)} ${round(ex)} ${round(ey)}`,
        color: ring.color,
        width: ring.w,
        kind: "petal",
      });
    }
  });

  return segments;
}

/* ============================================================================
 * 3 Signature Artisanal Embroidery Patterns (centered in hoop 230, 266)
 * ========================================================================== */

function buildWildflowersPattern(): EmbroideryPattern {
  const segs: StitchSegment[] = [];

  // 1. Five graceful meadow stems rising from gathered base (228, 368)
  const stems: [string, string, string, number][] = [
    ["wf-stem-1", "M 226 368 C 204 334, 174 294, 152 224", THREAD.sageDark, 3.6],
    ["wf-stem-2", "M 228 368 C 218 326, 206 278, 198 190", THREAD.sageLeaf, 3.4],
    ["wf-stem-3", "M 230 368 C 232 316, 236 254, 240 176", THREAD.sageDark, 3.8],
    ["wf-stem-4", "M 232 368 C 254 326, 276 280, 294 218", THREAD.sageLeaf, 3.4],
    ["wf-stem-5", "M 234 368 C 262 342, 296 310, 322 266", THREAD.sageDark, 3.1],
    // Small delicate offshoot twigs
    ["wf-twig-1", "M 184 296 Q 158 286 138 266", THREAD.sageLeaf, 2.5],
    ["wf-twig-2", "M 268 292 Q 292 272 314 236", THREAD.sageLeaf, 2.5],
  ];

  stems.forEach(([id, d, color, width]) => {
    segs.push({ id, d, color, width, kind: "stem" });
  });

  // 2. Botanical sage leaves along the stems
  segs.push(
    ...makeEmbroideredLeaf("wf-lf-1", 200, 328, -148, 36, 9, THREAD.sageLeaf, THREAD.sageSoft),
    ...makeEmbroideredLeaf("wf-lf-2", 180, 286, -128, 30, 8, THREAD.sageDark, THREAD.sageSoft),
    ...makeEmbroideredLeaf("wf-lf-3", 214, 294, -108, 28, 7, THREAD.sageLeaf, THREAD.sageSoft),
    ...makeEmbroideredLeaf("wf-lf-4", 234, 308, -32, 32, 8.5, THREAD.sageDark, THREAD.sageSoft),
    ...makeEmbroideredLeaf("wf-lf-5", 254, 326, -24, 36, 9, THREAD.sageLeaf, THREAD.sageSoft),
    ...makeEmbroideredLeaf("wf-lf-6", 278, 278, -58, 26, 7, THREAD.sageDark, THREAD.sageSoft),
    ...makeEmbroideredLeaf("wf-lf-7", 294, 302, -16, 28, 7.5, THREAD.sageLeaf, THREAD.sageSoft)
  );

  // 3. Center-top Terracotta Meadow Poppy at (240, 174)
  const poppyAngles = [-145, -105, -62, -18, 28];
  poppyAngles.forEach((deg, idx) => {
    segs.push({
      id: `wf-poppy-p-${idx}`,
      d: makePetalLoop(240, 176, deg, 27, 10.5),
      color: idx % 2 === 0 ? THREAD.terracotta : THREAD.terracottaDeep,
      width: 4.8,
      kind: "petal",
    });
    segs.push({
      id: `wf-poppy-fill-${idx}`,
      d: makeCurvedStroke(240, 176, deg, 21, 1.5, 4),
      color: THREAD.terracotta,
      width: 4.5,
      kind: "petal",
    });
  });
  segs.push(
    { id: "wf-poppy-c1", d: makeFrenchKnotPath(240, 175, 4.2), color: THREAD.warmBrown, width: 4.4, kind: "knot" },
    { id: "wf-poppy-c2", d: makeFrenchKnotPath(233, 171, 2.2), color: THREAD.mustard, width: 3.0, kind: "knot" },
    { id: "wf-poppy-c3", d: makeFrenchKnotPath(247, 171, 2.2), color: THREAD.mustard, width: 3.0, kind: "knot" },
    { id: "wf-poppy-c4", d: makeFrenchKnotPath(240, 167, 2.2), color: THREAD.mustard, width: 3.0, kind: "knot" }
  );

  // 4. Left Dusty Rose Wild Daisy at (152, 222)
  for (let i = 0; i < 7; i++) {
    const angle = i * (360 / 7) - 90;
    segs.push({
      id: `wf-daisy-p-${i}`,
      d: makePetalLoop(152, 222, angle, 22, 6.2),
      color: i % 2 === 0 ? THREAD.dustyRose : THREAD.dustyRoseLight,
      width: 4.2,
      kind: "petal",
    });
  }
  segs.push(
    { id: "wf-daisy-c1", d: makeFrenchKnotPath(152, 222, 4.4), color: THREAD.mustard, width: 4.6, kind: "knot" },
    { id: "wf-daisy-c2", d: makeFrenchKnotPath(152, 222, 2.1), color: THREAD.warmBrown, width: 2.8, kind: "knot" }
  );

  // 5. Center-left Golden Mustard Buttercup Cluster at (198, 188) & (184, 212)
  for (let i = 0; i < 5; i++) {
    const angle = i * 72 - 75;
    segs.push({
      id: `wf-butter-p-${i}`,
      d: makePetalLoop(198, 188, angle, 15, 5.5),
      color: i % 2 === 0 ? THREAD.mustard : THREAD.mustardLight,
      width: 4.2,
      kind: "petal",
    });
  }
  segs.push(
    { id: "wf-butter-c", d: makeFrenchKnotPath(198, 188, 3.0), color: THREAD.warmBrown, width: 3.6, kind: "knot" },
    { id: "wf-billy-1", d: makeFrenchKnotPath(182, 212, 4.6), color: THREAD.mustard, width: 4.6, kind: "knot" },
    { id: "wf-billy-2", d: makeFrenchKnotPath(214, 218, 3.6), color: THREAD.mustardLight, width: 4.0, kind: "knot" }
  );

  // 6. Right Terracotta & Dusty Rose Wildflower Sprig at (294, 216) & (314, 236)
  for (let i = 0; i < 6; i++) {
    const angle = i * 60 - 90;
    segs.push({
      id: `wf-rflower-p-${i}`,
      d: makePetalLoop(294, 216, angle, 18, 5.5),
      color: i % 2 === 0 ? THREAD.dustyRose : THREAD.dustyRoseDeep,
      width: 4.0,
      kind: "petal",
    });
  }
  segs.push({
    id: "wf-rflower-c",
    d: makeFrenchKnotPath(294, 216, 3.6),
    color: THREAD.mustard,
    width: 4.2,
    kind: "knot",
  });

  // Delicate tiny buds & French-knot meadow sprinkles
  const meadowKnots: [number, number, string, number][] = [
    [136, 264, THREAD.terracotta, 4.0],
    [144, 254, THREAD.dustyRose, 3.2],
    [164, 196, THREAD.mustard, 3.0],
    [264, 196, THREAD.mustardLight, 3.2],
    [276, 186, THREAD.terracotta, 3.4],
    [314, 236, THREAD.terracotta, 4.2],
    [322, 266, THREAD.mustard, 4.0],
    [312, 276, THREAD.dustyRose, 3.4],
    [332, 256, THREAD.dustyRoseLight, 3.0],
  ];
  meadowKnots.forEach(([x, y, color, r], idx) => {
    segs.push({
      id: `wf-knot-${idx}`,
      d: makeFrenchKnotPath(x, y, r),
      color,
      width: 3.8,
      kind: "knot",
    });
  });

  // 7. Artisanal Warm Brown Twine Ribbon tying the bouquet base at (229, 354)
  segs.push(
    { id: "wf-tie-wrap", d: "M 216 352 Q 230 358 244 352", color: THREAD.warmBrown, width: 4.2, kind: "detail" },
    { id: "wf-tie-loop-l", d: "M 228 355 C 212 344, 202 362, 224 358", color: THREAD.warmBrownLight, width: 3.2, kind: "detail" },
    { id: "wf-tie-loop-r", d: "M 232 355 C 248 344, 258 362, 236 358", color: THREAD.warmBrownLight, width: 3.2, kind: "detail" },
    { id: "wf-tie-tail-l", d: "M 227 357 Q 218 372 212 384", color: THREAD.warmBrown, width: 2.8, kind: "detail" },
    { id: "wf-tie-tail-r", d: "M 233 357 Q 242 372 248 382", color: THREAD.warmBrown, width: 2.8, kind: "detail" }
  );

  return {
    id: "wildflowers",
    title: "گل‌های وحشی بهاری",
    subtitle: "کوک ساقه‌دوزی، گره فرانسوی و گلبرگ‌های ریز بهاری",
    technique: "ساقه‌دوزی · گره فرانسوی · گلبرگ آزاد",
    palette: [
      { hex: THREAD.sageDark, name: "سبز مریم‌گلی" },
      { hex: THREAD.terracotta, name: "تراکوتا" },
      { hex: THREAD.dustyRose, name: "رز چرک" },
      { hex: THREAD.mustard, name: "خردلی" },
      { hex: THREAD.warmBrown, name: "قهوه‌ای گرم" },
    ],
    segments: segs,
  };
}

function buildSunflowerPattern(): EmbroideryPattern {
  const segs: StitchSegment[] = [];
  const headX = 238;
  const headY = 224;

  // 1. Sturdy curved main stem & side-bud stem
  segs.push(
    {
      id: "sf-stem-main",
      d: "M 222 380 C 218 344, 224 304, 234 264",
      color: THREAD.sageDark,
      width: 5.2,
      kind: "stem",
    },
    {
      id: "sf-stem-highlight",
      d: "M 224 376 C 221 344, 226 306, 235 268",
      color: THREAD.sageLeaf,
      width: 2.6,
      kind: "detail",
    },
    {
      id: "sf-stem-bud",
      d: "M 223 326 C 194 316, 170 296, 156 268",
      color: THREAD.sageLeaf,
      width: 3.6,
      kind: "stem",
    }
  );

  // 2. Two lush sage sunflower leaves (left & right)
  segs.push(
    ...makeEmbroideredLeaf("sf-leaf-r1", 227, 326, -18, 62, 19, THREAD.sageDark, THREAD.sageSoft),
    ...makeEmbroideredLeaf("sf-leaf-r2", 232, 324, -18, 46, 10, THREAD.sageLeaf, THREAD.sageSoft),
    ...makeEmbroideredLeaf("sf-leaf-l1", 220, 344, -152, 54, 16, THREAD.sageLeaf, THREAD.sageSoft),
    ...makeEmbroideredLeaf("sf-leaf-l2", 216, 342, -152, 40, 8.5, THREAD.sageDark, THREAD.sageSoft)
  );

  // 3. Side mini sunflower bud at (152, 260)
  const budAngles = [-155, -125, -95, -65];
  budAngles.forEach((deg, idx) => {
    segs.push({
      id: `sf-bud-p-${idx}`,
      d: makePetalLoop(152, 260, deg, 22, 5.2),
      color: idx % 2 === 0 ? THREAD.mustard : THREAD.mustardLight,
      width: 4.0,
      kind: "petal",
    });
  });
  // Green sepal calyx cradling the bud
  segs.push(
    { id: "sf-bud-calyx-1", d: "M 142 264 Q 154 276 168 264", color: THREAD.sageDark, width: 4.8, kind: "leaf" },
    { id: "sf-bud-calyx-2", d: "M 146 258 Q 155 269 164 259", color: THREAD.sageLeaf, width: 3.6, kind: "leaf" }
  );

  // 4. Sunflower Back Petal Ring (14 warm golden-ochre petals)
  const petalCount = 14;
  for (let i = 0; i < petalCount; i++) {
    const angle = i * (360 / petalCount) - 90;
    const rad = (angle * Math.PI) / 180;
    const sx = headX + Math.cos(rad) * 26;
    const sy = headY + Math.sin(rad) * 26;
    segs.push({
      id: `sf-back-p-${i}`,
      d: makePetalLoop(sx, sy, angle, 44, 7.6),
      color: i % 3 === 0 ? THREAD.terracotta : THREAD.mustardDeep,
      width: 4.2,
      kind: "petal",
    });
  }

  // 5. Sunflower Front Petal Ring (14 luminous mustard satin petals, staggered)
  for (let i = 0; i < petalCount; i++) {
    const angle = i * (360 / petalCount) - 90 + 360 / (petalCount * 2);
    const rad = (angle * Math.PI) / 180;
    const sx = headX + Math.cos(rad) * 24;
    const sy = headY + Math.sin(rad) * 24;
    segs.push({
      id: `sf-front-p-${i}`,
      d: makePetalLoop(sx, sy, angle, 42, 7.2),
      color: i % 2 === 0 ? THREAD.mustard : THREAD.mustardLight,
      width: 4.6,
      kind: "petal",
    });
    segs.push({
      id: `sf-front-rib-${i}`,
      d: makeCurvedStroke(sx, sy, angle, 31, 0, 2),
      color: i % 2 === 0 ? THREAD.mustardLight : THREAD.mustard,
      width: 3.0,
      kind: "detail",
    });
  }

  // 6. Textured Warm Brown Center (woven outer border + Fibonacci French knots)
  segs.push(
    {
      id: "sf-center-ring-out",
      d: `M ${headX + 27} ${headY} A 27 27 0 1 1 ${headX - 27} ${headY} A 27 27 0 1 1 ${headX + 27} ${headY}`,
      color: THREAD.warmBrown,
      width: 5.5,
      kind: "detail",
    },
    {
      id: "sf-center-ring-in",
      d: `M ${headX + 16} ${headY} A 16 16 0 1 1 ${headX - 16} ${headY} A 16 16 0 1 1 ${headX + 16} ${headY}`,
      color: THREAD.warmBrownDeep,
      width: 6.0,
      kind: "detail",
    }
  );

  // Golden-angle sunflower seed French knots
  const seedTotal = 19;
  const goldenAngle = 137.508 * (Math.PI / 180);
  for (let i = 0; i < seedTotal; i++) {
    const r = i === 0 ? 0 : 4.8 * Math.sqrt(i);
    const theta = i * goldenAngle;
    const kx = headX + Math.cos(theta) * r;
    const ky = headY + Math.sin(theta) * r;
    const seedColor =
      i > 14
        ? THREAD.mustardDeep
        : i % 3 === 0
          ? THREAD.warmBrownLight
          : i % 2 === 0
            ? THREAD.warmBrown
            : THREAD.warmBrownDeep;
    segs.push({
      id: `sf-seed-${i}`,
      d: makeFrenchKnotPath(kx, ky, i > 14 ? 2.6 : 3.2),
      color: seedColor,
      width: 3.9,
      kind: "knot",
    });
  }

  return {
    id: "sunflower",
    title: "آفتابگردان استودیو",
    subtitle: "گلبرگ‌های ساتن‌دوزی خردلی و مرکز گره فرانسوی برجسته",
    technique: "ساتن‌دوزی · گره فرانسوی · برگ‌دوزی",
    palette: [
      { hex: THREAD.mustard, name: "خردلی طلایی" },
      { hex: THREAD.warmBrown, name: "قهوه‌ای شکلاتی" },
      { hex: THREAD.sageDark, name: "سبز زیتونی" },
      { hex: THREAD.terracotta, name: "آجری گرم" },
    ],
    segments: segs,
  };
}

function buildMiniatureRosePattern(): EmbroideryPattern {
  const segs: StitchSegment[] = [];

  // 1. Graceful crescent botanical rose branch sweeping across the hoop
  segs.push(
    {
      id: "rs-branch-main",
      d: "M 136 318 C 166 360, 246 364, 290 306 C 328 256, 314 184, 248 158",
      color: THREAD.warmBrown,
      width: 4.2,
      kind: "stem",
    },
    {
      id: "rs-twig-left",
      d: "M 184 342 C 166 322, 160 302, 166 286",
      color: THREAD.warmBrownLight,
      width: 3.0,
      kind: "stem",
    },
    {
      id: "rs-twig-top",
      d: "M 294 192 C 276 174, 256 168, 224 166",
      color: THREAD.warmBrownLight,
      width: 2.8,
      kind: "stem",
    },
    {
      id: "rs-twig-inner",
      d: "M 258 334 C 254 318, 250 310, 246 300",
      color: THREAD.warmBrown,
      width: 2.8,
      kind: "stem",
    }
  );

  // 2. Classic rose foliage clusters along the crescent curve
  segs.push(
    ...makeEmbroideredLeaf("rs-lf-1", 156, 336, 154, 30, 8.5, THREAD.sageLeaf, THREAD.sageSoft),
    ...makeEmbroideredLeaf("rs-lf-2", 184, 344, 114, 32, 9, THREAD.sageDark, THREAD.sageSoft),
    ...makeEmbroideredLeaf("rs-lf-3", 212, 348, 72, 30, 8.5, THREAD.sageLeaf, THREAD.sageSoft),
    ...makeEmbroideredLeaf("rs-lf-4", 204, 324, -124, 30, 8.5, THREAD.sageDark, THREAD.sageSoft),
    ...makeEmbroideredLeaf("rs-lf-5", 284, 312, 26, 34, 9.5, THREAD.sageDark, THREAD.sageSoft),
    ...makeEmbroideredLeaf("rs-lf-6", 308, 272, 8, 30, 8.5, THREAD.sageLeaf, THREAD.sageSoft),
    ...makeEmbroideredLeaf("rs-lf-7", 272, 258, -148, 28, 8, THREAD.sageLeaf, THREAD.sageSoft),
    ...makeEmbroideredLeaf("rs-lf-8", 308, 206, -34, 32, 8.5, THREAD.sageDark, THREAD.sageSoft),
    ...makeEmbroideredLeaf("rs-lf-9", 274, 172, -108, 28, 8, THREAD.sageLeaf, THREAD.sageSoft)
  );

  // 3. Three Woven-Wheel Miniature Roses
  // Hero Rose 1: Terracotta centerpiece at (244, 302)
  segs.push(
    ...makeWovenRose(
      "rs-rose-1",
      244,
      302,
      25,
      THREAD.terracottaDeep,
      THREAD.terracotta,
      THREAD.dustyRoseLight
    )
  );

  // Hero Rose 2: Dusty Rose bloom at (294, 228)
  segs.push(
    ...makeWovenRose(
      "rs-rose-2",
      294,
      228,
      21,
      THREAD.dustyRoseDeep,
      THREAD.dustyRose,
      THREAD.dustyRoseLight
    )
  );

  // Hero Rose 3: Delicate Terracotta-Rose bud bloom at (170, 286)
  segs.push(
    ...makeWovenRose(
      "rs-rose-3",
      170,
      286,
      17,
      THREAD.terracottaDeep,
      THREAD.dustyRose,
      THREAD.terracotta
    )
  );

  // 4. Two slender unopened rosebuds at the ends of the crescent
  // Top-left bud at (224, 166)
  segs.push(
    { id: "rs-bud1-p1", d: makePetalLoop(230, 166, 178, 19, 6.2), color: THREAD.terracotta, width: 4.5, kind: "petal" },
    { id: "rs-bud1-p2", d: makePetalLoop(230, 166, 166, 15, 4.5), color: THREAD.dustyRose, width: 4.0, kind: "petal" },
    { id: "rs-bud1-sep1", d: "M 234 166 Q 226 158 218 160", color: THREAD.sageDark, width: 2.8, kind: "leaf" },
    { id: "rs-bud1-sep2", d: "M 234 166 Q 226 174 218 172", color: THREAD.sageDark, width: 2.8, kind: "leaf" }
  );

  // Lower-left bud at (136, 316)
  segs.push(
    { id: "rs-bud2-p1", d: makePetalLoop(138, 318, -124, 18, 5.8), color: THREAD.dustyRose, width: 4.4, kind: "petal" },
    { id: "rs-bud2-p2", d: makePetalLoop(138, 318, -138, 14, 4.2), color: THREAD.terracotta, width: 3.8, kind: "petal" },
    { id: "rs-bud2-sep1", d: "M 139 320 Q 130 314 128 304", color: THREAD.sageDark, width: 2.6, kind: "leaf" },
    { id: "rs-bud2-sep2", d: "M 139 320 Q 144 310 138 302", color: THREAD.sageDark, width: 2.6, kind: "leaf" }
  );

  // 5. Delicate Mustard Yellow filler berries / mimosa French knots
  const accentBerries: [number, number, string][] = [
    [208, 294, THREAD.mustard],
    [214, 282, THREAD.mustardLight],
    [276, 274, THREAD.mustard],
    [284, 266, THREAD.mustardLight],
    [264, 198, THREAD.mustard],
    [256, 190, THREAD.mustardLight],
    [194, 314, THREAD.mustard],
    [244, 152, THREAD.mustardLight],
  ];
  accentBerries.forEach(([x, y, color], idx) => {
    segs.push({
      id: `rs-berry-${idx}`,
      d: makeFrenchKnotPath(x, y, 2.9),
      color,
      width: 3.6,
      kind: "knot",
    });
  });

  return {
    id: "miniature-rose",
    title: "شاخه رز مینیاتوری",
    subtitle: "رزهای عنکبوتی برجسته با شاخه هلالی و غنچه‌های مینیاتوری",
    technique: "رز عنکبوتی · ساقه‌دوزی · غنچه‌دوزی",
    palette: [
      { hex: THREAD.terracotta, name: "تراکوتا" },
      { hex: THREAD.dustyRose, name: "رز چرک" },
      { hex: THREAD.warmBrown, name: "چوب گردو" },
      { hex: THREAD.sageDark, name: "برگ زیتون" },
      { hex: THREAD.mustard, name: "خردلی" },
    ],
    segments: segs,
  };
}

/* ============================================================================
 * Curated Studio Data for Interactive CTAs (Courses & Materials)
 * ========================================================================== */

const STUDIO_COURSES = [
  {
    id: "course-foundation",
    title: "دوره جامع گلدوزی از صفر تا پیشرفته",
    format: "حضوری اصفهان · آنلاین با پشتیبانی",
    duration: "۱۲ جلسه ویدیویی و عملی",
    description:
      "شناخت کامل پارچه، نخ‌های دمسه، انتقال طرح و تسلط بر بیش از ۳۰ دوخت پایه و برجسته برای اجرای تابلوهای ظریف.",
  },
  {
    id: "course-floral-3d",
    title: "کارگاه تخصصی گل‌های برجسته و رز مینیاتوری",
    format: "آنلاین · دسترسی همیشگی",
    duration: "۸ جلسه پروژه‌محور",
    description:
      "آموزش تکنیک‌های رز عنکبوتی، کوک روکوکو، ساتن‌دوزی سایه‌روشن و ترکیب‌بندی شاخه‌های گیاهی روی کتان و لینن.",
  },
  {
    id: "course-cross-stitch",
    title: "دوره شماره‌دوزی مدرن و پترن‌خوانی",
    format: "حضوری اصفهان · آنلاین",
    duration: "۶ جلسه کاربردی",
    description:
      "اصول دقیق تمیزدوزی پشت کار، انتخاب پارچه آیدا و لینن شماره‌دوزی، و طراحی تابلوهای مدرن برای هدیه و دکوراسیون.",
  },
];

const STUDIO_MATERIALS = [
  {
    id: "kit-starter",
    title: "کیت کامل شروع گلدوزی ساراباقری",
    includes: "کارگاه چوبی درجه یک · پارچه لینن کرم · ۸ کلاف نخ دمسه · سوزن و قیچی",
    price: "۱٬۲۸۰٬۰۰۰ تومان",
  },
  {
    id: "kit-botanical",
    title: "پک نخ‌های دمسه پالت استودیو (پالت بهاری)",
    includes: "۱۲ رنگ دست‌چین‌شده خردلی، تراکوتا، مریم‌گلی، رز چرک و قهوه‌ای گرم",
    price: "۷۴۰٬۰۰۰ تومان",
  },
  {
    id: "kit-hoop-linen",
    title: "کارگاه چوب راش پیچ‌برنجی و پارچه لینن طبیعی",
    includes: "سایز ۲۰ سانتی‌متر با یراق برنجی ضدزنگ و نیم‌متر لینن بافته دست‌انتخاب",
    price: "۵۶۰٬۰۰۰ تومان",
  },
];

/* ============================================================================
 * Minimal Inline Icons (Zero external icon dependency for Next.js drop-in)
 * ========================================================================== */

function PlayIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11.16-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
    </svg>
  );
}

function PauseIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <rect x="6" y="4.5" width="4.2" height="15" rx="1.4" />
      <rect x="13.8" y="4.5" width="4.2" height="15" rx="1.4" />
    </svg>
  );
}

function ReplayIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

function CloseIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

function ArrowLeftIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M19 12H5" />
      <path d="m12 19-7-7 7-7" />
    </svg>
  );
}

function MenuIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
    </svg>
  );
}

/* ============================================================================
 * Animated Embroidery Hoop SVG Component (60fps requestAnimationFrame Engine)
 * ========================================================================== */

interface AnimatedEmbroideryHoopProps {
  pattern: EmbroideryPattern;
  isPlaying: boolean;
  speed: AnimationSpeed;
  replayNonce: number;
  onPatternFinished: () => void;
  onProgressChange?: (progress: number) => void;
}

function AnimatedEmbroideryHoop({
  pattern,
  isPlaying,
  speed,
  replayNonce,
  onPatternFinished,
  onProgressChange,
}: AnimatedEmbroideryHoopProps) {
  // Direct DOM refs for zero-jank 60fps SVG mutation
  const shadowPathRefs = useRef<(SVGPathElement | null)[]>([]);
  const mainPathRefs = useRef<(SVGPathElement | null)[]>([]);
  const sheenPathRefs = useRef<(SVGPathElement | null)[]>([]);

  const needleGroupRef = useRef<SVGGElement | null>(null);
  const needleShadowRef = useRef<SVGLineElement | null>(null);
  const threadPathRef = useRef<SVGPathElement | null>(null);
  const threadShadowRef = useRef<SVGPathElement | null>(null);
  const progressArcRef = useRef<SVGCircleElement | null>(null);

  const isPlayingRef = useRef(isPlaying);
  const speedRef = useRef(speed);
  const onFinishedRef = useRef(onPatternFinished);
  const onProgressRef = useRef(onProgressChange);

  isPlayingRef.current = isPlaying;
  speedRef.current = speed;
  onFinishedRef.current = onPatternFinished;
  onProgressRef.current = onProgressChange;

  const animRef = useRef<{
    lengths: number[];
    totalLength: number;
    segIndex: number;
    segProgress: number;
    completedLength: number;
    isHopping: boolean;
    hopElapsed: number;
    hopDuration: number;
    hopFrom: { x: number; y: number };
    hopTo: { x: number; y: number };
    finished: boolean;
    holdElapsed: number;
    lastAnchor: { x: number; y: number };
    lastFrameTime: number;
    reducedMotion: boolean;
  }>({
    lengths: [],
    totalLength: 1,
    segIndex: 0,
    segProgress: 0,
    completedLength: 0,
    isHopping: false,
    hopElapsed: 0,
    hopDuration: 0.08,
    hopFrom: { x: 230, y: 266 },
    hopTo: { x: 230, y: 266 },
    finished: false,
    holdElapsed: 0,
    lastAnchor: { x: 230, y: 266 },
    lastFrameTime: 0,
    reducedMotion: false,
  });

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const segments = pattern.segments;
    const lengths: number[] = [];
    let totalLength = 0;

    // Measure every path and initialize stroke-dasharray / stroke-dashoffset
    for (let i = 0; i < segments.length; i++) {
      const mainEl = mainPathRefs.current[i];
      const shadowEl = shadowPathRefs.current[i];
      const sheenEl = sheenPathRefs.current[i];

      const len = mainEl ? Math.max(1, mainEl.getTotalLength()) : 1;
      lengths.push(len);
      totalLength += len;

      const dashStr = `${len + 0.5}`;
      const initialOffset = prefersReduced ? "0" : `${len + 0.5}`;

      [mainEl, shadowEl, sheenEl].forEach((el) => {
        if (!el) return;
        el.style.strokeDasharray = dashStr;
        el.style.strokeDashoffset = initialOffset;
        el.style.opacity = prefersReduced ? "" : "0";
      });
    }

    const firstEl = mainPathRefs.current[0];
    const startPt = firstEl ? firstEl.getPointAtLength(0) : { x: 230, y: 266 };

    animRef.current = {
      lengths,
      totalLength: Math.max(1, totalLength),
      segIndex: prefersReduced ? segments.length : 0,
      segProgress: 0,
      completedLength: prefersReduced ? totalLength : 0,
      isHopping: false,
      hopElapsed: 0,
      hopDuration: 0.08,
      hopFrom: { x: startPt.x, y: startPt.y },
      hopTo: { x: startPt.x, y: startPt.y },
      finished: prefersReduced,
      holdElapsed: 0,
      lastAnchor: { x: startPt.x, y: startPt.y },
      lastFrameTime: performance.now(),
      reducedMotion: prefersReduced,
    };

    if (needleGroupRef.current) {
      needleGroupRef.current.style.opacity = prefersReduced ? "0" : "1";
    }
    if (threadPathRef.current) {
      threadPathRef.current.style.opacity = prefersReduced ? "0" : "0.95";
      if (segments[0]) {
        threadPathRef.current.setAttribute("stroke", segments[0].color);
      }
    }
    if (threadShadowRef.current) {
      threadShadowRef.current.style.opacity = prefersReduced ? "0" : "0.22";
    }
    if (needleShadowRef.current) {
      needleShadowRef.current.style.opacity = prefersReduced ? "0" : "0.24";
    }
    if (progressArcRef.current) {
      const circumference = 2 * Math.PI * 206;
      progressArcRef.current.style.strokeDashoffset = prefersReduced ? "0" : `${circumference}`;
    }

    if (onProgressRef.current) {
      onProgressRef.current(prefersReduced ? 1 : 0);
    }

    const setSegmentReveal = (idx: number, revealedLen: number) => {
      const len = animRef.current.lengths[idx] ?? 1;
      const clamped = Math.max(0, Math.min(len, revealedLen));
      const offset = `${Math.max(0, len - clamped)}`;
      const mainEl = mainPathRefs.current[idx];
      const shadowEl = shadowPathRefs.current[idx];
      const sheenEl = sheenPathRefs.current[idx];

      if (mainEl) {
        mainEl.style.strokeDashoffset = offset;
        mainEl.style.opacity = clamped > 0.05 ? "1" : "0";
      }
      if (shadowEl) {
        shadowEl.style.strokeDashoffset = offset;
        shadowEl.style.opacity = clamped > 0.05 ? "0.2" : "0";
      }
      if (sheenEl) {
        sheenEl.style.strokeDashoffset = offset;
        sheenEl.style.opacity = clamped > 0.05 ? "0.28" : "0";
      }
    };

    const updateNeedleAndThread = (
      x: number,
      y: number,
      tangentRad: number,
      plungePhase: number,
      hopHeight: number,
      anchorX: number,
      anchorY: number,
      threadColor: string,
      opacity: number
    ) => {
      // Natural artisanal needle holding angle (pointing down-left toward the fabric, tilted softly with stitch direction)
      const baseTiltDeg = -46 + Math.sin(tangentRad) * 14;
      const tiltRad = (baseTiltDeg * Math.PI) / 180;

      // Plunge rhythm: tip dips subtly into cloth on negative half-cycle, pulls out cleanly on positive half-cycle
      const liftAlongShaft = Math.max(0, plungePhase) * 9.5 + hopHeight;
      const dipAlongShaft = Math.min(0, plungePhase) * 2.2;
      const axialOffset = liftAlongShaft + dipAlongShaft;

      // Needle shaft extends UP-RIGHT from tip along (cos(tiltRad), sin(tiltRad))
      const dirX = Math.cos(tiltRad);
      const dirY = Math.sin(tiltRad);

      const tipX = x + dirX * axialOffset;
      const tipY = y + dirY * axialOffset;

      const needleLength = 60;
      const eyeDistFromTip = 51;
      const eyeX = tipX + dirX * eyeDistFromTip;
      const eyeY = tipY + dirY * eyeDistFromTip;

      if (needleGroupRef.current) {
        needleGroupRef.current.setAttribute(
          "transform",
          `translate(${round(tipX)}, ${round(tipY)}) rotate(${round(baseTiltDeg)})`
        );
        needleGroupRef.current.style.opacity = `${opacity}`;
      }

      // Dynamic cast shadow on fabric directly below needle shaft
      if (needleShadowRef.current) {
        const shadowLift = Math.max(0, axialOffset) * 0.55;
        const sTipX = x + 3 + shadowLift * 0.65;
        const sTipY = y + 4 + shadowLift * 0.85;
        const sEndX = sTipX + dirX * (needleLength * 0.85);
        const sEndY = sTipY + dirY * (needleLength * 0.85) + 5;
        needleShadowRef.current.setAttribute("x1", `${round(sTipX)}`);
        needleShadowRef.current.setAttribute("y1", `${round(sTipY)}`);
        needleShadowRef.current.setAttribute("x2", `${round(sEndX)}`);
        needleShadowRef.current.setAttribute("y2", `${round(sEndY)}`);
        needleShadowRef.current.style.opacity = `${opacity * Math.max(0.08, 0.24 - shadowLift * 0.012)}`;
      }

      // Dynamic curved trailing thread (quadratic Bezier from needle eye to last stitched anchor)
      const midX = (eyeX + anchorX) / 2;
      const midY = (eyeY + anchorY) / 2;
      const dx = eyeX - anchorX;
      const dy = eyeY - anchorY;
      const dist = Math.hypot(dx, dy);

      // Soft catenary drape + subtle side sway that tightens when needle pulls up
      const slack = Math.max(0.35, 1 - Math.max(0, plungePhase) * 0.48);
      const drapeY = (18 + Math.min(28, dist * 0.25)) * slack;
      const swayX = Math.cos(plungePhase * 1.4) * 7 * slack + (dx > 0 ? 8 : -8);

      const ctrlX = midX + swayX;
      const ctrlY = midY + drapeY;

      const threadD = `M ${round(anchorX)} ${round(anchorY)} Q ${round(ctrlX)} ${round(ctrlY)} ${round(eyeX)} ${round(eyeY)}`;

      if (threadPathRef.current) {
        threadPathRef.current.setAttribute("d", threadD);
        threadPathRef.current.setAttribute("stroke", threadColor);
        threadPathRef.current.style.opacity = `${opacity * 0.96}`;
      }

      if (threadShadowRef.current) {
        const shadowD = `M ${round(anchorX)} ${round(anchorY)} Q ${round(ctrlX + 3)} ${round(ctrlY + 6)} ${round(eyeX + 4)} ${round(eyeY + 7)}`;
        threadShadowRef.current.setAttribute("d", shadowD);
        threadShadowRef.current.style.opacity = `${opacity * 0.2}`;
      }
    };

    let rafId = 0;
    let progressTick = 0;

    const tick = (now: number) => {
      const state = animRef.current;
      const dt = Math.min(0.05, Math.max(0.001, (now - state.lastFrameTime) / 1000));
      state.lastFrameTime = now;

      if (isPlayingRef.current) {
        if (state.finished) {
          // Hold completed embroidery cleanly on screen before auto-advancing
          state.holdElapsed += dt;
          const holdTarget = speedRef.current === "fast" ? 3.2 : 5.4;

          // Gracefully lift and fade needle during the first 0.45s of hold
          if (state.holdElapsed <= 0.5 && !state.reducedMotion) {
            const fadeT = state.holdElapsed / 0.5;
            const eased = 1 - Math.pow(1 - fadeT, 2);
            const lastSeg = segments[segments.length - 1];
            updateNeedleAndThread(
              state.lastAnchor.x,
              state.lastAnchor.y,
              0,
              1,
              eased * 26,
              state.lastAnchor.x,
              state.lastAnchor.y,
              lastSeg?.color ?? THREAD.sageDark,
              Math.max(0, 1 - eased)
            );
          } else if (needleGroupRef.current && needleGroupRef.current.style.opacity !== "0") {
            needleGroupRef.current.style.opacity = "0";
            if (threadPathRef.current) threadPathRef.current.style.opacity = "0";
            if (threadShadowRef.current) threadShadowRef.current.style.opacity = "0";
            if (needleShadowRef.current) needleShadowRef.current.style.opacity = "0";
          }

          if (state.holdElapsed >= holdTarget) {
            onFinishedRef.current();
            return;
          }
        } else if (state.isHopping) {
          // Crisp needle lift-and-hop to the start of the next stitch segment
          state.hopElapsed += dt * (speedRef.current === "fast" ? 1.85 : 1);
          const t = Math.min(1, state.hopElapsed / state.hopDuration);
          const easeT = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

          const curX = state.hopFrom.x + (state.hopTo.x - state.hopFrom.x) * easeT;
          const curY = state.hopFrom.y + (state.hopTo.y - state.hopFrom.y) * easeT;
          const hopArc = Math.sin(t * Math.PI) * 16;

          const nextSeg = segments[state.segIndex];
          updateNeedleAndThread(
            curX,
            curY,
            Math.atan2(state.hopTo.y - state.hopFrom.y, state.hopTo.x - state.hopFrom.x),
            0.7,
            hopArc,
            state.hopFrom.x,
            state.hopFrom.y,
            nextSeg?.color ?? THREAD.sageDark,
            1
          );

          if (t >= 1) {
            state.isHopping = false;
            state.lastAnchor = { ...state.hopTo };
          }
        } else {
          // Active hand-stitching along the current SVG path
          const seg = segments[state.segIndex];
          const pathEl = mainPathRefs.current[state.segIndex];
          const segLen = state.lengths[state.segIndex] ?? 1;

          if (!seg || !pathEl) {
            state.finished = true;
          } else {
            // Base stitching speed tuned per stitch type for organic rhythm
            const basePxPerSec = speedRef.current === "fast" ? 420 : 210;
            const kindFactor =
              seg.kind === "knot" ? 0.72 : seg.kind === "petal" ? 1.15 : seg.kind === "stem" ? 1.05 : 1.0;

            // Subtle rhythmic acceleration/deceleration matching hand stitch plunge cadence
            const stitchStep = seg.kind === "knot" ? 5.5 : 11.5;
            const pulseCycle = (state.segProgress / stitchStep) * Math.PI * 2;
            const rhythmicPace = 0.78 + 0.34 * Math.abs(Math.cos(pulseCycle * 0.5));

            const advance = basePxPerSec * kindFactor * rhythmicPace * dt;
            state.segProgress += advance;

            if (state.segProgress >= segLen) {
              setSegmentReveal(state.segIndex, segLen);
              state.completedLength += segLen;

              const endPt = pathEl.getPointAtLength(segLen);
              state.lastAnchor = { x: endPt.x, y: endPt.y };
              state.segIndex += 1;
              state.segProgress = 0;

              if (state.segIndex >= segments.length) {
                state.finished = true;
                state.holdElapsed = 0;
                if (onProgressRef.current) onProgressRef.current(1);
                if (progressArcRef.current) {
                  progressArcRef.current.style.strokeDashoffset = "0";
                }
              } else {
                const nextEl = mainPathRefs.current[state.segIndex];
                const nextStart = nextEl ? nextEl.getPointAtLength(0) : endPt;
                const hopDist = Math.hypot(nextStart.x - endPt.x, nextStart.y - endPt.y);

                if (hopDist > 12) {
                  state.isHopping = true;
                  state.hopElapsed = 0;
                  state.hopDuration = Math.min(0.11, Math.max(0.045, hopDist / 1350));
                  state.hopFrom = { x: endPt.x, y: endPt.y };
                  state.hopTo = { x: nextStart.x, y: nextStart.y };
                } else {
                  state.lastAnchor = { x: nextStart.x, y: nextStart.y };
                }
              }
            } else {
              setSegmentReveal(state.segIndex, state.segProgress);

              const curPt = pathEl.getPointAtLength(state.segProgress);
              const prevPt = pathEl.getPointAtLength(Math.max(0, state.segProgress - 2));
              const nextPt = pathEl.getPointAtLength(Math.min(segLen, state.segProgress + 2));
              const tangentRad = Math.atan2(nextPt.y - prevPt.y, nextPt.x - prevPt.x);

              // Anchor the trailing thread at the previous stitch entry point a few px behind
              const anchorDist = Math.max(0, Math.floor(state.segProgress / stitchStep) * stitchStep);
              const anchorPt = pathEl.getPointAtLength(anchorDist);

              const plunge = Math.sin(pulseCycle);

              updateNeedleAndThread(
                curPt.x,
                curPt.y,
                tangentRad,
                plunge,
                0,
                anchorPt.x,
                anchorPt.y,
                seg.color,
                1
              );

              // Subtle outer progress indicator update
              const overall = Math.min(1, (state.completedLength + state.segProgress) / state.totalLength);
              if (progressArcRef.current) {
                const circumference = 2 * Math.PI * 206;
                progressArcRef.current.style.strokeDashoffset = `${round(circumference * (1 - overall))}`;
              }

              progressTick += 1;
              if (progressTick % 8 === 0 && onProgressRef.current) {
                onProgressRef.current(overall);
              }
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [pattern, replayNonce]);

  const progressCircumference = 2 * Math.PI * 206;

  return (
    <div className="relative mx-auto w-full max-w-[430px] select-none">
      {/* Subtle warm radial glow behind the hoop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-6 rounded-full bg-[radial-gradient(circle,rgba(212,160,55,0.12)_0%,rgba(200,159,116,0.08)_46%,transparent_72%)]"
      />

      <svg
        viewBox="0 0 460 500"
        className="relative z-10 h-auto w-full overflow-visible drop-shadow-[0_24px_38px_rgba(68,45,34,0.14)]"
        role="img"
        aria-label={`کارگاه گلدوزی با طرح ${pattern.title}`}
      >
        <defs>
          {/* Woven cream cotton-linen fabric pattern */}
          <pattern
            id="sb-linen-weave"
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
          >
            <rect width="8" height="8" fill="#FAF6EE" />
            <path
              d="M 0 2 H 8 M 0 6 H 8"
              stroke="#ECE3D3"
              strokeWidth="0.7"
              opacity="0.78"
            />
            <path
              d="M 2 0 V 8 M 6 0 V 8"
              stroke="#EAE0CF"
              strokeWidth="0.65"
              opacity="0.65"
            />
            <rect x="1.5" y="1.5" width="1.2" height="1.2" fill="#E3D7C3" opacity="0.45" />
            <rect x="5.5" y="5.5" width="1.2" height="1.2" fill="#E6DAC7" opacity="0.4" />
          </pattern>

          {/* Subtle organic fabric tonal warmth & inner rim shadow */}
          <radialGradient id="sb-fabric-shade" cx="46%" cy="42%" r="54%">
            <stop offset="0%" stopColor="#FFFDF8" stopOpacity="0.45" />
            <stop offset="76%" stopColor="#F4ECE0" stopOpacity="0.06" />
            <stop offset="93%" stopColor="#8E6C4D" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#5C4033" stopOpacity="0.34" />
          </radialGradient>

          {/* Outer wooden ring gradient */}
          <linearGradient id="sb-wood-outer" x1="15%" y1="10%" x2="85%" y2="90%">
            <stop offset="0%" stopColor="#D7B289" />
            <stop offset="28%" stopColor="#C89F74" />
            <stop offset="56%" stopColor="#B88C60" />
            <stop offset="82%" stopColor="#A67C52" />
            <stop offset="100%" stopColor="#946B43" />
          </linearGradient>

          {/* Inner wooden ring bevel gradient */}
          <linearGradient id="sb-wood-inner" x1="82%" y1="88%" x2="18%" y2="12%">
            <stop offset="0%" stopColor="#CDA57A" />
            <stop offset="45%" stopColor="#B2875B" />
            <stop offset="78%" stopColor="#9A7047" />
            <stop offset="100%" stopColor="#875E38" />
          </linearGradient>

          {/* Brass hardware metallic gradient */}
          <linearGradient id="sb-brass-v" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F3DC9B" />
            <stop offset="28%" stopColor="#D5AA5B" />
            <stop offset="62%" stopColor="#AA7D34" />
            <stop offset="85%" stopColor="#E1BC72" />
            <stop offset="100%" stopColor="#7C5820" />
          </linearGradient>

          <linearGradient id="sb-brass-h" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#9D732E" />
            <stop offset="30%" stopColor="#E8C97E" />
            <stop offset="55%" stopColor="#C49647" />
            <stop offset="82%" stopColor="#F1D996" />
            <stop offset="100%" stopColor="#7A561D" />
          </linearGradient>

          {/* Steel embroidery needle metallic gradient */}
          <linearGradient id="sb-steel" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="32%" stopColor="#CBD5E1" />
            <stop offset="68%" stopColor="#64748B" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>

          {/* Clip embroidery cleanly inside the stretched cotton fabric */}
          <clipPath id="sb-fabric-clip">
            <circle cx="230" cy="266" r="169" />
          </clipPath>
        </defs>

        {/* Subtle circular stitch progress halo outside wooden hoop */}
        <circle
          cx="230"
          cy="266"
          r="206"
          fill="none"
          stroke="#5F6F52"
          strokeOpacity="0.1"
          strokeWidth="1.25"
        />
        <circle
          ref={progressArcRef}
          cx="230"
          cy="266"
          r="206"
          fill="none"
          stroke="#5F6F52"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray={progressCircumference}
          strokeDashoffset={progressCircumference}
          transform="rotate(-90 230 266)"
        />

        {/* ================================================================
            Brass Tension Screw & Wooden Lug Hardware (Top of Hoop)
           ================================================================ */}
        <g aria-hidden="true">
          {/* Split wooden lugs extending from outer ring */}
          <path
            d="M 213 74 L 215 41 Q 215 36 220 36 L 225 36 L 225 71 Z"
            fill="url(#sb-wood-outer)"
            stroke="#8B633D"
            strokeWidth="1"
          />
          <path
            d="M 247 74 L 245 41 Q 245 36 240 36 L 235 36 L 235 71 Z"
            fill="url(#sb-wood-outer)"
            stroke="#8B633D"
            strokeWidth="1"
          />

          {/* Brass side clamping plates */}
          <rect
            x="210"
            y="38"
            width="5.5"
            height="28"
            rx="2"
            fill="url(#sb-brass-h)"
            stroke="#7A561D"
            strokeWidth="0.7"
          />
          <rect
            x="244.5"
            y="38"
            width="5.5"
            height="28"
            rx="2"
            fill="url(#sb-brass-h)"
            stroke="#7A561D"
            strokeWidth="0.7"
          />

          {/* Horizontal threaded brass rod */}
          <rect
            x="190"
            y="47"
            width="80"
            height="8.5"
            rx="2.5"
            fill="url(#sb-brass-v)"
            stroke="#75521C"
            strokeWidth="0.7"
          />
          {/* Fine screw thread grooves */}
          {Array.from({ length: 14 }).map((_, i) => {
            const x = 196 + i * 4.7;
            if (x > 209 && x < 251) return null;
            return (
              <line
                key={i}
                x1={x}
                y1="47.5"
                x2={x - 1.4}
                y2="55"
                stroke="#6E4D19"
                strokeWidth="0.85"
                opacity="0.7"
              />
            );
          })}

          {/* Left fixed rounded brass bolt cap */}
          <rect
            x="185"
            y="45.2"
            width="9"
            height="12"
            rx="3.5"
            fill="url(#sb-brass-v)"
            stroke="#75521C"
            strokeWidth="0.8"
          />

          {/* Right knurled brass tension thumb-nut */}
          <rect
            x="261"
            y="42.5"
            width="13.5"
            height="17.5"
            rx="3.2"
            fill="url(#sb-brass-v)"
            stroke="#75521C"
            strokeWidth="0.85"
          />
          <line x1="264.5" y1="43.5" x2="264.5" y2="59" stroke="#75521C" strokeWidth="0.7" opacity="0.65" />
          <line x1="267.8" y1="43.5" x2="267.8" y2="59" stroke="#FFF4D1" strokeWidth="0.8" opacity="0.65" />
          <line x1="271" y1="43.5" x2="271" y2="59" stroke="#75521C" strokeWidth="0.7" opacity="0.65" />

          {/* Tiny center split shadow between lugs */}
          <rect x="225.2" y="38" width="9.6" height="31" fill="#442D22" opacity="0.16" rx="1" />
        </g>

        {/* ================================================================
            Double-Layered Wooden Embroidery Hoop Ring
           ================================================================ */}
        <g aria-hidden="true">
          {/* Outer wooden ring */}
          <circle
            cx="230"
            cy="266"
            r="190"
            fill="none"
            stroke="url(#sb-wood-outer)"
            strokeWidth="16"
          />
          {/* Outer rim dark bevel edge */}
          <circle
            cx="230"
            cy="266"
            r="198"
            fill="none"
            stroke="#7D5836"
            strokeWidth="1.2"
            opacity="0.65"
          />
          {/* Subtle wood-grain concentric arcs on outer ring */}
          <path
            d="M 80 144 A 192 192 0 0 1 356 122"
            fill="none"
            stroke="#E7CBA8"
            strokeWidth="1.4"
            opacity="0.45"
          />
          <path
            d="M 54 338 A 188 188 0 0 0 382 378"
            fill="none"
            stroke="#7E5734"
            strokeWidth="1.1"
            opacity="0.32"
          />
          <path
            d="M 96 400 A 190 190 0 0 1 62 180"
            fill="none"
            stroke="#8B633E"
            strokeWidth="0.9"
            opacity="0.28"
          />

          {/* Hairline seam between outer and inner wooden rings */}
          <circle
            cx="230"
            cy="266"
            r="182"
            fill="none"
            stroke="#5C4033"
            strokeWidth="1.6"
            opacity="0.58"
          />

          {/* Inner wooden ring */}
          <circle
            cx="230"
            cy="266"
            r="175.5"
            fill="none"
            stroke="url(#sb-wood-inner)"
            strokeWidth="11.5"
          />
          {/* Warm highlight bevel along inner ring ridge */}
          <circle
            cx="230"
            cy="266"
            r="178.8"
            fill="none"
            stroke="#E9CEAC"
            strokeWidth="1"
            opacity="0.42"
          />
          {/* Innermost rim edge pressing against the fabric */}
          <circle
            cx="230"
            cy="266"
            r="169.8"
            fill="none"
            stroke="#6C4A2E"
            strokeWidth="1.4"
            opacity="0.52"
          />
        </g>

        {/* ================================================================
            Stretched Cream Cotton-Linen Fabric Canvas
           ================================================================ */}
        <circle cx="230" cy="266" r="169" fill="url(#sb-linen-weave)" />
        <circle cx="230" cy="266" r="169" fill="url(#sb-fabric-shade)" />

        {/* Subtle woven fabric contour ring */}
        <circle
          cx="230"
          cy="266"
          r="164"
          fill="none"
          stroke="#C89F74"
          strokeWidth="0.6"
          strokeDasharray="2 5"
          opacity="0.28"
        />

        {/* ================================================================
            Layered Real-Time Embroidered Botanical Motif
           ================================================================ */}
        <g clipPath="url(#sb-fabric-clip)">
          {pattern.segments.map((seg, idx) => (
            <g key={`${pattern.id}-${seg.id}`}>
              {/* 1. Raised thread drop shadow onto the linen */}
              <path
                ref={(el) => {
                  shadowPathRefs.current[idx] = el;
                }}
                d={seg.d}
                fill="none"
                stroke="#3A281E"
                strokeWidth={seg.width + 0.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                transform="translate(1.1, 1.5)"
                style={{ opacity: 0 }}
              />
              {/* 2. Primary plump DMC embroidery floss stroke */}
              <path
                ref={(el) => {
                  mainPathRefs.current[idx] = el;
                }}
                d={seg.d}
                fill="none"
                stroke={seg.color}
                strokeWidth={seg.width}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ opacity: 0 }}
              />
              {/* 3. Subtle silk-cotton floss specular highlight */}
              <path
                ref={(el) => {
                  sheenPathRefs.current[idx] = el;
                }}
                d={seg.d}
                fill="none"
                stroke={THREAD.creamHighlight}
                strokeWidth={Math.max(0.85, seg.width * 0.3)}
                strokeLinecap="round"
                strokeLinejoin="round"
                transform="translate(-0.45, -0.55)"
                style={{ opacity: 0 }}
              />
            </g>
          ))}
        </g>

        {/* ================================================================
            Dynamic Trailing Embroidery Thread + Angled Metallic Needle
           ================================================================ */}
        <g aria-hidden="true" className="pointer-events-none">
          {/* Soft shadow cast by the floating thread onto fabric */}
          <path
            ref={threadShadowRef}
            d="M 230 266 Q 230 266 230 266"
            fill="none"
            stroke="#3B291E"
            strokeWidth="2.4"
            strokeLinecap="round"
            style={{ opacity: 0 }}
          />
          {/* Live trailing embroidery floss matching current stitch segment color */}
          <path
            ref={threadPathRef}
            d="M 230 266 Q 230 266 230 266"
            fill="none"
            stroke={pattern.segments[0]?.color ?? THREAD.sageDark}
            strokeWidth="2.2"
            strokeLinecap="round"
            style={{ opacity: 0 }}
          />

          {/* Cast shadow of the metallic needle */}
          <line
            ref={needleShadowRef}
            x1="230"
            y1="266"
            x2="270"
            y2="230"
            stroke="#3B291E"
            strokeWidth="2.8"
            strokeLinecap="round"
            style={{ opacity: 0 }}
          />

          {/* Realistic angled steel embroidery needle with eye & specular gleam */}
          <g ref={needleGroupRef} style={{ opacity: 0 }}>
            {/* Tapered metallic needle body from sharp tip (0,0) to eye end (60,0) */}
            <path
              d="M 0 0 L 14 -1.45 L 55 -2.2 Q 61 -2.1 61 0 Q 61 2.1 55 2.2 L 14 1.45 Z"
              fill="url(#sb-steel)"
              stroke="#475569"
              strokeWidth="0.4"
            />
            {/* Crisp specular highlight along top edge of needle shaft */}
            <line
              x1="6"
              y1="-0.75"
              x2="45"
              y2="-1.15"
              stroke="#FFFFFF"
              strokeWidth="0.85"
              strokeLinecap="round"
              opacity="0.9"
            />
            {/* Pierced elongated needle eye */}
            <ellipse
              cx="51.5"
              cy="0"
              rx="4.2"
              ry="0.85"
              fill="#FAF6EE"
              stroke="#475569"
              strokeWidth="0.5"
            />
          </g>
        </g>
      </svg>
    </div>
  );
}


export default function EmbroideryHoop() {
  const patterns = useMemo<EmbroideryPattern[]>(
    () => [buildWildflowersPattern(), buildSunflowerPattern(), buildMiniatureRosePattern()],
    []
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying] = useState(true);
  const [speed] = useState<AnimationSpeed>("normal");
  const [replayNonce, setReplayNonce] = useState(0);
  const [stitchProgress, setStitchProgress] = useState(0);

  const activePattern = patterns[activeIndex];

  const handlePatternFinished = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % patterns.length);
    setStitchProgress(0);
    setReplayNonce((n) => n + 1);
  }, [patterns.length]);

  return (
    <div className="relative mx-auto w-full max-w-[140px] select-none" dir="rtl">
      <AnimatedEmbroideryHoop
        pattern={activePattern}
        isPlaying={isPlaying}
        speed={speed}
        replayNonce={replayNonce}
        onPatternFinished={handlePatternFinished}
        onProgressChange={setStitchProgress}
      />
    </div>
  );
}
