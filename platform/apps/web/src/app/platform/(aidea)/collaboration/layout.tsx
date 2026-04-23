import { ReactNode } from 'react';
import { CollaborationProvider } from './_components/layout/collaboration-provider';
import { CollaborationNav } from './_components/layout/collaboration-nav';

interface CollaborationLayoutProps {
  children: ReactNode;
}

export default function CollaborationLayout({ children }: CollaborationLayoutProps) {
  return (
    <CollaborationProvider>
      <div className="min-h-screen bg-slate-950">
        <CollaborationNav />
        <main className="container mx-auto px-4 py-8">
          {children}
        </main>
      </div>
    </CollaborationProvider>
  );
}
