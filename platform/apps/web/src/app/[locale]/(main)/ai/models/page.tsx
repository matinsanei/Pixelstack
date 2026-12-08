'use client';

import React from 'react';
import { motion } from 'motion/react';
import { AI_MODELS } from '@/features/ai-hub/data/models';
import { useAiHub } from '@/features/ai-hub/components/AiHubContext';
import ExploreView from '@/features/ai-hub/components/ExploreView';

export default function AiModelsPage() {
  const { isFa, setSelectedModel, handleNewChat } = useAiHub();

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="flex-1 flex flex-col"
    >
      <ExploreView
        isFa={isFa}
        models={AI_MODELS}
        onStartChatWithModel={(m) => {
          setSelectedModel(m);
          handleNewChat();
        }}
      />
    </motion.div>
  );
}
