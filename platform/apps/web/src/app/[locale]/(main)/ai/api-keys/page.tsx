'use client';

import React from 'react';
import { motion } from 'motion/react';
import { useAiHub } from '@/features/ai-hub/components/AiHubContext';
import ApiKeysView from '@/features/ai-hub/components/ApiKeysView';

export default function AiApiKeysPage() {
  const {
    isFa,
    selectedModel,
    apiKeys,
    handleCreateKey,
    handleToggleKeyStatus,
    handleRevokeKey,
  } = useAiHub();

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="flex-1 flex flex-col"
    >
      <ApiKeysView
        isFa={isFa}
        selectedModel={selectedModel}
        apiKeys={apiKeys}
        onCreateKey={handleCreateKey}
        onToggleKeyStatus={handleToggleKeyStatus}
        onRevokeKey={handleRevokeKey}
      />
    </motion.div>
  );
}
