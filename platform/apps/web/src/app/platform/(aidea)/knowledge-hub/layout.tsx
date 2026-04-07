// app/(platform)/platform/knowledge-hub/layout.tsx
import { ReactNode } from 'react';
import { KnowledgeSidebar } from './_components/Sidebar';

export default function KnowledgeHubLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex gap-8">
          {/* Main Content */}
          <main className="flex-1 min-w-0 text-gray-900 dark:text-gray-100">
            {children}
          </main>

          {/* Sidebar */}
          <KnowledgeSidebar />
        </div>
      </div>
    </div>
  );
}
