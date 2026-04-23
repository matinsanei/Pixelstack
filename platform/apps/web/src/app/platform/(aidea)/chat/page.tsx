// app/platform/(aidea)/chat/page.tsx
import { MessageSquare } from 'lucide-react';

export default function ChatIndexPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen text-center p-6">
      <div className="w-20 h-20 rounded-full bg-gray-800/50 flex items-center justify-center mb-4">
        <MessageSquare className="w-10 h-10 text-primary" />
      </div>
      <h2 className="text-xl font-semibold text-white mb-2">Your messages</h2>
      <p className="text-gray-400 max-w-sm">
        Select a conversation from the sidebar to start chatting.
      </p>
    </div>
  );
}