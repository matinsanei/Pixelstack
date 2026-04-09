// src/app/(dashboard)/ideas/_components/AIAssistant.tsx
'use client';

import { useState } from 'react';
import { Sparkles, Loader2, BarChart3, Zap, CheckCircle, XCircle, RefreshCw } from 'lucide-react';
import type { IdeaAIAnalysis } from './types';

// فرض می‌کنیم آیکون‌ها و رنگ‌های Tailwind CSS موجود هستند

interface AIAssistantProps {
  title: string;
  description: string;
  onApplySuggestion?: (patch: { title?: string; description?: string; tags?: string[] }) => void;
}

// ScoreBar component with updated colors
function ScoreBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-gray-400">{label}</span>
        <span className="text-white font-medium">{value}%</span>
      </div>
      {/* Background bar for the score */}
      <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
        {/* Progress bar with dynamic color and width */}
        <div
          className={`h-full rounded-full transition-all duration-700 ${color}`}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

export function AIAssistant({ title, description, onApplySuggestion }: AIAssistantProps) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [analysis, setAnalysis] = useState<IdeaAIAnalysis | null>(null);

  const analyze = async () => {
    if (!title.trim() || !description.trim()) return;
    setStatus('loading');

    // Simulate AI analysis
    await new Promise(r => setTimeout(r, 2200));

    // Mock analysis data
    const mock: IdeaAIAnalysis = {
      feasibility: Math.floor(60 + Math.random() * 35),
      impact:      Math.floor(50 + Math.random() * 45),
      complexity:  Math.floor(30 + Math.random() * 60),
      estimatedEffort: (['small', 'medium', 'large', 'epic'] as const)[Math.floor(Math.random() * 4)],
      similarIdeas: ['Smart Report Suggestions', 'Personalized Dashboard', 'Auto-Insights'],
      suggestedTags: title.toLowerCase().split(' ').slice(0, 3),
      refinedTitle: title.length > 10 ? title : `${title} — Enhanced Version`,
      refinedDescription: `${description}\n\n[AI Suggestion] Consider adding specific success metrics and user personas to strengthen this proposal.`,
      pros: [
        'Addresses a clear user pain point',
        'Technically feasible within current architecture',
        'Strong community demand',
      ],
      cons: [
        'May require significant engineering time',
        'Could introduce complexity to existing workflows',
      ],
    };

    setAnalysis(mock);
    setStatus('done');
  };

  // Mapping for effort levels to Tailwind CSS color classes
  const effortColors: Record<string, string> = {
    small: 'text-emerald-400', medium: 'text-blue-400',
    large: 'text-amber-400',  epic: 'text-red-400',
  };

  return (
    // Main container with dark theme and border
    <div className="bg-gray-900 border border-amber-500/20 rounded-xl overflow-hidden">
      {/* Header Section */}
      <div className="flex items-center justify-between p-4 border-b border-gray-800">
        <div className="flex items-center gap-2">
          {/* Icon container with gradient */}
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center">
            <Sparkles size={16} className="text-white" />
          </div>
          <div>
            {/* Title and subtitle */}
            <p className="text-sm font-semibold text-white">AI Idea Analyzer</p>
            <p className="text-xs text-gray-500">Powered by platform intelligence</p>
          </div>
        </div>

        {/* Reset Button - shown only when analysis is done */}
        {status === 'done' && (
          <button
            onClick={() => { setStatus('idle'); setAnalysis(null); }}
            className="p-1.5 rounded-lg text-gray-500 hover:text-white hover:bg-gray-800 transition-colors"
          >
            <RefreshCw size={15} />
          </button>
        )}
      </div>

      {/* Body Section */}
      <div className="p-4">
        {/* Idle State: Initial view before analysis */}
        {status === 'idle' && (
          <div className="text-center py-4">
            <BarChart3 size={36} className="mx-auto text-gray-700 mb-3" />
            <p className="text-sm text-gray-400 mb-1">Let AI evaluate your idea</p>
            <p className="text-xs text-gray-600 mb-4">Get feasibility score, impact analysis, and refined suggestions</p>
            {/* Analyze Button */}
            <button
              onClick={analyze}
              disabled={!title.trim() || !description.trim()}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium transition-all flex items-center gap-2 mx-auto"
            >
              <Sparkles size={16} /> Analyze Idea
            </button>
          </div>
        )}

        {/* Loading State: While AI is processing */}
        {status === 'loading' && (
          <div className="text-center py-8">
            <Loader2 size={32} className="mx-auto text-amber-400 animate-spin mb-3" />
            <p className="text-sm text-gray-400">Analyzing your idea...</p>
            <div className="flex items-center justify-center gap-1 mt-2">
              {/* Animated steps */}
              {['Evaluating feasibility', 'Checking impact', 'Reviewing complexity'].map((step, i) => (
                <span key={step} className="text-xs text-gray-600 animate-pulse" style={{ animationDelay: `${i * 200}ms` }}>
                  {step}{i < 2 ? ' •' : ''}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Done State: Analysis results displayed */}
        {status === 'done' && analysis && (
          <div className="space-y-5">
            {/* Scores Section */}
            <div className="space-y-2.5">
              <ScoreBar label="Feasibility"  value={analysis.feasibility}  color="bg-emerald-500" />
              <ScoreBar label="Impact"       value={analysis.impact}       color="bg-violet-500"  />
              <ScoreBar label="Complexity"   value={analysis.complexity}   color="bg-amber-500"   />
            </div>

            {/* Effort Estimation */}
            <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
              <span className="text-xs text-gray-400 flex items-center gap-1"><Zap size={13} /> Estimated Effort</span>
              {/* Effort level with corresponding color */}
              <span className={`text-xs font-bold capitalize ${effortColors[analysis.estimatedEffort]}`}>
                {analysis.estimatedEffort}
              </span>
            </div>

            {/* Pros / Cons Section */}
            <div className="grid grid-cols-2 gap-3">
              {/* Pros List */}
              <div>
                <p className="text-xs font-medium text-emerald-400 mb-2 flex items-center gap-1">
                  <CheckCircle size={12} /> Pros
                </p>
                <ul className="space-y-1">
                  {analysis.pros.map(p => (
                    <li key={p} className="text-xs text-gray-400 leading-relaxed">• {p}</li>
                  ))}
                </ul>
              </div>
              {/* Cons List */}
              <div>
                <p className="text-xs font-medium text-red-400 mb-2 flex items-center gap-1">
                  <XCircle size={12} /> Cons
                </p>
                <ul className="space-y-1">
                  {analysis.cons.map(c => (
                    <li key={c} className="text-xs text-gray-400 leading-relaxed">• {c}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Suggested Tags Section */}
            {analysis.suggestedTags.length > 0 && (
              <div>
                <p className="text-xs font-medium text-gray-400 mb-2">Suggested Tags</p>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.suggestedTags.map(tag => (
                    <span key={tag} className="text-xs bg-amber-500/10 text-amber-400 border border-amber-700 px-2 py-0.5 rounded">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Apply Suggestion Button - conditionally rendered */}
            {onApplySuggestion && (
              <button
                onClick={() => onApplySuggestion({
                  title: analysis.refinedTitle,
                  description: analysis.refinedDescription,
                  tags: analysis.suggestedTags,
                })}
                className="w-full py-2.5 rounded-xl border border-amber-500/30 text-amber-400 text-sm hover:bg-amber-500/10 transition-colors flex items-center justify-center gap-2"
              >
                <Sparkles size={15} /> Apply AI Suggestions
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
