
export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-[#0a0a0f] px-6 py-8">
      <div className="max-w-[1400px] mx-auto space-y-8 animate-pulse">
        {/* Header skeleton */}
        <div className="flex justify-between items-start">
          <div className="space-y-2">
            <div className="h-3 w-24 bg-zinc-800/50 rounded-full" />
            <div className="h-8 w-64 bg-zinc-800/50 rounded-xl" />
            <div className="h-3 w-48 bg-zinc-800/50 rounded-full" />
          </div>
          <div className="flex gap-2">
            <div className="h-8 w-24 bg-zinc-800/50 rounded-full" />
            <div className="h-8 w-8 bg-zinc-800/50 rounded-xl" />
          </div>
        </div>

        {/* Quick actions skeleton */}
        <div className="grid grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 bg-zinc-800/50 rounded-2xl" />
          ))}
        </div>

        {/* Stats skeleton */}
        <div className="grid grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 bg-zinc-800/50 rounded-2xl" />
          ))}
        </div>

        {/* Main grid skeleton */}
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-5 h-96 bg-zinc-800/50 rounded-2xl" />
          <div className="col-span-4 h-96 bg-zinc-800/50 rounded-2xl" />
          <div className="col-span-3 space-y-6">
            <div className="h-44 bg-zinc-800/50 rounded-2xl" />
            <div className="h-44 bg-zinc-800/50 rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  );
}