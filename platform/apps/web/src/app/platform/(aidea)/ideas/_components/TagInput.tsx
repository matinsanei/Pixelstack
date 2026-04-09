// src/app/(dashboard)/ideas/_components/TagInput.tsx
'use client';

import { useState, KeyboardEvent } from 'react';
import { X } from 'lucide-react';

interface TagInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  max?: number;
}

export function TagInput({ value, onChange, placeholder = 'Add tag...', max = 5 }: TagInputProps) {
  const [input, setInput] = useState('');

  const addTag = (tag: string) => {
    const trimmed = tag.trim().toLowerCase().replace(/\s+/g, '-');
    if (!trimmed || value.includes(trimmed) || value.length >= max) return;
    onChange([...value, trimmed]);
    setInput('');
  };

  const removeTag = (tag: string) => onChange(value.filter(t => t !== tag));

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag(input);
    }
    if (e.key === 'Backspace' && !input && value.length > 0) {
      removeTag(value[value.length - 1]);
    }
  };

  return (
    <div className="flex flex-wrap gap-2 bg-[#141419] border border-white/10 rounded-xl p-3 focus-within:border-purple-500/50 transition-colors">
      {value.map(tag => (
        <span
          key={tag}
          className="flex items-center gap-1 text-xs bg-purple-500/10 text-purple-300 border border-purple-700/50 px-2 py-1 rounded-lg"
        >
          {tag}
          <button onClick={() => removeTag(tag)} className="hover:text-white transition-colors">
            <X size={11} />
          </button>
        </span>
      ))}
      {value.length < max && (
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => addTag(input)}
          placeholder={value.length === 0 ? placeholder : ''}
          className="flex-1 min-w-[120px] bg-transparent text-sm text-gray-200 placeholder-gray-600 focus:outline-none"
        />
      )}
      <span className="ml-auto text-xs text-gray-600 self-center">{value.length}/{max}</span>
    </div>
  );
}
