'use client';

import React from 'react';
import { motion } from 'motion/react';
import { useAiHub } from '@/features/ai-hub/components/AiHubContext';
import McpView from '@/features/ai-hub/components/McpView';

export default function AiMcpPage() {
  const { isFa, mcpServers, handleAddMcp, handleToggleMcp, handleRemoveMcp } = useAiHub();

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="flex-1 flex flex-col"
    >
      <McpView
        isFa={isFa}
        servers={mcpServers}
        onAddServer={handleAddMcp}
        onToggleServer={handleToggleMcp}
        onRemoveServer={handleRemoveMcp}
      />
    </motion.div>
  );
}
