'use client';

import React from 'react';
import { motion } from 'motion/react';
import { useAiHub } from '@/features/ai-hub/components/AiHubContext';
import UiStudioView from '@/features/ai-hub/components/UiStudioView';

export default function AiStudioPage() {
  const { isFa } = useAiHub();

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="flex-1 flex flex-col"
    >
      <UiStudioView isFa={isFa} />
    </motion.div>
  );
}
