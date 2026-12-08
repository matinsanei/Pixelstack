'use client';

import React from 'react';

export function ChatSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading Chat"
      className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-8"
    >
      <div className="flex flex-col items-center space-y-3">
        <div className="w-16 h-16 rounded-full bg-zinc-200 dark:bg-white/10 animate-pulse" />
        <div className="h-6 w-64 rounded-full bg-zinc-200 dark:bg-white/10 animate-pulse" />
        <div className="h-8 w-80 rounded-xl bg-zinc-200 dark:bg-white/10 animate-pulse" />
        <div className="h-4 w-96 max-w-full rounded bg-zinc-200/70 dark:bg-white/5 animate-pulse" />
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-8 w-24 rounded-full bg-zinc-200 dark:bg-white/10 animate-pulse"
          />
        ))}
      </div>

      <div className="h-36 w-full rounded-2xl bg-zinc-100 dark:bg-[#18181D] border border-black/5 dark:border-white/10 animate-pulse" />

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-32 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-black/5 dark:border-white/10 animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}

export function ModelsSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading Models"
      className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-8 py-6 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-6 w-56 rounded-lg bg-zinc-200 dark:bg-white/10 animate-pulse" />
          <div className="h-3.5 w-80 max-w-full rounded bg-zinc-200/70 dark:bg-white/5 animate-pulse" />
        </div>
        <div className="h-10 w-full sm:w-72 rounded-xl bg-zinc-200 dark:bg-white/10 animate-pulse" />
      </div>

      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-8 w-24 rounded-full bg-zinc-200 dark:bg-white/10 animate-pulse"
          />
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-44 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-black/5 dark:border-white/10 animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}

export function ApiKeysSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading API Keys"
      className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-8 py-6 space-y-6"
    >
      <div className="h-24 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-black/5 dark:border-white/10 animate-pulse" />
      <div className="h-32 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-black/5 dark:border-white/10 animate-pulse" />
      <div className="h-48 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-black/5 dark:border-white/10 animate-pulse" />
      <div className="h-64 rounded-2xl bg-zinc-900/90 border border-white/10 animate-pulse" />
    </div>
  );
}

export function BillingSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading Billing"
      className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-8 py-6 space-y-6"
    >
      <div className="h-28 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-black/5 dark:border-white/10 animate-pulse" />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="h-40 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-black/5 dark:border-white/10 animate-pulse"
          />
        ))}
      </div>

      <div className="h-56 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-black/5 dark:border-white/10 animate-pulse" />
      <div className="h-44 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-black/5 dark:border-white/10 animate-pulse" />
    </div>
  );
}

export function StudioSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading UI Studio"
      className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 flex gap-8"
    >
      <div className="flex-1 space-y-6">
        <div className="h-24 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-black/5 dark:border-white/10 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-52 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-black/5 dark:border-white/10 animate-pulse"
            />
          ))}
        </div>
      </div>
      <div className="hidden xl:block w-52 shrink-0 space-y-3 pt-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-5 w-36 rounded bg-zinc-200 dark:bg-white/10 animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}

export default ChatSkeleton;
