'use client';

import React from 'react';
import { motion } from 'motion/react';
import { AI_MODELS } from '@/features/ai-hub/data/models';
import { useAiHub } from '@/features/ai-hub/components/AiHubContext';
import BillingView from '@/features/ai-hub/components/BillingView';

export default function AiBillingPage() {
  const { isFa, walletBalanceToman, topUpWallet, usageLogs } = useAiHub();

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="flex-1 flex flex-col"
    >
      <BillingView
        isFa={isFa}
        walletBalanceToman={walletBalanceToman}
        onTopUp={topUpWallet}
        models={AI_MODELS}
        usageLogs={usageLogs}
      />
    </motion.div>
  );
}
