// app/platform/(aidea)/chat/layout.tsx
'use client';

import { ChatSidebar } from './_components/ChatSidebar';
import useMediaQuery from '@/shared/hooks/useIsMobile';
import { useState } from 'react';
import { Menu } from 'lucide-react';

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  const isMobile = useMediaQuery('(max-width: 768px)');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (isMobile) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center gap-2 p-2 border-b border-border">
          <button onClick={() => setSidebarOpen(true)} className="p-2">
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="font-semibold">Messages</h1>
        </div>
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 flex">
            <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
            <div className="relative w-80 ">
              <ChatSidebar onClose={() => setSidebarOpen(false)} />
            </div>
          </div>
        )}
        <div className="flex-1">{children}</div>
      </div>
    );
  }

  return (
    <div className="flex ">
      <ChatSidebar />
      <div className="flex-1 flex flex-col">{children}</div>
    </div>
  );
}