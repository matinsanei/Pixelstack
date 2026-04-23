// app/platform/(aidea)/chat/[chatId]/page.tsx
import { Suspense } from 'react';
import ChatContainer from './_components/ChatContainer';

export default async function ChatPage({
  params,
}: {
  params: Promise<{ chatId: string }> | { chatId: string };
}) {
  // In Next.js 15, params is a Promise that must be awaited
  const resolvedParams = await params;
  const chatId = resolvedParams.chatId;

  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center">
          Loading chat...
        </div>
      }
    >
      <ChatContainer chatId={chatId} />
    </Suspense>
  );
}