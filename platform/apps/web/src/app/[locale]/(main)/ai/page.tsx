'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { AI_MODELS } from '@/features/ai-hub/data/models';
import { useAiHub } from '@/features/ai-hub/components/AiHubContext';
import ChatView from '@/features/ai-hub/components/ChatView';
import AiHubSkeleton from '@/features/ai-hub/components/AiHubSkeleton';

export default function AiChatPage() {
  const {
    isFa,
    selectedModel,
    setSelectedModel,
    activeMessages,
    isStreaming,
    handleSendMessage,
    handleStopStreaming,
    handleToggleReaction,
    navigateToTab,
  } = useAiHub();

  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 180);
    return () => clearTimeout(t);
  }, []);

  if (!ready) return <AiHubSkeleton />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="flex-1 flex flex-col"
    >
      <ChatView
        isFa={isFa}
        models={AI_MODELS}
        selectedModel={selectedModel}
        onSelectModel={setSelectedModel}
        messages={activeMessages}
        isStreaming={isStreaming}
        onSendMessage={handleSendMessage}
        onStopStreaming={handleStopStreaming}
        onToggleReaction={handleToggleReaction}
        onOpenApiDocs={() => navigateToTab('api')}
        onOpenExplore={() => navigateToTab('explore')}
      />
    </motion.div>
  );
}
