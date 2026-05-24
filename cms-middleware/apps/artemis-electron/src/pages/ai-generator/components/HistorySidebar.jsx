import React from 'react';
import { History, MessageSquare } from 'lucide-react';

const mockHistory = [
  'Hero Section Design',
  'Pricing Table Component',
  'Feature Grid Layout',
  'Testimonial Slider'
];

export default function HistorySidebar({ onSelect }) {
  return (
    <div className="hidden lg:block col-span-2">
      <div className="bg-white/[0.02] backdrop-blur-2xl border border-purple-500/20 rounded-2xl p-4 h-full flex flex-col border-r-2 border-r-purple-500/30">
        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-purple-500/20">
          <History className="w-4 h-4 text-purple-400" />
          <h3 className="text-xs font-semibold text-white/60 uppercase tracking-wider">History</h3>
        </div>
        <div className="flex-1 overflow-y-auto space-y-1">
          {mockHistory.map((item, i) => (
            <div
              key={i}
              onClick={() => onSelect?.(item)}
              className="px-3 py-2 rounded-lg text-sm text-white/50 hover:bg-white/[0.04] hover:text-white/80 cursor-pointer transition-colors flex items-center gap-2"
            >
              <MessageSquare className="w-3 h-3 opacity-40" />
              <span className="truncate">{item}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}