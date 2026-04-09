// community/ideas/layout.tsx
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Ideas | Community',
  description: 'Submit and vote on ideas to shape the future of the platform.',
};

export default function IdeasLayout({ children }: { children: React.ReactNode }) {
  return (
    // رنگ‌های اصلی: پس‌زمینه مشکی تیره و متن سفید/خاکستری روشن
    <div className="min-h-screen bg-[#0c0c0e] text-gray-300"> 
      {children}
    </div>
  );
}
