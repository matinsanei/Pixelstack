import React from 'react';
import AiHubShell from '@/features/ai-hub/components/AiHubShell';

export default function AiHubLayout({ children }: { children: React.ReactNode }) {
  return <AiHubShell>{children}</AiHubShell>;
}
