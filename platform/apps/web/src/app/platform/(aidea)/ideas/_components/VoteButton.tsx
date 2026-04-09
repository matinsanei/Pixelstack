// src/app/(dashboard)/ideas/_components/VoteButton.tsx
'use client';

import { useState } from 'react';
import { ChevronUp } from 'lucide-react';

interface VoteButtonProps {
  votes: number;
  hasVoted: boolean;
  onVote?: (voted: boolean) => void;
  size?: 'sm' | 'md' | 'lg';
  layout?: 'vertical' | 'horizontal';
}

export function VoteButton({
  votes: initialVotes,
  hasVoted: initialVoted,
  onVote,
  size = 'md',
  layout = 'vertical',
}: VoteButtonProps) {
  const [voted, setVoted] = useState(initialVoted);
  const [count, setCount] = useState(initialVotes);

  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const next = !voted;
    setVoted(next);
    setCount(c => (next ? c + 1 : c - 1));
    onVote?.(next);
  };

  const sizeClasses = {
    sm: { btn: 'w-8 h-8', icon: 14, text: 'text-xs' },
    md: { btn: 'w-10 h-10', icon: 16, text: 'text-sm' },
    lg: { btn: 'w-12 h-12', icon: 20, text: 'text-base' },
  }[size];

  if (layout === 'horizontal') {
    return (
      <button
        onClick={toggle}
        className={`
          flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all text-sm font-medium
          ${
            voted
              ? 'border-purple-500/70 bg-purple-500/10 text-purple-300'
              : 'border-gray-700/60 text-gray-400 hover:border-gray-500/80 hover:text-white'
          }
        `}
      >
        <ChevronUp size={16} className={voted ? 'text-purple-300' : ''} />
        <span>{count.toLocaleString()}</span>
      </button>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1">
      <button
        onClick={toggle}
        className={`
          ${sizeClasses.btn}
          flex items-center justify-center rounded-xl border-2 transition-all duration-200
          ${
            voted
              ? 'border-purple-500/70 bg-purple-500/20 text-purple-300 scale-105'
              : 'border-gray-700/60 bg-[#141419]/60 text-gray-400 hover:border-purple-500/70 hover:text-purple-300'
          }
        `}
      >
        <ChevronUp
          size={sizeClasses.icon}
          className={voted ? 'stroke-[2.5]' : ''}
        />
      </button>

      <span className={`font-bold text-gray-200 ${sizeClasses.text}`}>
        {count.toLocaleString()}
      </span>
    </div>
  );
}
