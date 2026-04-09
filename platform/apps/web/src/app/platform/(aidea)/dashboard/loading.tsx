export default function DashboardLoading() {
  return (
    // پس‌زمینه اصلی تم تیره
    <div className="min-h-screen bg-[#0c0c0e] px-6 py-8">
      {/* حداکثر عرض و فضای داخلی */}
      <div className="max-w-[1400px] mx-auto space-y-8 animate-pulse">
        
        {/* Skeleton Header */}
        <div className="flex justify-between items-start">
          {/* سمت چپ: عنوان و توضیحات */}
          <div className="space-y-2">
            {/* خط عنوان کوچک */}
            <div className="h-3 w-24 bg-zinc-800/50 rounded-full" /> {/* رنگ skeleton: خاکستری تیره */}
            {/* عنوان اصلی */}
            <div className="h-8 w-64 bg-zinc-800/50 rounded-xl" /> {/* رنگ skeleton: خاکستری تیره */}
            {/* خط توضیح */}
            <div className="h-3 w-48 bg-zinc-800/50 rounded-full" /> {/* رنگ skeleton: خاکستری تیره */}
          </div>
          {/* سمت راست: دکمه‌ها */}
          <div className="flex gap-2">
            {/* دکمه اول */}
            <div className="h-8 w-24 bg-zinc-800/50 rounded-full" /> {/* رنگ skeleton: خاکستری تیره */}
            {/* دکمه دوم (آیکون) */}
            <div className="h-8 w-8 bg-zinc-800/50 rounded-xl" /> {/* رنگ skeleton: خاکستری تیره */}
          </div>
        </div>

        {/* Skeleton Quick Actions */}
        <div className="grid grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            // هر آیتم اکشن سریع
            <div key={i} className="h-24 bg-zinc-800/50 rounded-2xl" /> /* رنگ skeleton: خاکستری تیره */
          ))}
        </div>

        {/* Skeleton Stats */}
        <div className="grid grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            // هر آیتم آمار
            <div key={i} className="h-24 bg-zinc-800/50 rounded-2xl" /> /* رنگ skeleton: خاکستری تیره */
          ))}
        </div>

        {/* Skeleton Main Grid */}
        <div className="grid grid-cols-12 gap-6">
          {/* ستون اول */}
          <div className="col-span-5 h-96 bg-zinc-800/50 rounded-2xl" /> {/* رنگ skeleton: خاکستری تیره */}
          {/* ستون دوم */}
          <div className="col-span-4 h-96 bg-zinc-800/50 rounded-2xl" /> {/* رنگ skeleton: خاکستری تیره */}
          {/* ستون سوم (دو بخش) */}
          <div className="col-span-3 space-y-6">
            {/* بخش اول */}
            <div className="h-44 bg-zinc-800/50 rounded-2xl" /> {/* رنگ skeleton: خاکستری تیره */}
            {/* بخش دوم */}
            <div className="h-44 bg-zinc-800/50 rounded-2xl" /> {/* رنگ skeleton: خاکستری تیره */}
          </div>
        </div>
      </div>
    </div>
  );
}
