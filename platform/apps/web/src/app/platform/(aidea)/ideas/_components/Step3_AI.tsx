'use client';

import { AIAssistant } from './AIAssistant';

export interface AIStepData {
  usedAI: boolean;
  refinedTitle?: string;
  refinedDescription?: string;
  aiTags?: string[];
}

interface Props {
  title: string;
  description: string;
  onApply: (patch: { title?: string; description?: string; tags?: string[] }) => void;
  applied: boolean;
}

export function Step3_AI({ title, description, onApply, applied }: Props) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-white mb-1">AI Analysis</h2>
        <p className="text-sm text-gray-500">
          Let our AI evaluate your idea and suggest improvements to increase approval chances.
        </p>
      </div>

      {applied && (
        <div className="flex items-center gap-2 p-3 bg-emerald-500/10 border border-emerald-700 rounded-xl text-sm text-emerald-400">
          ✓ AI suggestions have been applied to your idea
        </div>
      )}

      <AIAssistant
        title={title}
        description={description}
        onApplySuggestion={onApply}
      />

      <p className="text-xs text-gray-600 text-center">
        AI analysis is optional — you can skip this step and proceed to preview.
      </p>
    </div>
  );
}
