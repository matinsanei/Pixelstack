import React from 'react';

const LoadingSpinner = () => (
  <div className="flex items-center justify-center">
    <div className="flex flex-col items-center gap-4">
      <div className="w-8 h-8 border-2 border-white/10 border-t-white/60 rounded-full animate-spin" />
      <p className="text-xs text-white/40 tracking-wide uppercase">Loading</p>
    </div>
  </div>
);

export default LoadingSpinner;
