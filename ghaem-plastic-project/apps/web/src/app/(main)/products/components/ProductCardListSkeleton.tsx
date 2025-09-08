import React from 'react';

// کامپوننت ساده بدون پراپ است، پس از React.FC استفاده می‌کنیم
const ProductCardSkeleton: React.FC = () => {
  return (
    // کانتینر اصلی اسکلت، با انیمیشن پالس
    <div className="flex flex-col w-full max-w-[360px] mx-auto bg-white rounded-2xl border border-gray-200 shadow-lg shadow-gray-500/5 overflow-hidden animate-pulse dark:bg-gray-800 dark:border-gray-700">
      
      {/* Placeholder برای تصویر */}
      <div className="aspect-square w-full bg-gray-200 dark:bg-gray-700"></div>
      
      {/* Placeholder برای محتوا */}
      <div className="flex flex-col flex-grow p-7">

        {/* Placeholder برای عنوان (دو خط) */}
        <div className="space-y-3">
          <div className="h-7 bg-gray-200 dark:bg-gray-700 rounded-md w-full"></div>
          <div className="h-7 bg-gray-200 dark:bg-gray-700 rounded-md w-3/4"></div>
        </div>

        {/* Placeholder برای فوتر (که همیشه به پایین چسبیده) */}
        <div className="mt-auto pt-5">
            <div className="border-t border-gray-200 dark:border-gray-600 mb-5"></div>
            <div className="flex items-center justify-between">
                {/* Placeholder برای قیمت */}
                <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded-md w-28"></div>

                {/* Placeholder برای امتیاز */}
                <div className="flex items-center gap-1.5">
                    <div className="h-5 bg-gray-200 dark:bg-gray-700 rounded-md w-8"></div>
                    <div className="h-5 w-5 bg-gray-200 dark:bg-gray-700 rounded-full"></div>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default ProductCardSkeleton;