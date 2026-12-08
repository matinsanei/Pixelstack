// src/features/installation/color-tokenizer.plugin.ts
import type { Plugin } from 'postcss';

/* ------------------------------------------------------------------ */
/*  Complete Tailwind Default Color Palette → CSS variable mapping    */
/* ------------------------------------------------------------------ */
const HEX_TO_VAR: Record<string, string> = {
  // Slate
  '#0f172a': 'var(--art-slate-900)',
  '#1e293b': 'var(--art-slate-800)',
  '#334155': 'var(--art-slate-700)',
  '#475569': 'var(--art-slate-600)',
  '#64748b': 'var(--art-slate-500)',
  '#94a3b8': 'var(--art-slate-400)',
  '#cbd5e1': 'var(--art-slate-300)',
  '#e2e8f0': 'var(--art-slate-200)',
  '#f1f5f9': 'var(--art-slate-100)',
  '#f8fafc': 'var(--art-slate-50)',
  // Gray
  '#111827': 'var(--art-gray-900)',
  '#1f2937': 'var(--art-gray-800)',
  '#374151': 'var(--art-gray-700)',
  '#4b5563': 'var(--art-gray-600)',
  '#6b7280': 'var(--art-gray-500)',
  '#9ca3af': 'var(--art-gray-400)',
  '#d1d5db': 'var(--art-gray-300)',
  '#e5e7eb': 'var(--art-gray-200)',
  '#f3f4f6': 'var(--art-gray-100)',
  '#f9fafb': 'var(--art-gray-50)',
  // Zinc
  '#18181b': 'var(--art-zinc-900)',
  '#27272a': 'var(--art-zinc-800)',
  '#3f3f46': 'var(--art-zinc-700)',
  '#52525b': 'var(--art-zinc-600)',
  '#71717a': 'var(--art-zinc-500)',
  '#a1a1aa': 'var(--art-zinc-400)',
  '#d4d4d8': 'var(--art-zinc-300)',
  '#e4e4e7': 'var(--art-zinc-200)',
  '#f4f4f5': 'var(--art-zinc-100)',
  '#fafafa': 'var(--art-zinc-50)',
  // Neutral
  '#171717': 'var(--art-neutral-900)',
  '#262626': 'var(--art-neutral-800)',
  '#404040': 'var(--art-neutral-700)',
  '#525252': 'var(--art-neutral-600)',
  '#737373': 'var(--art-neutral-500)',
  '#a3a3a3': 'var(--art-neutral-400)',
  '#d4d4d4': 'var(--art-neutral-300)',
  '#e5e5e5': 'var(--art-neutral-200)',
  '#f5f5f5': 'var(--art-neutral-100)',
  '#f0f0f0': 'var(--art-neutral-50)',  
  // Stone
  '#1c1917': 'var(--art-stone-900)',
  '#292524': 'var(--art-stone-800)',
  '#44403c': 'var(--art-stone-700)',
  '#57534e': 'var(--art-stone-600)',
  '#78716c': 'var(--art-stone-500)',
  '#a8a29e': 'var(--art-stone-400)',
  '#d6d3d1': 'var(--art-stone-300)',
  '#e7e5e4': 'var(--art-stone-200)',
  '#f5f5f4': 'var(--art-stone-100)',
  '#fafaf9': 'var(--art-stone-50)',
  // Red
  '#7f1d1d': 'var(--art-red-900)',
  '#991b1b': 'var(--art-red-800)',
  '#b91c1c': 'var(--art-red-700)',
  '#dc2626': 'var(--art-red-600)',
  '#ef4444': 'var(--art-red-500)',
  '#f87171': 'var(--art-red-400)',
  '#fca5a5': 'var(--art-red-300)',
  '#fecaca': 'var(--art-red-200)',
  '#fee2e2': 'var(--art-red-100)',
  '#fef2f2': 'var(--art-red-50)',
  // Orange
  '#7c2d12': 'var(--art-orange-900)',
  '#9a3412': 'var(--art-orange-800)',
  '#c2410c': 'var(--art-orange-700)',
  '#ea580c': 'var(--art-orange-600)',
  '#f97316': 'var(--art-orange-500)',
  '#fb923c': 'var(--art-orange-400)',
  '#fdba74': 'var(--art-orange-300)',
  '#fed7aa': 'var(--art-orange-200)',
  '#ffedd5': 'var(--art-orange-100)',
  '#fff7ed': 'var(--art-orange-50)',
  // Amber
  '#78350f': 'var(--art-amber-900)',
  '#92400e': 'var(--art-amber-800)',
  '#b45309': 'var(--art-amber-700)',
  '#d97706': 'var(--art-amber-600)',
  '#f59e0b': 'var(--art-amber-500)',
  '#fbbf24': 'var(--art-amber-400)',
  '#fcd34d': 'var(--art-amber-300)',
  '#fde68a': 'var(--art-amber-200)',
  '#fef3c7': 'var(--art-amber-100)',
  '#fffbeb': 'var(--art-amber-50)',
  // Yellow
  '#713f12': 'var(--art-yellow-900)',
  '#854d0e': 'var(--art-yellow-800)',
  '#a16207': 'var(--art-yellow-700)',
  '#ca8a04': 'var(--art-yellow-600)',
  '#eab308': 'var(--art-yellow-500)',
  '#facc15': 'var(--art-yellow-400)',
  '#fde047': 'var(--art-yellow-300)',
  '#fef08a': 'var(--art-yellow-200)',
  '#fef9c3': 'var(--art-yellow-100)',
  '#fefce8': 'var(--art-yellow-50)',
  // Lime
  '#365314': 'var(--art-lime-900)',
  '#3f6212': 'var(--art-lime-800)',
  '#4d7c0f': 'var(--art-lime-700)',
  '#65a30d': 'var(--art-lime-600)',
  '#84cc16': 'var(--art-lime-500)',
  '#a3e635': 'var(--art-lime-400)',
  '#bef264': 'var(--art-lime-300)',
  '#d9f99d': 'var(--art-lime-200)',
  '#ecfccb': 'var(--art-lime-100)',
  '#f7fee7': 'var(--art-lime-50)',
  // Green
  '#14532d': 'var(--art-green-900)',
  '#166534': 'var(--art-green-800)',
  '#15803d': 'var(--art-green-700)',
  '#16a34a': 'var(--art-green-600)',
  '#22c55e': 'var(--art-green-500)',
  '#4ade80': 'var(--art-green-400)',
  '#86efac': 'var(--art-green-300)',
  '#bbf7d0': 'var(--art-green-200)',
  '#dcfce7': 'var(--art-green-100)',
  '#f0fdf4': 'var(--art-green-50)',
  // Emerald
  '#064e3b': 'var(--art-emerald-900)',
  '#065f46': 'var(--art-emerald-800)',
  '#047857': 'var(--art-emerald-700)',
  '#059669': 'var(--art-emerald-600)',
  '#10b981': 'var(--art-emerald-500)',
  '#34d399': 'var(--art-emerald-400)',
  '#6ee7b7': 'var(--art-emerald-300)',
  '#a7f3d0': 'var(--art-emerald-200)',
  '#d1fae5': 'var(--art-emerald-100)',
  '#ecfdf5': 'var(--art-emerald-50)',
  // Teal
  '#134e4a': 'var(--art-teal-900)',
  '#115e59': 'var(--art-teal-800)',
  '#0f766e': 'var(--art-teal-700)',
  '#0d9488': 'var(--art-teal-600)',
  '#14b8a6': 'var(--art-teal-500)',
  '#2dd4bf': 'var(--art-teal-400)',
  '#5eead4': 'var(--art-teal-300)',
  '#99f6e4': 'var(--art-teal-200)',
  '#ccfbf1': 'var(--art-teal-100)',
  '#f0fdfa': 'var(--art-teal-50)',
  // Cyan
  '#164e63': 'var(--art-cyan-900)',
  '#155e75': 'var(--art-cyan-800)',
  '#0e7490': 'var(--art-cyan-700)',
  '#0891b2': 'var(--art-cyan-600)',
  '#06b6d4': 'var(--art-cyan-500)',
  '#22d3ee': 'var(--art-cyan-400)',
  '#67e8f9': 'var(--art-cyan-300)',
  '#a5f3fc': 'var(--art-cyan-200)',
  '#cffafe': 'var(--art-cyan-100)',
  '#ecfeff': 'var(--art-cyan-50)',
  // Sky
  '#0c4a6e': 'var(--art-sky-900)',
  '#075985': 'var(--art-sky-800)',
  '#0369a1': 'var(--art-sky-700)',
  '#0284c7': 'var(--art-sky-600)',
  '#0ea5e9': 'var(--art-sky-500)',
  '#38bdf8': 'var(--art-sky-400)',
  '#7dd3fc': 'var(--art-sky-300)',
  '#bae6fd': 'var(--art-sky-200)',
  '#e0f2fe': 'var(--art-sky-100)',
  '#f0f9ff': 'var(--art-sky-50)',
  // Blue
  '#1e3a8a': 'var(--art-blue-900)',
  '#1e40af': 'var(--art-blue-800)',
  '#1d4ed8': 'var(--art-blue-700)',
  '#2563eb': 'var(--art-blue-600)',
  '#3b82f6': 'var(--art-blue-500)',
  '#60a5fa': 'var(--art-blue-400)',
  '#93c5fd': 'var(--art-blue-300)',
  '#bfdbfe': 'var(--art-blue-200)',
  '#dbeafe': 'var(--art-blue-100)',
  '#eff6ff': 'var(--art-blue-50)',
  // Indigo
  '#312e81': 'var(--art-indigo-900)',
  '#3730a3': 'var(--art-indigo-800)',
  '#4338ca': 'var(--art-indigo-700)',
  '#4f46e5': 'var(--art-indigo-600)',
  '#6366f1': 'var(--art-indigo-500)',
  '#818cf8': 'var(--art-indigo-400)',
  '#a5b4fc': 'var(--art-indigo-300)',
  '#c7d2fe': 'var(--art-indigo-200)',
  '#e0e7ff': 'var(--art-indigo-100)',
  '#eef2ff': 'var(--art-indigo-50)',
  // Violet
  '#4c1d95': 'var(--art-violet-900)',
  '#5b21b6': 'var(--art-violet-800)',
  '#6d28d9': 'var(--art-violet-700)',
  '#7c3aed': 'var(--art-violet-600)',
  '#8b5cf6': 'var(--art-violet-500)',
  '#a78bfa': 'var(--art-violet-400)',
  '#c4b5fd': 'var(--art-violet-300)',
  '#ddd6fe': 'var(--art-violet-200)',
  '#ede9fe': 'var(--art-violet-100)',
  '#f5f3ff': 'var(--art-violet-50)',
  // Purple
  '#581c87': 'var(--art-purple-900)',
  '#6b21a8': 'var(--art-purple-800)',
  '#7e22ce': 'var(--art-purple-700)',
  '#9333ea': 'var(--art-purple-600)',
  '#a855f7': 'var(--art-purple-500)',
  '#c084fc': 'var(--art-purple-400)',
  '#d8b4fe': 'var(--art-purple-300)',
  '#e9d5ff': 'var(--art-purple-200)',
  '#f3e8ff': 'var(--art-purple-100)',
  '#faf5ff': 'var(--art-purple-50)',
  // Fuchsia
  '#701a75': 'var(--art-fuchsia-900)',
  '#86198f': 'var(--art-fuchsia-800)',
  '#a21caf': 'var(--art-fuchsia-700)',
  '#c026d3': 'var(--art-fuchsia-600)',
  '#d946ef': 'var(--art-fuchsia-500)',
  '#e879f9': 'var(--art-fuchsia-400)',
  '#f0abfc': 'var(--art-fuchsia-300)',
  '#f5d0fe': 'var(--art-fuchsia-200)',
  '#fae8ff': 'var(--art-fuchsia-100)',
  '#fdf4ff': 'var(--art-fuchsia-50)',
  // Pink
  '#831843': 'var(--art-pink-900)',
  '#9d174d': 'var(--art-pink-800)',
  '#be185d': 'var(--art-pink-700)',
  '#db2777': 'var(--art-pink-600)',
  '#ec4899': 'var(--art-pink-500)',
  '#f472b6': 'var(--art-pink-400)',
  '#f9a8d4': 'var(--art-pink-300)',
  '#fbcfe8': 'var(--art-pink-200)',
  '#fce7f3': 'var(--art-pink-100)',
  '#fdf2f8': 'var(--art-pink-50)',
  // Rose
  '#881337': 'var(--art-rose-900)',
  '#9f1239': 'var(--art-rose-800)',
  '#be123c': 'var(--art-rose-700)',
  '#e11d48': 'var(--art-rose-600)',
  '#f43f5e': 'var(--art-rose-500)',
  '#fb7185': 'var(--art-rose-400)',
  '#fda4af': 'var(--art-rose-300)',
  '#fecdd3': 'var(--art-rose-200)',
  '#ffe4e6': 'var(--art-rose-100)',
  '#fff1f2': 'var(--art-rose-50)',
  // White / Black
  '#ffffff': 'var(--art-white)',
  '#000000': 'var(--art-black)',
};

/**
 * Convert an RGB triple to its 6‑digit hexadecimal representation.
 */
function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
}

/**
 * Expand a 3‑digit hex colour (e.g. #abc) to its 6‑digit equivalent (#aabbcc).
 */
function expandShortHex(hex: string): string {
  if (hex.length === 4) { // #rgb
    return '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
  }
  return hex;
}

/* ------------------------------------------------------------------ */
/*  PostCSS Plugin – replaces all solid colours with --art- variables  */
/* ------------------------------------------------------------------ */
export const artemisColorTokenizer = (): Plugin => {
  return {
    postcssPlugin: 'postcss-artemis-color-tokenizer',

    Declaration(decl) {
      const colorProps = [
        'background-color',
        'color',
        'border-color',
        '--tw-gradient-from',
        '--tw-gradient-to',
      ];
      if (!colorProps.includes(decl.prop)) return;

      let value = decl.value.trim();

      // 1. Normalise 3‑digit hex (#fff → #ffffff)
      value = value.replace(/#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])(?=\s|\/|$)/g,
        (_, r, g, b) => `#${r}${r}${g}${g}${b}${b}`
      );

      // 2. Replace 6‑digit hex colours
      for (const [hex, varName] of Object.entries(HEX_TO_VAR)) {
        if (value === hex) {
          value = varName;
          break;
        }
        if (value.includes(hex)) {
          value = value.replace(new RegExp(hex, 'g'), varName);
          break; // prevent overlapping replacements in this pass
        }
      }

      // 3. Handle rgb() / rgba() (space‑separated or comma‑separated)
      const rgbRegex = /rgba?\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)(?:\s*\/\s*[^)]+)?\s*\)/i;
      const match = value.match(rgbRegex);
      if (match) {
        const r = parseInt(match[1], 10);
        const g = parseInt(match[2], 10);
        const b = parseInt(match[3], 10);
        const hex = rgbToHex(r, g, b);
        if (HEX_TO_VAR[hex]) {
          value = value.replace(match[0], HEX_TO_VAR[hex]);
        }
      }

      // 4. Handle hsl() / hsla() by converting to RGB then to hex
      const hslRegex = /hsla?\(\s*(\d+)\s*,\s*(\d+)%\s*,\s*(\d+)%\s*(?:,\s*[\d.]+)?\s*\)/i;
      const hslMatch = value.match(hslRegex);
      if (hslMatch) {
        const h = parseInt(hslMatch[1], 10);
        const s = parseInt(hslMatch[2], 10) / 100;
        const l = parseInt(hslMatch[3], 10) / 100;
        const rgb = hslToRgb(h, s, l);
        const hex = rgbToHex(rgb[0], rgb[1], rgb[2]);
        if (HEX_TO_VAR[hex]) {
          value = value.replace(hslMatch[0], HEX_TO_VAR[hex]);
        }
      }

      // 5. Short hex that was not caught by the initial 3‑digit expansion?
      //    (already handled, but if there's a bare #rgb without following space or slash, still replace)
      //    We'll just run the 3‑digit replace again as a fallback – harmless.
      value = value.replace(/#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])\b/g,
        (_, r, g, b) => {
          const full = `#${r}${r}${g}${g}${b}${b}`;
          if (HEX_TO_VAR[full]) return HEX_TO_VAR[full];
          return full;
        }
      );
      value = value.replace(/\)+$/, '');
      if (value !== decl.value) {
        decl.value = value;
      }
    },
  };
};

/* ---------- HSL → RGB conversion (standard) ---------- */
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

artemisColorTokenizer.postcss = true;
export default artemisColorTokenizer;