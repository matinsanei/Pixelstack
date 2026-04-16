// app/platform/workspace/layout.tsx
import type { ReactNode } from 'react';

export const metadata = {
  title: 'Workspaces',
  description: 'Manage your idea workspaces',
};

export default function WorkspaceRootLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
