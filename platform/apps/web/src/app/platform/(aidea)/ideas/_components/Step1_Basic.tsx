// src/app/(dashboard)/ideas/new/_components/Step1_Basic.tsx
'use client';

import { type IdeaCategory, type IdeaPriority, CATEGORY_CONFIG, PRIORITY_CONFIG } from './types';

export interface BasicFormData {
  title: string;
  shortDescription: string;
  category: IdeaCategory;
  priority: IdeaPriority;
}

interface Props {
  data: BasicFormData;
  onChange: (d: BasicFormData) => void;
  errors: Partial<Record<keyof BasicFormData, string>>;
}

export function Step1_Basic({ data, onChange, errors }: Props) {
  const set = (patch: Partial<BasicFormData>) => onChange({ ...data, ...patch });

  return (
    // Main container with dark background
    <div className="space-y-6 bg-[#0c0c0e] text-gray-300">
      <div>
        {/* Section Title */}
        <h2 className="text-lg font-semibold text-white mb-1">Basic Information</h2>
        {/* Section Description - using a lighter gray */}
        <p className="text-sm text-gray-400">Start with a clear title and brief overview of your idea.</p>
      </div>

      {/* Title Input */}
      <div className="space-y-1.5">
        <label className="text-sm font-medium text-gray-300">
          Idea Title <span className="text-red-400">*</span>
        </label>
        <input
          type="text"
          value={data.title}
          onChange={e => set({ title: e.target.value })}
          placeholder="e.g. AI-powered smart search across all modules"
          maxLength={120}
          // Input styling: dark background, subtle border, focus on amber/purple accent
          className={`w-full bg-gray-900 border rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none transition-colors text-sm ${
            errors.title ? 'border-red-500/50' : 'border-gray-800 focus:border-purple-500/30' // Changed focus border to purple
          }`}
        />
        <div className="flex justify-between">
          {errors.title
            ? <span className="text-xs text-red-400">{errors.title}</span>
            : <span className="text-xs text-gray-600">Make it specific and compelling</span>
          }
          <span className="text-xs text-gray-600">{data.title.length}/120</span>
        </div>
      </div>

      {/* Short Description Textarea */}
      <div className="space-y-1.5">
        <label className="text-sm font-medium text-gray-300">
          Brief Summary <span className="text-red-400">*</span>
        </label>
        <textarea
          value={data.shortDescription}
          onChange={e => set({ shortDescription: e.target.value })}
          placeholder="One or two sentences summarizing the problem and your proposed solution..."
          rows={2}
          maxLength={200}
          // Textarea styling: similar to input, dark background, subtle border
          className={`w-full bg-gray-900 border rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none transition-colors text-sm resize-none ${
            errors.shortDescription ? 'border-red-500/50' : 'border-gray-800 focus:border-purple-500/30' // Changed focus border to purple
          }`}
        />
        <div className="flex justify-between">
          {errors.shortDescription
            ? <span className="text-xs text-red-400">{errors.shortDescription}</span>
            : <span className="text-xs text-gray-600">Displayed in idea cards and listings</span>
          }
          <span className="text-xs text-gray-600">{data.shortDescription.length}/200</span>
        </div>
      </div>

      {/* Category Selection */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-gray-300">Category <span className="text-red-400">*</span></label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(Object.keys(CATEGORY_CONFIG) as IdeaCategory[]).map(cat => (
            <button
              key={cat}
              type="button"
              onClick={() => set({ category: cat })}
              className={`
                flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 text-sm transition-all
                ${data.category === cat
                  // Active category: using amber as accent, matching previous examples
                  ? 'border-amber-500 bg-amber-500/10 text-amber-300'
                  // Inactive category: subtle hover effects on dark background
                  : 'border-gray-800 text-gray-500 hover:border-gray-700 hover:text-gray-400'}
              `}
            >
              {/* Assuming icons are already styled appropriately, they remain unchanged */}
              <span className="text-xl">{CATEGORY_CONFIG[cat].icon}</span>
              <span className="text-xs text-center leading-tight">{CATEGORY_CONFIG[cat].label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Priority Selection */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-gray-300">Priority</label>
        <div className="flex gap-2">
          {(Object.keys(PRIORITY_CONFIG) as IdeaPriority[]).map(p => (
            <button
              key={p}
              type="button"
              onClick={() => set({ priority: p })}
              className={`
                flex-1 py-2 rounded-xl border text-xs font-medium transition-all
                ${data.priority === p
                  // Active priority: using dynamic background and text colors from config
                  ? `${PRIORITY_CONFIG[p].bg} ${PRIORITY_CONFIG[p].color} border-current`
                  // Inactive priority: subtle hover effects
                  : 'border-gray-800 text-gray-600 hover:border-gray-700'}
              `}
            >
              {PRIORITY_CONFIG[p].label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
