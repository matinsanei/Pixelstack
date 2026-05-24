import React from 'react';
import { Brain, Cpu, Sparkles } from 'lucide-react';

const models = [
  { id: 'gpt4', name: 'GPT-4', icon: Brain },
  { id: 'claude3', name: 'Claude 3', icon: Cpu },
  { id: 'gemini', name: 'Gemini', icon: Sparkles },
];

export default function ModelSelector({ selectedModel, setSelectedModel }) {
  return (
    <div className="flex items-center gap-1">
      {models.map((m) => {
        const Icon = m.icon;
        return (
          <button
            key={m.id}
            onClick={() => setSelectedModel(m.id)}
            className={`px-2.5 py-1.5 text-xs rounded-lg flex items-center gap-1 transition-all ${
              selectedModel === m.id
                ? 'bg-purple-500/20 text-purple-300 border border-purple-400/30 shadow-[0_0_10px_rgba(168,85,247,0.3)]'
                : 'bg-white/[0.03] text-white/50 border border-white/10 hover:text-white/80'
            }`}
          >
            <Icon className="w-3 h-3" />
            {m.name}
          </button>
        );
      })}
    </div>
  );
}